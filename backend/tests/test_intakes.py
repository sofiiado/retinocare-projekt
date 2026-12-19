from datetime import timedelta

from app.models import DoseChange, DoseIntake
from app.timeutil import today


def put(client, h, treatment, days_ago, **body):
    day = (today() - timedelta(days=days_ago)).isoformat()
    return client.put(f"/api/treatments/{treatment.id}/intakes/{day}", json=body, headers=h)


def adherence(client, h, treatment):
    return client.get(f"/api/treatments/{treatment.id}/adherence", headers=h).json()


def test_mark_today_taken(client, treatment, patient_h, doctor_h):
    res = put(client, patient_h, treatment, 0, taken=True)
    assert res.status_code == 200
    assert res.json()["dose_mg"] == 40
    put(client, patient_h, treatment, 0, taken=False)
    rows = client.get(f"/api/treatments/{treatment.id}/intakes", headers=doctor_h).json()
    assert len(rows) == 1 and rows[0]["taken"] is False and rows[0]["dose_mg"] == 0


def test_cumulative_uses_diary(client, treatment, patient_h):
    before = adherence(client, patient_h, treatment)
    assert before["planned_mg"] == before["actual_mg"] == 1240
    put(client, patient_h, treatment, 1, taken=False)
    put(client, patient_h, treatment, 2, taken=True, dose_mg=20)
    after = adherence(client, patient_h, treatment)
    assert after["planned_mg"] == 1240 and after["actual_mg"] == 1180
    assert after["missed_total"] == 1


def test_planned_dose_follows_dose_history(client, db, treatment, patient_h):
    db.add_all([DoseChange(treatment_id=treatment.id, start_date=treatment.start_date, daily_dose_mg=40),
                DoseChange(treatment_id=treatment.id, start_date=today() - timedelta(days=5), daily_dose_mg=60)])
    db.commit()
    assert put(client, patient_h, treatment, 1, taken=True).json()["dose_mg"] == 60
    assert put(client, patient_h, treatment, 10, taken=True).json()["dose_mg"] == 40


def test_rate_in_window(client, treatment, patient_h):
    for days_ago in range(0, 27):
        put(client, patient_h, treatment, days_ago, taken=True)
    put(client, patient_h, treatment, 27, taken=False)
    stats = adherence(client, patient_h, treatment)
    assert stats["elapsed_days"] == 30
    assert stats["taken_days"] == 27 and stats["missed_days"] == 1 and stats["unrecorded_days"] == 2
    assert stats["rate"] == 0.9


def test_rules(client, treatment, patient_h, doctor_h, other_h):
    assert put(client, patient_h, treatment, -1, taken=True).status_code == 400
    assert put(client, patient_h, treatment, 40, taken=True).status_code == 400
    assert put(client, doctor_h, treatment, 0, taken=True).status_code == 403
    assert put(client, other_h, treatment, 0, taken=True).status_code == 403
    put(client, patient_h, treatment, 0, taken=True)
    day = today().isoformat()
    assert client.delete(f"/api/treatments/{treatment.id}/intakes/{day}", headers=patient_h).status_code == 204
    assert client.get(f"/api/treatments/{treatment.id}/intakes", headers=patient_h).json() == []


def test_no_alert_without_diary(client, treatment, doctor_h):
    assert "adherence" not in [a["type"] for a in client.get("/api/alerts", headers=doctor_h).json()]


def test_adherence_alert(client, db, treatment, doctor_h):
    def alert_types():
        return [a["type"] for a in client.get("/api/alerts", headers=doctor_h).json()]
    db.add_all([DoseIntake(treatment_id=treatment.id, intake_date=today() - timedelta(days=d), taken=True,
                           dose_mg=40) for d in range(14)])
    db.commit()
    assert "adherence" not in alert_types()
    for row in db.query(DoseIntake).filter(DoseIntake.intake_date > today() - timedelta(days=5)):
        row.taken, row.dose_mg = False, 0
    db.commit()
    alerts = [a for a in client.get("/api/alerts", headers=doctor_h).json() if a["type"] == "adherence"]
    assert len(alerts) == 1 and "9 z 14" in alerts[0]["message"]
