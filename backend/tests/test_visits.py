from datetime import datetime, timedelta

from app import reminders
from app.models import Visit
from app.timeutil import now_local, today


def at(days, hour=10):
    return (datetime.combine(today() + timedelta(days=days), datetime.min.time()) + timedelta(hours=hour)).isoformat()


def plan(client, h, treatment, days=7):
    return client.post(f"/api/treatments/{treatment.id}/visits", json={"scheduled_at": at(days)}, headers=h)


def past_visit(db, treatment):
    visit = Visit(treatment_id=treatment.id, scheduled_at=now_local() - timedelta(hours=1), status="planned")
    db.add(visit)
    db.commit()
    return visit


def test_doctor_plans_patient_sees(client, treatment, doctor_h, patient_h):
    res = plan(client, doctor_h, treatment)
    assert res.status_code == 201 and res.json()["status"] == "planned"
    visits = client.get(f"/api/treatments/{treatment.id}/visits", headers=patient_h).json()
    assert len(visits) == 1 and "doctor_note" not in visits[0]
    schedule = client.get(f"/api/treatments/{treatment.id}/schedule", headers=patient_h).json()
    assert any(i["key"] == "visit" and i["details"] == "Godzina 10:00" for i in schedule)


def test_rules(client, treatment, doctor_h, patient_h, other_h):
    assert plan(client, doctor_h, treatment, days=-1).status_code == 400
    assert plan(client, patient_h, treatment).status_code == 403
    visit_id = plan(client, doctor_h, treatment).json()["id"]
    assert client.patch(f"/api/visits/{visit_id}", json={"status": "done", "acne_grade": 2},
                        headers=doctor_h).status_code == 400
    assert client.patch(f"/api/visits/{visit_id}", json={"acne_grade": 2}, headers=doctor_h).status_code == 400
    assert client.patch(f"/api/visits/{visit_id}", json={"status": "done", "acne_grade": 5},
                        headers=doctor_h).status_code == 422


def test_complete_visit_with_grade_and_private_note(client, db, treatment, doctor_h, patient_h):
    visit = past_visit(db, treatment)
    res = client.patch(f"/api/visits/{visit.id}", json={"status": "done", "acne_grade": 2,
                                                       "doctor_note": "Poprawa, kontynuacja dawki"}, headers=doctor_h)
    assert res.status_code == 200 and res.json()["acne_grade"] == 2
    doctor_view = client.get(f"/api/treatments/{treatment.id}/visits", headers=doctor_h).json()[0]
    patient_view = client.get(f"/api/treatments/{treatment.id}/visits", headers=patient_h).json()[0]
    assert doctor_view["doctor_note"] == "Poprawa, kontynuacja dawki"
    assert patient_view["acne_grade"] == 2 and "doctor_note" not in patient_view
    assert client.delete(f"/api/visits/{visit.id}", headers=doctor_h).status_code == 400
    assert client.patch(f"/api/visits/{visit.id}", json={"scheduled_at": at(3)}, headers=doctor_h).status_code == 400


def test_reschedule_cancel_delete(client, treatment, doctor_h):
    visit_id = plan(client, doctor_h, treatment).json()["id"]
    res = client.patch(f"/api/visits/{visit_id}", json={"scheduled_at": at(10, 14)}, headers=doctor_h)
    assert res.json()["scheduled_at"].endswith("14:00:00")
    assert client.patch(f"/api/visits/{visit_id}", json={"status": "cancelled"}, headers=doctor_h).json()["status"] == "cancelled"
    assert client.delete(f"/api/visits/{visit_id}", headers=doctor_h).status_code == 204


def test_other_doctor_has_no_access(client, db, treatment, doctor_h):
    from app.models import Role
    from tests.conftest import login, make_user
    visit_id = plan(client, doctor_h, treatment).json()["id"]
    make_user(db, "drugi@test.pl", Role.doctor)
    other = login(client, "drugi@test.pl")
    assert client.patch(f"/api/visits/{visit_id}", json={"status": "cancelled"}, headers=other).status_code == 403
    assert client.get("/api/visits/upcoming", headers=other).json() == []


def test_upcoming_for_doctor(client, treatment, doctor_h):
    plan(client, doctor_h, treatment, days=3)
    upcoming = client.get("/api/visits/upcoming", headers=doctor_h).json()
    assert len(upcoming) == 1 and upcoming[0]["patient_name"] == "Test Pacjent"


def test_reminder_day_before(client, db, mailbox, patient, treatment, doctor_h):
    plan(client, doctor_h, treatment, days=1)
    reminders.run(db, today())
    body = [m for m in mailbox if m["To"] == patient.email][0].get_body(("plain",)).get_content()
    assert "Wizyta kontrolna - jutro, godzina 10:00" in body
    reminders.run(db, today())
    assert len([m for m in mailbox if m["To"] == patient.email]) == 1
