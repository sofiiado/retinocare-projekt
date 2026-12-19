from datetime import timedelta

import pytest

from app.timeutil import today


@pytest.mark.parametrize("body, message", [
    ({"symptom": "Cokolwiek"}, "Wybierz objaw z listy"),
    ({"symptom": "Inny objaw"}, "Opisz objaw w notatce"),
    ({"log_date": (today() + timedelta(days=1)).isoformat()}, "Data nie może być z przyszłości"),
    ({"severity": 6}, None),
])
def test_symptom_validation(client, treatment, patient_h, body, message):
    payload = {"log_date": today().isoformat(), "symptom": "Sucha skóra", "severity": 3, **body}
    res = client.post(f"/api/treatments/{treatment.id}/symptoms", json=payload, headers=patient_h)
    assert res.status_code == 422
    if message:
        assert res.json()["detail"] == message


def test_other_symptom_with_note_is_accepted(client, treatment, patient_h):
    payload = {"log_date": today().isoformat(), "symptom": "Inny objaw", "severity": 2, "note": "Opuchnięte powieki"}
    assert client.post(f"/api/treatments/{treatment.id}/symptoms", json=payload, headers=patient_h).status_code == 201


def test_lab_reference_range_order(client, treatment, doctor_h):
    body = {"test_date": today().isoformat(), "test_name": "ALT", "value": 20, "unit": "U/l",
            "ref_min": 50, "ref_max": 10}
    res = client.post(f"/api/treatments/{treatment.id}/labs", json=body, headers=doctor_h)
    assert res.status_code == 422
    assert "granica" in res.json()["detail"]


def test_symptom_catalog(client):
    data = client.get("/api/catalog/symptoms").json()
    assert "Sucha skóra" in data["symptoms"]
    assert data["other"] == "Inny objaw"
