from app.timeutil import today


def add_symptom(client, treatment, headers):
    body = {"log_date": today().isoformat(), "symptom": "Sucha skóra", "severity": 2}
    return client.post(f"/api/treatments/{treatment.id}/symptoms", json=body, headers=headers).json()


def add_lab(client, treatment, headers, value=20):
    body = {"test_date": today().isoformat(), "test_name": "ALT", "value": value, "unit": "U/l",
            "ref_min": 0, "ref_max": 40}
    return client.post(f"/api/treatments/{treatment.id}/labs", json=body, headers=headers).json()


def test_patient_edits_and_deletes_own_symptom(client, treatment, patient_h):
    entry = add_symptom(client, treatment, patient_h)
    body = {"log_date": entry["log_date"], "symptom": "Suche usta", "severity": 4, "note": "poprawka"}
    res = client.put(f"/api/symptoms/{entry['id']}", json=body, headers=patient_h)
    assert res.status_code == 200
    assert res.json()["symptom"] == "Suche usta"
    assert client.delete(f"/api/symptoms/{entry['id']}", headers=patient_h).status_code == 204
    assert client.get(f"/api/treatments/{treatment.id}/symptoms", headers=patient_h).json() == []


def test_others_cannot_touch_symptom(client, treatment, patient_h, other_h, doctor_h):
    entry = add_symptom(client, treatment, patient_h)
    assert client.delete(f"/api/symptoms/{entry['id']}", headers=other_h).status_code == 403
    assert client.delete(f"/api/symptoms/{entry['id']}", headers=doctor_h).status_code == 403


def test_lab_edit_recomputes_range(client, treatment, doctor_h):
    lab = add_lab(client, treatment, doctor_h, value=20)
    assert lab["out_of_range"] is False
    body = {**{k: lab[k] for k in ("test_date", "test_name", "unit", "ref_min", "ref_max")}, "value": 80}
    res = client.put(f"/api/labs/{lab['id']}", json=body, headers=doctor_h)
    assert res.json()["out_of_range"] is True
    assert client.delete(f"/api/labs/{lab['id']}", headers=doctor_h).status_code == 204


def test_patient_cannot_edit_lab(client, treatment, doctor_h, patient_h):
    lab = add_lab(client, treatment, doctor_h)
    assert client.delete(f"/api/labs/{lab['id']}", headers=patient_h).status_code == 403
