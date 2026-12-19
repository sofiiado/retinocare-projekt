from datetime import timedelta

from app.models import DoseIntake, Role, SymptomLog
from app.timeutil import today
from tests.conftest import login, make_user


def stats(client, db):
    make_user(db, "admin@test.pl", Role.admin)
    return client.get("/api/admin/stats", headers=login(client, "admin@test.pl")).json()


def test_counts(client, db, doctor, patient, other_patient, treatment):
    db.add(SymptomLog(treatment_id=treatment.id, log_date=today(), symptom="Sucha skóra", severity=5))
    db.add_all([DoseIntake(treatment_id=treatment.id, intake_date=today() - timedelta(days=d), taken=d != 1,
                           dose_mg=40) for d in range(1, 5)])
    db.commit()
    data = stats(client, db)
    assert data["users"]["patient"] == 2 and data["users"]["doctor"] == 1 and data["users"]["admin"] == 1
    assert data["users"]["patients_without_doctor"] == 1
    assert data["treatments"]["active"] == 1 and data["treatments"]["with_alerts"] == 1
    assert data["treatments"]["with_dose_diary"] == 1 and 0 < data["treatments"]["avg_adherence"] < 1
    assert data["activity"]["symptom_entries"] == 1 and data["activity"]["dose_entries"] == 4
    assert len(data["registrations"]) == 12
    assert data["registrations"][-1]["count"] >= 4


def test_logins_counted(client, db, patient, patient_h):
    data = stats(client, db)
    assert data["activity"]["logins"] >= 2 and data["activity"]["active_users"] >= 2


def test_admin_only(client, doctor_h):
    assert client.get("/api/admin/stats", headers=doctor_h).status_code == 403
