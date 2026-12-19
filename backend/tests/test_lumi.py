from datetime import datetime, timedelta

from app.models import DoseIntake, LabResult, Message, Role, SymptomLog, Visit
from app.timeutil import now_local, today
from tests.conftest import login, make_user


def codes(data):
    return [h["code"] for h in data["hints"]]


def test_patient_without_treatment(client, patient_h):
    data = client.get("/api/lumi", headers=patient_h).json()
    assert data["role"] == "patient"
    assert data["facts"]["treatment"] is None
    assert codes(data) == ["no_treatment"]


def test_patient_facts_and_rules(client, db, treatment, patient_h):
    db.add_all([
        LabResult(treatment_id=treatment.id, test_date=today() - timedelta(days=2), test_name="ALT", value=58,
                  unit="U/l", ref_min=0, ref_max=40, out_of_range=True),
        SymptomLog(treatment_id=treatment.id, log_date=today() - timedelta(days=1), symptom="Suche usta", severity=4),
        SymptomLog(treatment_id=treatment.id, log_date=today() - timedelta(days=1), symptom="Sucha skóra", severity=1),
    ])
    db.commit()
    data = client.get("/api/lumi", headers=patient_h).json()
    facts = data["facts"]
    assert facts["treatment"]["day"] == 31
    assert facts["treatment"]["dose_today_mg"] == 40
    assert facts["labs"][0] == {"name": "ALT", "value": 58, "unit": "U/l", "date": str(today() - timedelta(days=2)),
                                "range": "0-40", "out_of_range": True}
    assert facts["symptoms"][0] == {"symptom": "Suche usta", "severity": 4}
    found = codes(data)
    assert "lab_out_of_range" in found
    assert "dose_unrecorded" in found
    assert "diary_missing" in found
    tips = [h for h in data["hints"] if h["code"] == "symptom_tip"]
    assert [h["params"]["symptom"] for h in tips] == ["Suche usta"]
    assert tips[0]["level"] == "high"


def test_dose_recorded_and_diary_done(client, db, treatment, patient_h):
    db.add_all([DoseIntake(treatment_id=treatment.id, intake_date=today(), taken=True, dose_mg=40),
                SymptomLog(treatment_id=treatment.id, log_date=today(), symptom="Sucha skóra", severity=1)])
    db.commit()
    data = client.get("/api/lumi", headers=patient_h).json()
    assert data["facts"]["treatment"]["dose_today_taken"] is True
    assert "dose_unrecorded" not in codes(data)
    assert "diary_missing" not in codes(data)


def test_doctor_summary(client, db, treatment, doctor_h):
    db.add(LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=90, unit="U/l",
                     ref_min=0, ref_max=40, out_of_range=True))
    db.add(Visit(treatment_id=treatment.id, scheduled_at=now_local() - timedelta(days=1), status="planned"))
    db.commit()
    data = client.get("/api/lumi", headers=doctor_h).json()
    facts = data["facts"]
    assert facts["patients"] == 1 and facts["active_treatments"] == 1
    assert facts["urgent_alerts"] >= 1
    assert facts["visits_to_complete"] == 1
    assert codes(data)[:3] == ["urgent_alerts", "new_alerts", "visits_to_complete"]
    client.post("/api/alerts/read", json={}, headers=doctor_h)
    assert codes(client.get("/api/lumi", headers=doctor_h).json())[:2] == ["urgent_alerts", "visits_to_complete"]


def test_doctor_all_clear(client, doctor_h):
    assert codes(client.get("/api/lumi", headers=doctor_h).json()) == ["doctor_all_clear"]


def test_admin_pending_doctors(client, db):
    admin = make_user(db, "admin@test.pl", Role.admin)
    pending = make_user(db, "nowy@test.pl", Role.doctor)
    pending.approval_status = "pending"
    db.commit()
    h = login(client, admin.email)
    data = client.get("/api/lumi", headers=h).json()
    assert data["facts"]["pending_doctors"] == 1
    assert codes(data) == ["pending_doctors"]
    notes = client.get("/api/notifications", headers=h).json()
    assert [(n["kind"], n["params"]["name"]) for n in notes] == [("pending_doctor", "Test Nowy")]


def test_patient_notifications(client, db, treatment, doctor, patient_h):
    db.add(Message(treatment_id=treatment.id, sender_id=doctor.id, body="Proszę o wyniki"))
    db.commit()
    notes = client.get("/api/notifications", headers=patient_h).json()
    kinds = [n["kind"] for n in notes]
    assert "task" in kinds
    message = next(n for n in notes if n["kind"] == "message")
    assert message["params"] == {"name": "dr Test Lekarz", "count": 1}
    assert message["link"] == "/patient/messages"
    assert notes[0]["level"] == "high"


def test_doctor_notifications_follow_alert_read(client, db, treatment, doctor_h):
    db.add(LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=90, unit="U/l",
                     ref_min=0, ref_max=40, out_of_range=True))
    db.commit()
    notes = client.get("/api/notifications", headers=doctor_h).json()
    alert = next(n for n in notes if n["kind"] == "alert")
    assert alert["link"] == f"/doctor/treatments/{treatment.id}"
    assert alert["level"] == "high"
    client.post("/api/alerts/read", json={}, headers=doctor_h)
    assert not [n for n in client.get("/api/notifications", headers=doctor_h).json() if n["kind"] == "alert"]


def test_other_patients_data_not_visible(client, db, treatment, other_h):
    db.add(LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=90, unit="U/l",
                     ref_min=0, ref_max=40, out_of_range=True))
    db.commit()
    data = client.get("/api/lumi", headers=other_h).json()
    assert data["facts"]["treatment"] is None
    assert client.get("/api/notifications", headers=other_h).json() == []


def test_requires_login(client):
    assert client.get("/api/lumi").status_code == 401
    assert client.get("/api/notifications").status_code == 401


def test_visit_tomorrow_notification(client, db, treatment, patient_h):
    when = datetime.combine(today() + timedelta(days=1), datetime.min.time()).replace(hour=10)
    db.add(Visit(treatment_id=treatment.id, scheduled_at=when, status="planned"))
    db.commit()
    notes = client.get("/api/notifications", headers=patient_h).json()
    visit = next(n for n in notes if n["kind"] == "visit")
    assert visit["params"] == {"time": "10:00"}
