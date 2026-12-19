from datetime import timedelta

from app import reminders
from app.models import DoseIntake, LabResult, MoodCheck, SymptomLog
from app.timeutil import today


def run(db, day=None):
    return reminders.run(db, day or today())


def to(mailbox, email):
    return [m for m in mailbox if m["To"] == email]


def text(message):
    return message.get_body(("plain",)).get_content()


def test_patient_gets_one_email_with_due_items(db, mailbox, patient, treatment):
    assert run(db)["patients"] == 1
    mails = to(mailbox, patient.email)
    assert len(mails) == 1
    body = text(mails[0])
    assert "Ankieta samopoczucia" in body and "Badania kontrolne" in body
    assert "Moje konto" in body


def test_not_repeated_daily(db, mailbox, patient, treatment):
    run(db)
    run(db)
    run(db, today() + timedelta(days=1))
    assert len(to(mailbox, patient.email)) == 1
    run(db, today() + timedelta(days=3))
    assert len(to(mailbox, patient.email)) == 2


def test_nothing_due_nothing_sent(db, mailbox, patient, treatment):
    db.add_all([MoodCheck(treatment_id=treatment.id, check_date=today(), interest=0, mood=0, score=0),
                LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=20, unit="U/l",
                          ref_min=0, ref_max=40, out_of_range=False)])
    db.commit()
    run(db)
    assert to(mailbox, patient.email) == []


def test_dose_reminder_only_with_diary(db, mailbox, patient, treatment):
    db.add_all([MoodCheck(treatment_id=treatment.id, check_date=today(), interest=0, mood=0, score=0),
                LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=20, unit="U/l",
                          ref_min=0, ref_max=40, out_of_range=False),
                DoseIntake(treatment_id=treatment.id, intake_date=today() - timedelta(days=3), taken=True,
                           dose_mg=40)])
    db.commit()
    run(db)
    mails = to(mailbox, patient.email)
    assert len(mails) == 1 and "wczorajszej dawki" in text(mails[0])


def test_opt_out(client, db, mailbox, patient, treatment, patient_h):
    res = client.patch("/api/auth/preferences", json={"email_reminders": False}, headers=patient_h)
    assert res.status_code == 200 and res.json()["email_reminders"] is False
    db.expire_all()
    run(db)
    assert to(mailbox, patient.email) == []


def test_doctor_digest_without_medical_values(db, mailbox, doctor, patient, treatment):
    db.add_all([SymptomLog(treatment_id=treatment.id, log_date=today(), symptom="Bóle stawów", severity=5),
                LabResult(treatment_id=treatment.id, test_date=today(), test_name="ALT", value=99, unit="U/l",
                          ref_min=0, ref_max=40, out_of_range=True)])
    db.commit()
    assert run(db)["doctors"] == 1
    mails = to(mailbox, doctor.email)
    body = text(mails[0])
    assert "Test Pacjent" in body and "wynik badania poza normą" in body
    assert "99" not in body
    run(db)
    assert len(to(mailbox, doctor.email)) == 1


def test_doctor_digest_skips_read_alerts(client, db, mailbox, doctor, treatment, doctor_h):
    db.add(SymptomLog(treatment_id=treatment.id, log_date=today(), symptom="Bóle stawów", severity=5))
    db.commit()
    client.post("/api/alerts/read", json={}, headers=doctor_h)
    run(db)
    assert to(mailbox, doctor.email) == []


def test_dry_run_sends_nothing(db, mailbox, patient, treatment, capsys):
    reminders.run(db, today(), dry_run=True)
    assert mailbox == [] and "[próba]" in capsys.readouterr().out
