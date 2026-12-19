from datetime import timedelta

from app.timeutil import today


def test_create_records_initial_dose(client, doctor_h, patient):
    body = {"patient_id": patient.id, "drug_name": "Izotretynoina", "daily_dose_mg": 20,
            "start_date": today().isoformat(), "weight_kg": 60}
    t = client.post("/api/treatments", json=body, headers=doctor_h).json()
    assert t["weight_kg"] == 60 and t["target_mg_per_kg"] == 120
    doses = client.get(f"/api/treatments/{t['id']}/doses", headers=doctor_h).json()
    assert [(d["start_date"], d["daily_dose_mg"]) for d in doses] == [(today().isoformat(), 20)]


def test_dose_change_from_date(client, db, treatment, doctor_h, patient_h):
    from app.models import DoseChange
    db.add(DoseChange(treatment_id=treatment.id, start_date=treatment.start_date, daily_dose_mg=40))
    db.commit()
    since = (today() - timedelta(days=10)).isoformat()
    res = client.patch(f"/api/treatments/{treatment.id}", json={"daily_dose_mg": 30, "dose_from": since},
                       headers=doctor_h)
    assert res.status_code == 200
    assert res.json()["daily_dose_mg"] == 30
    doses = client.get(f"/api/treatments/{treatment.id}/doses", headers=patient_h).json()
    assert [d["daily_dose_mg"] for d in doses] == [40, 30]
    earlier = (today() - timedelta(days=20)).isoformat()
    res = client.patch(f"/api/treatments/{treatment.id}", json={"daily_dose_mg": 20, "dose_from": earlier},
                       headers=doctor_h)
    assert res.status_code == 400


def test_dose_change_cannot_be_in_future(client, treatment, doctor_h):
    future = (today() + timedelta(days=3)).isoformat()
    res = client.patch(f"/api/treatments/{treatment.id}", json={"daily_dose_mg": 30, "dose_from": future},
                       headers=doctor_h)
    assert res.status_code == 400


def test_null_target_is_ignored(client, treatment, doctor_h):
    res = client.patch(f"/api/treatments/{treatment.id}", json={"target_mg_per_kg": None, "weight_kg": 70},
                       headers=doctor_h)
    assert res.status_code == 200
    assert res.json()["target_mg_per_kg"] == 120
    assert res.json()["weight_kg"] == 70
