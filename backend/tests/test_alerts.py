from datetime import timedelta

from app.models import LabResult, SymptomLog
from app.timeutil import today


def alerts(client, headers):
    return client.get("/api/alerts", headers=headers).json()


def lab(treatment, days_ago, value):
    return LabResult(treatment_id=treatment.id, test_date=today() - timedelta(days=days_ago), test_name="ALT",
                     value=value, unit="U/l", ref_min=0, ref_max=40, out_of_range=value > 40)


def symptom(treatment, days_ago, severity):
    return SymptomLog(treatment_id=treatment.id, log_date=today() - timedelta(days=days_ago),
                      symptom="Bóle stawów", severity=severity)


def test_inactivity_alert(client, db, treatment, doctor_h):
    db.add(symptom(treatment, 5, 2))
    db.commit()
    found = [a for a in alerts(client, doctor_h) if a["type"] != "labs_due"]
    assert [a["type"] for a in found] == ["inactivity"]
    assert "5 dni" in found[0]["message"]


def test_latest_lab_decides(client, db, treatment, doctor_h):
    db.add_all([symptom(treatment, 0, 1), lab(treatment, 20, 58)])
    db.commit()
    assert [a["type"] for a in alerts(client, doctor_h)] == ["lab"]
    db.add(lab(treatment, 2, 30))
    db.commit()
    assert alerts(client, doctor_h) == []


def test_high_severity_alert(client, db, treatment, doctor_h):
    db.add_all([symptom(treatment, 1, 5), symptom(treatment, 10, 5)])
    db.commit()
    found = [a for a in alerts(client, doctor_h) if a["type"] == "symptom"]
    assert len(found) == 1
    assert found[0]["level"] == "high"


def test_alerts_only_for_doctor(client, treatment, patient_h):
    assert client.get("/api/alerts", headers=patient_h).status_code == 403


def test_mark_alerts_read(client, db, treatment, doctor_h):
    db.add_all([symptom(treatment, 0, 1), lab(treatment, 5, 58)])
    db.commit()
    assert all(not a["read"] for a in alerts(client, doctor_h))
    assert client.post("/api/alerts/read", json={"treatment_id": treatment.id}, headers=doctor_h).status_code == 204
    assert all(a["read"] for a in alerts(client, doctor_h))
    assert client.post("/api/alerts/read", json={}, headers=doctor_h).status_code == 204
    db.add(lab(treatment, 1, 70))
    db.commit()
    assert [a["read"] for a in alerts(client, doctor_h) if a["type"] == "lab"] == [False]


def test_read_key_ignores_daily_message_change(client, db, treatment, doctor_h):
    db.add(symptom(treatment, 5, 2))
    db.commit()
    found = [a for a in alerts(client, doctor_h) if a["type"] == "inactivity"][0]
    assert "dni" not in found["key"]


def test_mark_read_only_for_doctor(client, treatment, patient_h):
    assert client.post("/api/alerts/read", json={}, headers=patient_h).status_code == 403
