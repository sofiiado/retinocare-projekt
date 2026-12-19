import pytest

from app.models import Role
from tests.conftest import PASSWORD, login, mail_link, make_user


@pytest.fixture
def admin_h(client, db):
    make_user(db, "admin@test.pl", Role.admin)
    return login(client, "admin@test.pl")


def register_doctor(client, **extra):
    return client.post("/api/auth/register", json={"accept_privacy": True, 
        "email": "nowy.lekarz@test.pl", "password": PASSWORD, "first_name": "Ewa", "last_name": "Lekarska",
        "role": "doctor", "license_number": "5425740", **extra})


def try_login(client):
    return client.post("/api/auth/login", data={"username": "nowy.lekarz@test.pl", "password": PASSWORD})


def verify(client, mailbox):
    token = mail_link([m for m in mailbox if m["To"] == "nowy.lekarz@test.pl"][-1], "/verify-email")
    return client.post("/api/auth/verify-email", json={"token": token})


def test_doctor_waits_for_approval(client, mailbox, admin_h):
    res = register_doctor(client)
    assert res.status_code == 201
    assert res.json()["role"] == "doctor" and res.json()["approval_status"] == "pending"
    assert not any(m["To"] == "admin@test.pl" for m in mailbox)
    assert "zatwierdzenie" in verify(client, mailbox).json()["detail"]
    assert any(m["To"] == "admin@test.pl" and "czeka na zatwierdzenie" in m["Subject"] for m in mailbox)
    res = try_login(client)
    assert res.status_code == 403 and res.headers["X-Reason"] == "pending-approval"

    doctor_id = client.get("/api/users", headers=admin_h).json()[-1]["id"]
    approved = client.post(f"/api/users/{doctor_id}/approve", headers=admin_h)
    assert approved.json()["approval_status"] == "approved"
    assert "zatwierdzone" in mailbox[-1]["Subject"]
    h = login(client, "nowy.lekarz@test.pl")
    assert client.get("/api/invites", headers=h).status_code == 200


def test_rejected_doctor_cannot_log_in(client, mailbox, admin_h):
    doctor_id = register_doctor(client).json()["id"]
    verify(client, mailbox)
    assert client.post(f"/api/users/{doctor_id}/reject", headers=admin_h).status_code == 200
    res = try_login(client)
    assert res.status_code == 403 and res.headers["X-Reason"] == "rejected"
    assert client.post(f"/api/users/{doctor_id}/approve", headers=admin_h).status_code == 200


def test_license_number_required(client):
    assert register_doctor(client, license_number=None).status_code == 422
    assert register_doctor(client, license_number="12ab567").status_code == 422
    res = register_doctor(client, license_number="1234567")
    assert res.status_code == 422 and "literówki" in res.json()["detail"]


def test_pwz_check_digit():
    from app.pwz import is_valid_pwz
    assert is_valid_pwz("5425740")
    assert not is_valid_pwz("6425740")
    assert not is_valid_pwz("5425741")
    assert not is_valid_pwz("0000000")
    assert not is_valid_pwz("542574")


def test_patient_registration_unchanged(client):
    res = client.post("/api/auth/register", json={"accept_privacy": True, "email": "p@test.pl", "password": PASSWORD, "first_name": "A",
                                                  "last_name": "B", "license_number": "5425740"})
    assert res.json()["role"] == "patient" and res.json()["approval_status"] == "approved"
    assert res.json()["license_number"] is None


def test_cannot_register_as_admin(client):
    res = client.post("/api/auth/register", json={"accept_privacy": True, "email": "x@test.pl", "password": PASSWORD, "first_name": "A",
                                                  "last_name": "B", "role": "admin"})
    assert res.status_code == 422


def test_pending_token_blocked(client, db):
    user = make_user(db, "czeka@test.pl", Role.doctor)
    h = login(client, "czeka@test.pl")
    user.approval_status = "pending"
    db.commit()
    assert client.get("/api/invites", headers=h).status_code == 403


def test_pending_doctor_cannot_get_patients(client, mailbox, admin_h, other_patient):
    doctor_id = register_doctor(client).json()["id"]
    res = client.post("/api/care-links", json={"doctor_id": doctor_id, "patient_id": other_patient.id}, headers=admin_h)
    assert res.status_code == 400


def test_only_admin_approves(client, doctor, doctor_h):
    assert client.post(f"/api/users/{doctor.id}/approve", headers=doctor_h).status_code == 403
