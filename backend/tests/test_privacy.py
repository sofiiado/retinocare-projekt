import json

from app.models import AuditLog, Role, User
from tests.conftest import PASSWORD, login, make_user


def test_registration_requires_consent(client):
    res = client.post("/api/auth/register", json={"email": "a@test.pl", "password": PASSWORD,
                                                  "first_name": "A", "last_name": "B"})
    assert res.status_code == 422 and "polityk" in res.json()["detail"]


def test_account_without_consent_must_accept(client, db, patient, treatment):
    patient.privacy_accepted_at = None
    db.commit()
    h = login(client, patient.email)
    res = client.get("/api/treatments", headers=h)
    assert res.status_code == 403 and res.headers["X-Reason"] == "privacy-consent-required"
    assert client.get("/api/auth/me", headers=h).json()["privacy_accepted_at"] is None
    assert client.post("/api/auth/accept-privacy", headers=h).json()["privacy_accepted_at"] is not None
    assert client.get("/api/treatments", headers=h).status_code == 200


def test_export_patient_data(client, db, patient, treatment, patient_h):
    client.post(f"/api/treatments/{treatment.id}/symptoms", json={"log_date": treatment.start_date.isoformat(),
                "symptom": "Sucha skóra", "severity": 3}, headers=patient_h)
    res = client.get("/api/auth/export", headers=patient_h)
    assert res.status_code == 200 and "attachment" in res.headers["content-disposition"]
    data = json.loads(res.content)
    assert data["konto"]["email"] == patient.email
    assert "password_hash" not in data["konto"]
    assert data["leczenia"][0]["dziennik_objawow"][0]["symptom"] == "Sucha skóra"
    assert data["leczenia"][0]["lekarz_prowadzacy"].startswith("Test Lekarz")


def test_delete_account_without_medical_data(client, db, other_patient, other_h):
    user_id = other_patient.id
    assert client.post("/api/auth/delete-account", json={"password": "zle"}, headers=other_h).status_code == 400
    res = client.post("/api/auth/delete-account", json={"password": PASSWORD}, headers=other_h)
    assert res.json()["result"] == "deleted"
    db.expire_all()
    assert db.get(User, user_id) is None
    assert db.query(AuditLog).filter(AuditLog.user_id == user_id).count() == 0
    assert client.get("/api/auth/me", headers=other_h).status_code == 401


def test_patient_with_treatment_is_deactivated(client, db, patient, treatment, patient_h):
    res = client.post("/api/auth/delete-account", json={"password": PASSWORD}, headers=patient_h)
    assert res.json()["result"] == "deactivated"
    db.expire_all()
    kept = db.get(User, patient.id)
    assert kept is not None and kept.is_active is False and kept.email_reminders is False
    assert client.get("/api/auth/me", headers=patient_h).status_code == 401
    res = client.post("/api/auth/login", data={"username": patient.email, "password": PASSWORD})
    assert res.status_code == 403


def test_last_admin_cannot_delete(client, db):
    make_user(db, "admin@test.pl", Role.admin)
    h = login(client, "admin@test.pl")
    assert client.post("/api/auth/delete-account", json={"password": PASSWORD}, headers=h).status_code == 400
