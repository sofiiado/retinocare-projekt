from datetime import date, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import DoseChange, DoseIntake, Treatment

ADHERENCE_WINDOW_DAYS = 30
ALERT_WINDOW_DAYS = 14
ALERT_MIN_DAYS = 7
ALERT_RATE = 0.8


def dose_changes(treatment: Treatment, db: Session) -> list[DoseChange]:
    return db.scalars(select(DoseChange).where(DoseChange.treatment_id == treatment.id)
                      .order_by(DoseChange.start_date, DoseChange.id)).all()


def planned_dose_on(treatment: Treatment, changes: list[DoseChange], day: date) -> float:
    dose = changes[0].daily_dose_mg if changes else treatment.daily_dose_mg
    for change in changes:
        if change.start_date <= day:
            dose = change.daily_dose_mg
    return dose


def last_dose_day(treatment: Treatment, today: date) -> date:
    return min(today, treatment.end_date) if treatment.end_date else today


def summary(treatment: Treatment, db: Session, today: date, window: int = ADHERENCE_WINDOW_DAYS) -> dict:
    changes = dose_changes(treatment, db)
    intakes = {i.intake_date: i for i in db.scalars(
        select(DoseIntake).where(DoseIntake.treatment_id == treatment.id))}
    last = last_dose_day(treatment, today)

    planned_mg = actual_mg = 0.0
    day = treatment.start_date
    while day <= last:
        planned = planned_dose_on(treatment, changes, day)
        planned_mg += planned
        record = intakes.get(day)
        actual_mg += planned if record is None else (record.dose_mg if record.taken else 0)
        day += timedelta(days=1)

    start = max(treatment.start_date, last - timedelta(days=window - 1))
    elapsed = (last - start).days + 1 if last >= start else 0
    in_window = [i for d, i in intakes.items() if start <= d <= last]
    taken = sum(1 for i in in_window if i.taken)
    missed = sum(1 for i in in_window if not i.taken)
    return {
        "window_days": window,
        "elapsed_days": elapsed,
        "taken_days": taken,
        "missed_days": missed,
        "unrecorded_days": max(0, elapsed - taken - missed),
        "rate": round(taken / elapsed, 3) if elapsed else None,
        "planned_mg": round(planned_mg),
        "actual_mg": round(actual_mg),
        "missed_total": sum(1 for d, i in intakes.items() if not i.taken and d <= last),
        "diary_used": bool(intakes),
    }
