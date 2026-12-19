from datetime import timedelta

from app.timeutil import today


def new_treatment(patient_id, **extra):
    return {"patient_id": patient_id, "drug_name": "Izotretynoina", "daily_dose_mg": 20,
            "start_date": today().isoformat(), **extra}


def symptom(**extra):
    return {"log_date": today().isoformat(), "symptom": "Sucha skóra", "severity": 3, **extra}


def test_doctor_creates_treatment(client, doctor_h, patient):
    res = client.post("/api/treatments", json=new_treatment(patient.id), headers=doctor_h)
    assert res.status_code == 201
    assert res.json()["status"] == "active"


def test_only_one_active_treatment(client, doctor_h, patient, treatment):
    res = client.post("/api/treatments", json=new_treatment(patient.id), headers=doctor_h)
    assert res.status_code == 409


def test_end_before_start_rejected(client, doctor_h, patient):
    body = new_treatment(patient.id, end_date=(today() - timedelta(days=1)).isoformat())
    assert client.post("/api/treatments", json=body, headers=doctor_h).status_code == 400


def test_patient_sees_only_own_treatment(client, treatment, patient_h, other_h):
    assert len(client.get("/api/treatments", headers=patient_h).json()) == 1
    assert client.get("/api/treatments", headers=other_h).json() == []
    assert client.get(f"/api/treatments/{treatment.id}", headers=other_h).status_code == 403


def test_patient_adds_symptom(client, treatment, patient_h, doctor_h):
    res = client.post(f"/api/treatments/{treatment.id}/symptoms", json=symptom(), headers=patient_h)
    assert res.status_code == 201
    assert len(client.get(f"/api/treatments/{treatment.id}/symptoms", headers=doctor_h).json()) == 1


def test_finished_treatment_is_read_only(client, treatment, patient_h, doctor_h):
    res = client.patch(f"/api/treatments/{treatment.id}", json={"status": "finished"}, headers=doctor_h)
    assert res.status_code == 200
    res = client.post(f"/api/treatments/{treatment.id}/symptoms", json=symptom(), headers=patient_h)
    assert res.status_code == 409
    lab = {"test_date": today().isoformat(), "test_name": "ALT", "value": 20, "unit": "U/l"}
    assert client.post(f"/api/treatments/{treatment.id}/labs", json=lab, headers=doctor_h).status_code == 409


def test_cannot_reactivate_when_other_active(client, db, treatment, patient, doctor_h):
    client.patch(f"/api/treatments/{treatment.id}", json={"status": "finished"}, headers=doctor_h)
    second = client.post("/api/treatments", json=new_treatment(patient.id), headers=doctor_h)
    assert second.status_code == 201
    res = client.patch(f"/api/treatments/{treatment.id}", json={"status": "active"}, headers=doctor_h)
    assert res.status_code == 409


def test_lab_out_of_range_flag(client, treatment, doctor_h):
    body = {"test_date": today().isoformat(), "test_name": "ALT", "value": 58, "unit": "U/l",
            "ref_min": 0, "ref_max": 40}
    res = client.post(f"/api/treatments/{treatment.id}/labs", json=body, headers=doctor_h)
    assert res.json()["out_of_range"] is True
