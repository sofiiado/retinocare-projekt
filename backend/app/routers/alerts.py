from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import adherence, substitutions
from app.db import get_db
from app.deps import require_roles
from app.models import AlertRead, LabResult, Role, SymptomLog, Treatment, User
from app.schedule import MOOD_ALERT_SCORE, labs_item, last_mood, last_pregnancy, pregnancy_item
from app.schemas import AlertOut, AlertsRead
from app.timeutil import today as local_today

router = APIRouter(prefix="/api/alerts", tags=["alerts"])

INACTIVITY_DAYS = 3
HIGH_SEVERITY = 4
SYMPTOM_WINDOW_DAYS = 7


def format_range(ref_min: float | None, ref_max: float | None) -> str:
    low = "-" if ref_min is None else f"{ref_min:g}"
    high = "-" if ref_max is None else f"{ref_max:g}"
    return f"{low}-{high}"


def alert_key(a: AlertOut, detail: str = "") -> str:
    return f"{a.type}:{a.date.isoformat()}:{detail}"


def treatment_alerts(t: Treatment, patient_name: str, today: date, db: Session) -> list[AlertOut]:
    alerts = []
    base = {"treatment_id": t.id, "patient_id": t.patient_id, "patient_name": patient_name}

    labs = db.scalars(
        select(LabResult).where(LabResult.treatment_id == t.id).order_by(LabResult.test_date, LabResult.id)
    ).all()
    latest = {lab.test_name: lab for lab in labs}
    for lab in latest.values():
        if lab.out_of_range:
            alerts.append(AlertOut(
                **base, type="lab", level="high", date=lab.test_date,
                message=f"{lab.test_name}: {lab.value:g} {lab.unit} (norma {format_range(lab.ref_min, lab.ref_max)})",
            ))
            alerts[-1].key = alert_key(alerts[-1], lab.test_name)

    since = today - timedelta(days=SYMPTOM_WINDOW_DAYS)
    severe = db.scalars(
        select(SymptomLog)
        .where(SymptomLog.treatment_id == t.id, SymptomLog.log_date > since,
               SymptomLog.severity >= HIGH_SEVERITY)
        .order_by(SymptomLog.log_date.desc())
    ).all()
    if severe:
        worst: dict[str, int] = {}
        for log in severe:
            worst[log.symptom] = max(worst.get(log.symptom, 0), log.severity)
        details = ", ".join(f"{name} ({level}/5)" for name, level in worst.items())
        alerts.append(AlertOut(
            **base, type="symptom", level="high" if max(worst.values()) == 5 else "medium",
            date=severe[0].log_date, message=f"Wysokie nasilenie objawów: {details}",
        ))

    last_entry = db.scalar(select(func.max(SymptomLog.log_date)).where(SymptomLog.treatment_id == t.id))
    reference = last_entry or t.start_date
    days = (today - reference).days
    if days >= INACTIVITY_DAYS:
        message = (f"Brak wpisu w dzienniku od {days} dni" if last_entry
                   else f"Brak wpisów od początku leczenia ({days} dni)")
        alerts.append(AlertOut(**base, type="inactivity", level="medium", date=reference, message=message))

    mood = last_mood(t, db)
    if mood and mood.score >= MOOD_ALERT_SCORE and (today - mood.check_date).days <= 14:
        alerts.append(AlertOut(
            **base, type="mood", level="high", date=mood.check_date,
            message=f"Ankieta nastroju: wynik {mood.score}/6 - zalecana rozmowa z pacjentem",
        ))

    if t.pregnancy_prevention:
        check = last_pregnancy(t, db)
        if check and not check.test_negative:
            alerts.append(AlertOut(**base, type="pregnancy", level="high", date=check.check_date,
                                   message="DODATNI test ciążowy - pilny kontakt z pacjentką, wstrzymać lek"))
            alerts[-1].key = alert_key(alerts[-1], "positive")
        elif check and not check.contraception:
            alerts.append(AlertOut(**base, type="pregnancy", level="high", date=check.check_date,
                                   message="Pacjentka nie potwierdziła stosowania antykoncepcji"))
            alerts[-1].key = alert_key(alerts[-1], "contraception")
        due = pregnancy_item(t, today, db).due_date
        if due < today:
            late = (today - due).days
            alerts.append(AlertOut(**base, type="pregnancy", level="high" if late > 7 else "medium", date=due,
                                   message=f"Brak comiesięcznego potwierdzenia testu ciążowego ({late} dni po terminie)"))
            alerts[-1].key = alert_key(alerts[-1], "overdue")

    labs_due = labs_item(t, today, db).due_date
    if labs_due < today:
        late = (today - labs_due).days
        alerts.append(AlertOut(**base, type="labs_due", level="medium", date=labs_due,
                               message=f"Zaległe badania kontrolne ({late} dni po terminie)"))

    stats = adherence.summary(t, db, today, window=adherence.ALERT_WINDOW_DAYS)
    if (stats["diary_used"] and stats["elapsed_days"] >= adherence.ALERT_MIN_DAYS
            and stats["rate"] < adherence.ALERT_RATE):
        week_start = today - timedelta(days=today.weekday())
        alerts.append(AlertOut(
            **base, type="adherence", level="medium", date=week_start,
            message=f"Przyjęte dawki: {stats['taken_days']} z {stats['elapsed_days']} dni "
                    f"({round(stats['rate'] * 100)}%), pominięte: {stats['missed_days']}",
        ))

    for a in alerts:
        a.key = a.key or alert_key(a)
    return alerts


def doctor_alerts(user: User, db: Session, treatment_id: int | None = None) -> list[AlertOut]:
    today = local_today()
    query = select(Treatment).where(Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)),
                                    Treatment.status == "active")
    if treatment_id is not None:
        query = query.where(Treatment.id == treatment_id)
    alerts = []
    for t in db.scalars(query).all():
        patient = db.get(User, t.patient_id)
        alerts += treatment_alerts(t, f"{patient.first_name} {patient.last_name}", today, db)
    read = set(db.execute(
        select(AlertRead.treatment_id, AlertRead.key).where(AlertRead.doctor_id == user.id)
    ).all())
    for a in alerts:
        a.read = (a.treatment_id, a.key) in read
    return alerts


@router.get("", response_model=list[AlertOut])
def list_alerts(user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    alerts = doctor_alerts(user, db)
    alerts.sort(key=lambda a: (a.read, a.level != "high", -a.date.toordinal()))
    return alerts


@router.post("/read", status_code=204)
def mark_read(data: AlertsRead, user: User = Depends(require_roles(Role.doctor)),
              db: Session = Depends(get_db)):
    for a in doctor_alerts(user, db, data.treatment_id):
        if not a.read:
            db.add(AlertRead(doctor_id=user.id, treatment_id=a.treatment_id, key=a.key))
    db.commit()
