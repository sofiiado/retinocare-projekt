from datetime import timedelta

import pytest

from app.models import LabResult, Role, Substitution
from app.reminders import run
from app.timeutil import today
from tests.conftest import login, make_user


def text(message):
    return message.get_body(("plain",)).get_content()


def to(mailbox, email):
    return [m for m in mailbox if m["To"] == email]


@pytest.fixture
def substitute(db):
    return make_user(db, "zastepca@test.pl", Role.doctor)


@pytest.fixture
def substitute_h(client, substitute):
    return login(client, substitute.email)


def plan(client, headers, substitute, start=0, days=7, **extra):
    return client.post("/api/substitutions", headers=headers, json={
        "substitute_id": substitute.id, "start_date": (today() + timedelta(days=start)).isoformat(),
        "end_date": (today() + timedelta(days=start + days - 1)).isoformat(), **extra})


def test_substitute_gets_access_during_substitution(client, mailbox, doctor, patient, treatment, substitute,
                                                     doctor_h, substitute_h, patient_h):
    assert client.get(f"/api/treatments/{treatment.id}", headers=substitute_h).status_code == 403
    res = plan(client, doctor_h, substitute, note="Urlop")
    assert res.status_code == 201
    item = res.json()
    assert item["status"] == "active" and item["patients"] == 1 and item["substitute"]["name"] == "dr Test Zastepca"

    assert client.get(f"/api/treatments/{treatment.id}", headers=substitute_h).status_code == 200
    assert [t["id"] for t in client.get("/api/treatments", headers=substitute_h).json()] == [treatment.id]
    patients = client.get("/api/users/patients", headers=substitute_h).json()
    assert patients[0]["email"] == patient.email and patients[0]["substitute_for"] == "dr Test Lekarz"
    assert patients[0]["linked"] is False
    assert len(client.get("/api/messages/conversations", headers=substitute_h).json()) == 1
    assert client.get(f"/api/treatments/{treatment.id}", headers=doctor_h).status_code == 200

    assert "pacjentów lekarza nieobecnego - dr Test Lekarz" in text(to(mailbox, substitute.email)[0])
    assert "leczenie prowadzi dr Test Zastepca" in text(to(mailbox, patient.email)[0])
    current = client.get("/api/substitutions/current", headers=patient_h).json()
    assert current == [{"doctor_name": "dr Test Lekarz", "substitute_name": "dr Test Zastepca",
                        "end_date": (today() + timedelta(days=6)).isoformat()}]


def test_messages_reach_substitute(client, mailbox, treatment, substitute, doctor, doctor_h, substitute_h,
                                   patient_h):
    plan(client, doctor_h, substitute)
    mailbox.clear()
    client.post(f"/api/treatments/{treatment.id}/messages", json={"body": "Pytanie"}, headers=patient_h)
    assert to(mailbox, doctor.email) and to(mailbox, substitute.email)
    reply = client.post(f"/api/treatments/{treatment.id}/messages", json={"body": "Odpowiedź"}, headers=substitute_h)
    assert reply.status_code == 201 and reply.json()["by_substitute"] is True
    messages = client.get(f"/api/treatments/{treatment.id}/messages", headers=patient_h).json()
    assert [(m["sender_name"], m["by_substitute"]) for m in messages] == [
        ("Test Pacjent", False), ("dr Test Zastepca", True)]


def test_planned_substitution_gives_no_access_yet(client, treatment, substitute, doctor_h, substitute_h):
    res = plan(client, doctor_h, substitute, start=3)
    assert res.json()["status"] == "planned"
    assert client.get(f"/api/treatments/{treatment.id}", headers=substitute_h).status_code == 403


def test_access_ends_automatically(client, db, doctor, treatment, substitute, substitute_h):
    db.add(Substitution(doctor_id=doctor.id, substitute_id=substitute.id, start_date=today() - timedelta(days=7),
                        end_date=today() - timedelta(days=1), created_by=doctor.id))
    db.commit()
    assert client.get(f"/api/treatments/{treatment.id}", headers=substitute_h).status_code == 403
    assert client.get("/api/treatments", headers=substitute_h).json() == []
    assert client.get("/api/substitutions", headers=substitute_h).json() == []


def test_cancel_ends_access_now(client, mailbox, treatment, substitute, doctor_h, substitute_h):
    item = plan(client, doctor_h, substitute).json()
    assert client.delete(f"/api/substitutions/{item['id']}", headers=substitute_h).status_code == 403
    assert client.delete(f"/api/substitutions/{item['id']}", headers=doctor_h).status_code == 204
    assert client.get(f"/api/treatments/{treatment.id}", headers=substitute_h).status_code == 403
    assert "zostało odwołane" in text(mailbox[-1])
    assert client.delete(f"/api/substitutions/{item['id']}", headers=doctor_h).status_code == 404


def test_validation(client, db, doctor, substitute, doctor_h, substitute_h):
    assert plan(client, doctor_h, doctor).status_code == 400
    assert plan(client, doctor_h, substitute, start=-1).status_code == 400
    assert plan(client, doctor_h, substitute, days=181).status_code == 400
    bad = client.post("/api/substitutions", headers=doctor_h, json={
        "substitute_id": substitute.id, "start_date": today().isoformat(),
        "end_date": (today() - timedelta(days=1)).isoformat()})
    assert bad.status_code == 422
    pending = make_user(db, "nowy@test.pl", Role.doctor)
    pending.approval_status = "pending"
    db.commit()
    assert plan(client, doctor_h, pending).status_code == 400
    assert plan(client, doctor_h, substitute, doctor_id=substitute.id).status_code == 403
    assert plan(client, doctor_h, substitute).status_code == 201
    assert plan(client, doctor_h, substitute, start=3).status_code == 409
    third = make_user(db, "trzeci@test.pl", Role.doctor)
    res = plan(client, substitute_h, third, start=10)
    assert res.status_code == 201
    assert plan(client, login(client, third.email), substitute, start=12).status_code == 409


def test_admin_plans_for_doctor(client, db, doctor, substitute, treatment):
    admin = make_user(db, "admin@test.pl", Role.admin)
    admin_h = login(client, admin.email)
    assert plan(client, admin_h, substitute).status_code == 400
    assert plan(client, admin_h, substitute, doctor_id=doctor.id).status_code == 201
    listed = client.get("/api/substitutions", headers=admin_h).json()
    assert listed[0]["doctor"]["id"] == doctor.id
    candidates = [d["email"] for d in client.get("/api/substitutions/candidates", headers=admin_h).json()]
    assert set(candidates) == {doctor.email, substitute.email}


def test_absent_doctor_gets_no_digest(client, db, mailbox, doctor, substitute, treatment, doctor_h):
    db.add(LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=99, unit="U/l",
                     ref_min=0, ref_max=40, out_of_range=True))
    db.commit()
    plan(client, doctor_h, substitute)
    mailbox.clear()
    run(db)
    assert to(mailbox, doctor.email) == []
    assert "Test Pacjent" in text(to(mailbox, substitute.email)[0])
