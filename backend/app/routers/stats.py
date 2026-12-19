from datetime import date, datetime, time, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import adherence
from app.db import get_db
from app.deps import require_roles
from app.models import (AuditLog, CareLink, DoseIntake, Message, ReminderLog, Role, SymptomLog, Treatment, User,
                        Visit)
from app.routers.alerts import treatment_alerts
from app.schemas import AdminStats
from app.timeutil import today as local_today

router = APIRouter(prefix="/api/admin", tags=["stats"])

WEEKS = 12


def count(db: Session, query) -> int:
    return db.scalar(query) or 0


def week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


@router.get("/stats", response_model=AdminStats)
def admin_stats(admin: User = Depends(require_roles(Role.admin)), db: Session = Depends(get_db)):
    today = local_today()
    week_ago = datetime.combine(today - timedelta(days=6), time.min)

    users_by_role = {role.value: count(db, select(func.count(User.id)).where(User.role == role)) for role in Role}
    users = {
        **users_by_role,
        "blocked": count(db, select(func.count(User.id)).where(User.is_active.is_(False))),
        "pending_doctors": count(db, select(func.count(User.id)).where(User.approval_status == "pending")),
        "unverified": count(db, select(func.count(User.id)).where(User.email_verified.is_(False))),
        "patients_without_doctor": count(db, select(func.count(User.id)).where(
            User.role == Role.patient, User.is_active.is_(True),
            ~User.id.in_(select(CareLink.patient_id)))),
    }

    active = db.scalars(select(Treatment).where(Treatment.status == "active")).all()
    rates = []
    flagged = 0
    for t in active:
        stats = adherence.summary(t, db, today)
        if stats["diary_used"] and stats["rate"] is not None:
            rates.append(stats["rate"])
        if treatment_alerts(t, "", today, db):
            flagged += 1
    treatments = {
        "active": len(active),
        "finished": count(db, select(func.count(Treatment.id)).where(Treatment.status == "finished")),
        "with_alerts": flagged,
        "avg_adherence": round(sum(rates) / len(rates), 3) if rates else None,
        "with_dose_diary": len(rates),
    }

    activity = {
        "logins": count(db, select(func.count(AuditLog.id)).where(
            AuditLog.created_at >= week_ago, AuditLog.action.like("Logowanie%"))),
        "active_users": count(db, select(func.count(func.distinct(AuditLog.user_id))).where(
            AuditLog.created_at >= week_ago, AuditLog.action.like("Logowanie%"))),
        "failed_logins": count(db, select(func.count(AuditLog.id)).where(
            AuditLog.created_at >= week_ago, AuditLog.action.like("Nieudane logowanie%"))),
        "symptom_entries": count(db, select(func.count(SymptomLog.id)).where(
            SymptomLog.log_date >= week_ago.date())),
        "dose_entries": count(db, select(func.count(DoseIntake.id)).where(DoseIntake.intake_date >= week_ago.date())),
        "messages": count(db, select(func.count(Message.id)).where(Message.created_at >= week_ago)),
        "reminders_sent": count(db, select(func.count(ReminderLog.id)).where(ReminderLog.sent_on >= week_ago.date())),
        "visits_planned": count(db, select(func.count(Visit.id)).where(
            Visit.status == "planned", Visit.scheduled_at >= datetime.combine(today, time.min))),
    }

    first = week_start(today) - timedelta(weeks=WEEKS - 1)
    created = db.scalars(select(User.created_at).where(User.created_at >= datetime.combine(first, time.min))).all()
    per_week = {first + timedelta(weeks=i): 0 for i in range(WEEKS)}
    for moment in created:
        key = week_start(moment.date())
        if key in per_week:
            per_week[key] += 1
    registrations = [{"week_start": day, "count": n} for day, n in per_week.items()]

    return AdminStats(users=users, treatments=treatments, activity=activity, registrations=registrations)
