import pytest

from app.models import Role
from tests.conftest import login, make_user


@pytest.fixture
def admin_h(client, db):
    make_user(db, "admin@test.pl", Role.admin)
    return login(client, "admin@test.pl")


def new_account(**extra):
    return {"email": "nowy.pacjent@test.pl", "password": "Tymczasowe123", "first_name": "Nowy",
            "last_name": "Pacjent", "role": "patient", **extra}


def test_admin_creates_patient_with_doctor(client, mailbox, admin_h, doctor, doctor_h):
    res = client.post("/api/users", json=new_account(doctor_id=doctor.id), headers=admin_h)
    assert res.status_code == 201
    emails = [p["email"] for p in client.get("/api/users/patients", headers=doctor_h).json()]
    assert "nowy.pacjent@test.pl" in emails
    text = mailbox[-1].get_body(("plain",)).get_content()
    assert "dr Test Lekarz" in text


def test_doctor_only_for_patient(client, admin_h, doctor):
    res = client.post("/api/users", json=new_account(role="doctor", doctor_id=doctor.id), headers=admin_h)
    assert res.status_code == 400


def test_doctor_id_must_be_doctor(client, admin_h, other_patient):
    assert client.post("/api/users", json=new_account(doctor_id=other_patient.id), headers=admin_h).status_code == 400


def test_assign_and_unassign(client, mailbox, admin_h, doctor, doctor_h, other_patient):
    body = {"doctor_id": doctor.id, "patient_id": other_patient.id}
    assert client.post("/api/care-links", json=body, headers=admin_h).status_code == 201
    assert client.post("/api/care-links", json=body, headers=admin_h).status_code == 409
    assert mailbox[-1]["To"] == other_patient.email
    links = client.get("/api/care-links", headers=admin_h).json()
    assert {"doctor_id": doctor.id, "patient_id": other_patient.id} in [
        {"doctor_id": x["doctor_id"], "patient_id": x["patient_id"]} for x in links]
    assert client.delete("/api/care-links", params=body, headers=admin_h).status_code == 204
    emails = [p["email"] for p in client.get("/api/users/patients", headers=doctor_h).json()]
    assert other_patient.email not in emails


def test_cannot_unassign_with_active_treatment(client, admin_h, doctor, patient, treatment):
    res = client.delete("/api/care-links", params={"doctor_id": doctor.id, "patient_id": patient.id}, headers=admin_h)
    assert res.status_code == 400


def test_care_links_admin_only(client, doctor_h):
    assert client.get("/api/care-links", headers=doctor_h).status_code == 403
