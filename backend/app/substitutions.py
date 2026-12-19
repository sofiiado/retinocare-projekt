from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Role, Substitution, User
from app.timeutil import today as local_today

MAX_DAYS = 180


def active_on(day: date):
    return (Substitution.cancelled_at.is_(None), Substitution.start_date <= day, Substitution.end_date >= day)


def covered_doctor_ids(db: Session, substitute_id: int, day: date | None = None) -> list[int]:
    day = day or local_today()
    return list(db.scalars(select(Substitution.doctor_id).where(
        Substitution.substitute_id == substitute_id, *active_on(day))))


def treating_doctor_ids(db: Session, user: User) -> list[int]:
    return [user.id, *covered_doctor_ids(db, user.id)]


def can_treat(db: Session, user: User, doctor_id: int) -> bool:
    return user.role == Role.doctor and (doctor_id == user.id or doctor_id in covered_doctor_ids(db, user.id))


def current_substitution(db: Session, doctor_id: int, day: date | None = None) -> Substitution | None:
    return db.scalar(select(Substitution).where(Substitution.doctor_id == doctor_id, *active_on(day or local_today()))
                     .order_by(Substitution.start_date))


def current_substitute(db: Session, doctor_id: int, day: date | None = None) -> User | None:
    found = current_substitution(db, doctor_id, day)
    return db.get(User, found.substitute_id) if found else None
