from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import LabResult, MoodCheck, PregnancyCheck, Treatment, Visit
from app.schemas import ScheduleItem

MOOD_INTERVAL_DAYS = 7
MOOD_ALERT_SCORE = 3
PREGNANCY_INTERVAL_DAYS = 30


def last_mood(treatment: Treatment, db: Session) -> MoodCheck | None:
    return db.scalar(select(MoodCheck).where(MoodCheck.treatment_id == treatment.id)
                     .order_by(MoodCheck.check_date.desc(), MoodCheck.id.desc()))


def mood_item(treatment: Treatment, today: date, db: Session) -> ScheduleItem:
    last = last_mood(treatment, db)
    due = last.check_date + timedelta(days=MOOD_INTERVAL_DAYS) if last else max(treatment.start_date, today)
    return ScheduleItem(key="mood", title="Ankieta samopoczucia", due_date=due, overdue=due < today,
                        details="Dwa krótkie pytania o nastrój, raz w tygodniu.")


def last_pregnancy(treatment: Treatment, db: Session) -> PregnancyCheck | None:
    return db.scalar(select(PregnancyCheck).where(PregnancyCheck.treatment_id == treatment.id)
                     .order_by(PregnancyCheck.check_date.desc(), PregnancyCheck.id.desc()))


def pregnancy_item(treatment: Treatment, today: date, db: Session) -> ScheduleItem:
    last = last_pregnancy(treatment, db)
    due = last.check_date + timedelta(days=PREGNANCY_INTERVAL_DAYS) if last else treatment.start_date
    return ScheduleItem(key="pregnancy", title="Test ciążowy i potwierdzenie antykoncepcji", due_date=due,
                        overdue=due < today, details="Program zapobiegania ciąży - raz w miesiącu.")


def labs_item(treatment: Treatment, today: date, db: Session) -> ScheduleItem:
    last = db.scalar(select(func.max(LabResult.test_date)).where(LabResult.treatment_id == treatment.id))
    due = last + timedelta(days=treatment.lab_interval_days) if last else treatment.start_date
    details = "Próby wątrobowe (ALT, AST) i lipidogram (cholesterol, trójglicerydy)"
    if last:
        details += f" - ostatnie {last:%d.%m.%Y}"
    return ScheduleItem(key="labs", title="Badania kontrolne", due_date=due, overdue=due < today, details=details)


def visit_item(treatment: Treatment, today: date, db: Session) -> ScheduleItem | None:
    visit = db.scalar(select(Visit).where(Visit.treatment_id == treatment.id, Visit.status == "planned",
                                          func.date(Visit.scheduled_at) >= today)
                      .order_by(Visit.scheduled_at).limit(1))
    if visit is None:
        return None
    return ScheduleItem(key="visit", title="Wizyta kontrolna", due_date=visit.scheduled_at.date(), overdue=False,
                        details=f"Godzina {visit.scheduled_at:%H:%M}")


def schedule_for(treatment: Treatment, today: date, db: Session) -> list[ScheduleItem]:
    if treatment.status != "active":
        return []
    items = [mood_item(treatment, today, db)]
    if treatment.pregnancy_prevention:
        items.append(pregnancy_item(treatment, today, db))
    items.append(labs_item(treatment, today, db))
    visit = visit_item(treatment, today, db)
    if visit:
        items.append(visit)
    return sorted(items, key=lambda i: i.due_date)
