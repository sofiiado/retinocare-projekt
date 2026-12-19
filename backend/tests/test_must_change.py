import pytest

from app.models import Role
from tests.conftest import login, mail_link, make_user

TEMP = "Tymczasowe123"


@pytest.fixture
def admin_h(client, db):
    make_user(db, "admin@test.pl", Role.admin)
    return login(client, "admin@test.pl")


def create_patient(client, admin_h, doctor):
    res = client.post("/api/users", json={"email": "tymczasowy@test.pl", "password": TEMP, "first_name": "Tom",
                                          "last_name": "Tymczasowy", "role": "patient", "doctor_id": doctor.id},
                      headers=admin_h)
    assert res.status_code == 201


def test_temporary_password_must_be_changed(client, admin_h, doctor):
    create_patient(client, admin_h, doctor)
    h = login(client, "tymczasowy@test.pl", TEMP)
    assert client.get("/api/auth/me", headers=h).json()["must_change_password"] is True
    blocked = client.get("/api/treatments", headers=h)
    assert blocked.status_code == 403
    assert blocked.headers["X-Reason"] == "password-change-required"
    same = client.post("/api/auth/change-password", json={"current_password": TEMP, "new_password": TEMP}, headers=h)
    assert same.status_code == 400
    res = client.post("/api/auth/change-password", json={"current_password": TEMP, "new_password": "Wlasne12345"},
                      headers=h)
    new_h = {"Authorization": f"Bearer {res.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=new_h).json()["must_change_password"] is False
    assert client.get("/api/treatments", headers=new_h).headers["X-Reason"] == "privacy-consent-required"
    client.post("/api/auth/accept-privacy", headers=new_h)
    assert client.get("/api/treatments", headers=new_h).status_code == 200


def test_set_password_link_clears_flag(client, mailbox, admin_h, doctor):
    create_patient(client, admin_h, doctor)
    token = mail_link(mailbox[-1], "/reset-password")
    client.post("/api/auth/reset-password", json={"token": token, "new_password": "Wlasne12345"})
    h = login(client, "tymczasowy@test.pl", "Wlasne12345")
    client.post("/api/auth/accept-privacy", headers=h)
    assert client.get("/api/treatments", headers=h).status_code == 200


def test_admin_reset_sets_flag(client, admin_h, patient):
    client.post(f"/api/users/{patient.id}/password", json={"new_password": "OdAdmina123"}, headers=admin_h)
    h = login(client, patient.email, "OdAdmina123")
    assert client.get("/api/treatments", headers=h).status_code == 403


def test_self_registered_not_flagged(client, patient_h):
    assert client.get("/api/auth/me", headers=patient_h).json()["must_change_password"] is False
