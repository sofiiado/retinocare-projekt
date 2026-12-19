import random
from datetime import datetime, time, timedelta

from sqlalchemy import select

from app import care
from app.db import SessionLocal
from app.models import AuditLog, DoseChange, DoseIntake, Visit, LabResult, PregnancyCheck, Role, SymptomLog, Treatment, User
from app.security import hash_password
from app.timeutil import today

DEMO_PASSWORD = "Demo12345"

PATIENTS = [
    {
        "email": "maria.demo@retinocare.pl", "weight": 62, "pregnancy": True, "pregnancy_check": 20, "first": "Maria", "last": "Nowak",
        "started_days_ago": 33, "length": 120, "dose": 40, "last_entry_days_ago": 0,
        "symptoms": {"Sucha skóra": (4, -0.06), "Suche usta": (3, -0.03)},
        "intakes": (30, [9, 23]),
        "visits": [(0, 3, "Trądzik umiarkowany, start 40 mg/d."), (28, 2, "Dobra tolerancja, suchość ust."),
                   (60, None, None)],
        "labs": [(0, "ALT", 22, "U/l", 0, 40), (0, "Trójglicerydy", 118, "mg/dl", 0, 150),
                 (28, "ALT", 29, "U/l", 0, 40), (28, "Trójglicerydy", 141, "mg/dl", 0, 150)],
    },
    {
        "email": "piotr.demo@retinocare.pl", "weight": 78, "first": "Piotr", "last": "Zieliński",
        "started_days_ago": 61, "length": 150, "dose": 30, "last_entry_days_ago": 6,
        "symptoms": {"Sucha skóra": (3, -0.02), "Suche oczy": (2, 0.0)},
        "visits": [(0, 3, "Trądzik umiarkowany."), (30, 2, None), (60, None, None)],
        "labs": [(0, "ALT", 25, "U/l", 0, 40), (30, "ALT", 31, "U/l", 0, 40),
                 (30, "Cholesterol", 176, "mg/dl", 0, 190)],
    },
    {
        "email": "katarzyna.demo@retinocare.pl", "weight": 55, "pregnancy": True, "pregnancy_check": None, "first": "Katarzyna", "last": "Wójcik",
        "started_days_ago": 16, "length": 120, "dose": 20, "last_entry_days_ago": 1,
        "symptoms": {"Sucha skóra": (3, 0.05), "Bóle stawów": (2, 0.18)},
        "intakes": (14, [1, 3, 4, 8, 11]),
        "visits": [(0, 4, "Trądzik ciężki, start 20 mg/d, program ciążowy.")],
        "labs": [(0, "ALT", 34, "U/l", 0, 40), (14, "ALT", 58, "U/l", 0, 40),
                 (14, "Cholesterol", 201, "mg/dl", 0, 190)],
    },
]


def add_extras(db, treatment, spec):
    has_visits = db.scalar(select(Visit.id).where(Visit.treatment_id == treatment.id).limit(1))
    if spec.get("visits") and not has_visits:
        for day, grade, note in spec["visits"]:
            when = datetime.combine(treatment.start_date + timedelta(days=day), time(10, 30))
            db.add(Visit(treatment_id=treatment.id, scheduled_at=when, status="planned" if grade is None else "done",
                         acne_grade=grade, doctor_note=note))
    if spec.get("intakes"):
        recorded = set(db.scalars(select(DoseIntake.intake_date).where(DoseIntake.treatment_id == treatment.id)))
        days, missed = spec["intakes"]
        for back in range(1, days + 1):
            day = today() - timedelta(days=back)
            if day >= treatment.start_date and day not in recorded:
                taken = back not in missed
                db.add(DoseIntake(treatment_id=treatment.id, intake_date=day, taken=taken,
                                  dose_mg=treatment.daily_dose_mg if taken else 0))
    if treatment.weight_kg is None:
        treatment.weight_kg = spec["weight"]
    if spec.get("pregnancy") and not treatment.pregnancy_prevention:
        treatment.pregnancy_prevention = True
        if spec["pregnancy_check"] is not None:
            db.add(PregnancyCheck(treatment_id=treatment.id, check_date=today() - timedelta(days=spec["pregnancy_check"]),
                                  test_negative=True, contraception=True))


def add_patient(db, doctor, spec, rng):
    existing = db.scalar(select(User).where(User.email == spec["email"]))
    if existing:
        existing.email_reminders = False
        existing.privacy_accepted_at = existing.privacy_accepted_at or datetime.now()
        for t in db.scalars(select(Treatment).where(Treatment.patient_id == existing.id)):
            add_extras(db, t, spec)
        return False
    patient = User(email=spec["email"], password_hash=hash_password(DEMO_PASSWORD),
                   first_name=spec["first"], last_name=spec["last"], role=Role.patient,
                   email_verified=True, email_reminders=False, privacy_accepted_at=datetime.now())
    db.add(patient)
    db.flush()

    start = today() - timedelta(days=spec["started_days_ago"])
    treatment = Treatment(patient_id=patient.id, doctor_id=doctor.id, drug_name="Izotretynoina",
                          daily_dose_mg=spec["dose"], start_date=start, weight_kg=spec["weight"],
                          end_date=start + timedelta(days=spec["length"] - 1),
                          notes="Kontrola prób wątrobowych i lipidogramu co 4 tygodnie.")
    db.add(treatment)
    db.flush()
    care.link(db, doctor.id, patient.id, "treatment")
    add_extras(db, treatment, spec)
    db.add(DoseChange(treatment_id=treatment.id, start_date=start, daily_dose_mg=spec["dose"]))

    last_day = spec["started_days_ago"] - spec["last_entry_days_ago"]
    for day in range(last_day + 1):
        if day != last_day and rng.random() < 0.3:
            continue
        for name, (base, slope) in spec["symptoms"].items():
            severity = round(base + slope * day + rng.uniform(-0.6, 0.6))
            db.add(SymptomLog(treatment_id=treatment.id, log_date=start + timedelta(days=day),
                              symptom=name, severity=max(1, min(5, severity))))

    for day, name, value, unit, ref_min, ref_max in spec["labs"]:
        db.add(LabResult(treatment_id=treatment.id, test_date=start + timedelta(days=day),
                         test_name=name, value=value, unit=unit, ref_min=ref_min, ref_max=ref_max,
                         out_of_range=not ref_min <= value <= ref_max))
    db.add(AuditLog(user_id=None, action=f"Dane demonstracyjne: pacjent {spec['email']}"))
    return True


def main():
    rng = random.Random(42)
    with SessionLocal() as db:
        doctor = db.scalar(select(User).where(User.email == "lekarz@retinocare.pl"))
        if doctor is None:
            print("Brak konta lekarz@retinocare.pl - najpierw uruchom: python -m app.seed")
            return
        added = [spec["email"] for spec in PATIENTS if add_patient(db, doctor, spec, rng)]
        db.commit()
    if added:
        print(f"Dodano pacjentów demo (hasło {DEMO_PASSWORD}): {', '.join(added)}")
    else:
        print("Pacjenci demo już istnieją - uzupełniono tylko brakujące dane.")


if __name__ == "__main__":
    main()
