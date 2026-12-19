import os
from datetime import datetime, timezone

from sqlalchemy import select

from app import care
from app.db import SessionLocal
from app.models import Role, User
from app.security import hash_password, verify_password


def ensure_user(db, email, password, first, last, role, reset_password=False):
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        db.add(User(email=email, password_hash=hash_password(password), first_name=first, last_name=last,
                    role=role, email_verified=True, email_reminders=role == Role.admin,
                    privacy_accepted_at=datetime.now(timezone.utc).replace(tzinfo=None)))
    elif reset_password and not verify_password(password, user.password_hash):
        user.password_hash = hash_password(password)
        user.token_version += 1


def main():
    admin_password = os.environ.get("ADMIN_PASSWORD", "ZmienToHaslo123")
    with SessionLocal() as db:
        ensure_user(db, "admin@retinocare.pl", admin_password,
                    "Admin", "Systemu", Role.admin, reset_password=True)
        if os.environ.get("SEED_DEMO_USERS", "1") == "1":
            ensure_user(db, "lekarz@retinocare.pl", "Lekarz12345",
                        "Anna", "Kowalska", Role.doctor)
            ensure_user(db, "pacjent@retinocare.pl", "Pacjent12345",
                        "Jan", "Testowy", Role.patient)
            db.flush()
            doctor = db.scalar(select(User).where(User.email == "lekarz@retinocare.pl"))
            patient = db.scalar(select(User).where(User.email == "pacjent@retinocare.pl"))
            care.link(db, doctor.id, patient.id, "admin")
            doctor.email_reminders = patient.email_reminders = False
            for demo in (doctor, patient):
                demo.privacy_accepted_at = demo.privacy_accepted_at or datetime.now(timezone.utc).replace(tzinfo=None)
        db.commit()
    print("Gotowe: konta utworzone lub zaktualizowane.")


if __name__ == "__main__":
    main()