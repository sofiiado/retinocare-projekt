from datetime import datetime

from app import ics
from app.models import Visit


def unfold(body):
    return body.replace("\r\n ", "")


def planned_visit(db, treatment, when=datetime(2030, 7, 15, 10, 30), status="planned"):
    visit = Visit(treatment_id=treatment.id, scheduled_at=when, status=status)
    db.add(visit)
    db.commit()
    return visit


def test_patient_downloads_visit(client, db, treatment, patient_h):
    visit = planned_visit(db, treatment)
    res = client.get(f"/api/visits/{visit.id}/calendar.ics", headers=patient_h)
    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/calendar")
    assert 'filename="wizyta-2030-07-15.ics"' in res.headers["content-disposition"]
    body = unfold(res.text)
    assert body.startswith("BEGIN:VCALENDAR\r\n") and body.endswith("END:VCALENDAR\r\n")
    assert "DTSTART:20300715T083000Z" in body and "DTEND:20300715T090000Z" in body
    assert f"UID:visit-{visit.id}@retinocare" in body
    assert "SUMMARY:Wizyta kontrolna - dr Test Lekarz" in body
    assert "TRIGGER:-PT120M" in body


def test_doctor_sees_only_initial(client, db, treatment, doctor_h):
    visit = planned_visit(db, treatment, when=datetime(2030, 1, 10, 9, 0))
    body = unfold(client.get(f"/api/visits/{visit.id}/calendar.ics", headers=doctor_h).text)
    assert "DTSTART:20300110T080000Z" in body
    assert "SUMMARY:Wizyta kontrolna - Test P." in body
    assert "Pacjent" not in body


def test_access_and_status(client, db, treatment, other_h, patient_h):
    visit = planned_visit(db, treatment)
    assert client.get(f"/api/visits/{visit.id}/calendar.ics", headers=other_h).status_code == 403
    assert client.get("/api/visits/9999/calendar.ics", headers=patient_h).status_code == 404
    done = planned_visit(db, treatment, status="cancelled")
    assert client.get(f"/api/visits/{done.id}/calendar.ics", headers=patient_h).status_code == 400


def test_escaping_and_folding():
    body = ics.event(uid="x@retinocare", start_local=datetime(2030, 1, 1, 12, 0), minutes=30,
                     summary="Wizyta; zażółć, gęślą jaźń " * 4, description="Linia 1\nLinia 2")
    for line in body.split("\r\n"):
        assert len(line.encode()) <= 75
    text = unfold(body)
    assert "SUMMARY:Wizyta\\; zażółć\\, gęślą jaźń" in text
    assert "DESCRIPTION:Linia 1\\nLinia 2" in text
