from app.timeutil import today


def test_mood_check_and_alert(client, treatment, patient_h, doctor_h):
    res = client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 2, "mood": 2}, headers=patient_h)
    assert res.status_code == 201
    assert res.json()["score"] == 4 and res.json()["check_date"] == today().isoformat()
    again = client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 0, "mood": 0}, headers=patient_h)
    assert again.status_code == 409
    alerts = client.get("/api/alerts", headers=doctor_h).json()
    assert any(a["type"] == "mood" and a["level"] == "high" for a in alerts)


def test_low_mood_score_gives_no_alert(client, treatment, patient_h, doctor_h):
    client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 1, "mood": 1}, headers=patient_h)
    assert not any(a["type"] == "mood" for a in client.get("/api/alerts", headers=doctor_h).json())


def test_mood_values_validated(client, treatment, patient_h):
    res = client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 4, "mood": 0}, headers=patient_h)
    assert res.status_code == 422


def test_doctor_cannot_fill_mood(client, treatment, doctor_h):
    res = client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 0, "mood": 0}, headers=doctor_h)
    assert res.status_code == 403


def test_schedule_mood_due(client, treatment, patient_h):
    def mood_due():
        items = client.get(f"/api/treatments/{treatment.id}/schedule", headers=patient_h).json()
        return next(i["due_date"] for i in items if i["key"] == "mood")

    assert mood_due() == today().isoformat()
    client.post(f"/api/treatments/{treatment.id}/mood", json={"interest": 0, "mood": 0}, headers=patient_h)
    assert mood_due() > today().isoformat()


def enable_program(client, treatment, doctor_h):
    res = client.patch(f"/api/treatments/{treatment.id}", json={"pregnancy_prevention": True}, headers=doctor_h)
    assert res.json()["pregnancy_prevention"] is True


def test_pregnancy_requires_program(client, treatment, patient_h):
    res = client.post(f"/api/treatments/{treatment.id}/pregnancy",
                      json={"test_negative": True, "contraception": True}, headers=patient_h)
    assert res.status_code == 400


def test_pregnancy_overdue_and_confirmed(client, treatment, patient_h, doctor_h):
    enable_program(client, treatment, doctor_h)
    assert any(a["type"] == "pregnancy" for a in client.get("/api/alerts", headers=doctor_h).json())
    res = client.post(f"/api/treatments/{treatment.id}/pregnancy",
                      json={"test_negative": True, "contraception": True}, headers=patient_h)
    assert res.status_code == 201
    assert not any(a["type"] == "pregnancy" for a in client.get("/api/alerts", headers=doctor_h).json())
    keys = [i["key"] for i in client.get(f"/api/treatments/{treatment.id}/schedule", headers=patient_h).json()]
    assert "pregnancy" in keys


def test_positive_test_is_urgent(client, treatment, patient_h, doctor_h):
    enable_program(client, treatment, doctor_h)
    client.post(f"/api/treatments/{treatment.id}/pregnancy",
                json={"test_negative": False, "contraception": True}, headers=patient_h)
    found = [a for a in client.get("/api/alerts", headers=doctor_h).json() if a["type"] == "pregnancy"]
    assert found and found[0]["level"] == "high" and "DODATNI" in found[0]["message"]


def test_labs_due_alert_and_schedule(client, db, treatment, doctor_h, patient_h):
    from datetime import timedelta
    from app.models import LabResult
    assert any(a["type"] == "labs_due" for a in client.get("/api/alerts", headers=doctor_h).json())
    db.add(LabResult(treatment_id=treatment.id, test_date=today() - timedelta(days=3), test_name="ALT",
                     value=20, unit="U/l", ref_min=0, ref_max=40, out_of_range=False))
    db.commit()
    assert not any(a["type"] == "labs_due" for a in client.get("/api/alerts", headers=doctor_h).json())
    items = {i["key"]: i for i in client.get(f"/api/treatments/{treatment.id}/schedule", headers=patient_h).json()}
    assert items["labs"]["due_date"] == (today() + timedelta(days=25)).isoformat()


def test_lab_interval_validated(client, treatment, doctor_h):
    res = client.patch(f"/api/treatments/{treatment.id}", json={"lab_interval_days": 3}, headers=doctor_h)
    assert res.status_code == 422
