import logging
import sys
import time
from collections import defaultdict
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app import adherence, mailer, substitutions
from app.config import settings
from app.db import SessionLocal
from app.mailer import build_message, link
from app.models import AuditLog, DoseIntake, ReminderLog, Role, Treatment, User
from app.notifications import display_name
from app.schedule import schedule_for
from app.timeutil import today as local_today

log = logging.getLogger("retinocare.reminders")

REPEAT_DAYS = 3
DOSE_DIARY_RECENT_DAYS = 7

ALERT_LABEL = {
    "lab": "wynik badania poza normą", "symptom": "silne objawy", "inactivity": "brak wpisów w dzienniku",
    "mood": "ankieta nastroju", "pregnancy": "program zapobiegania ciąży", "labs_due": "zaległe badania",
    "adherence": "przyjmowanie leku",
}


def recipients(db: Session, role: Role) -> list[User]:
    return db.scalars(select(User).where(
        User.role == role, User.is_active.is_(True), User.email_verified.is_(True),
        User.approval_status == "approved", User.email_reminders.is_(True))).all()


def recently_sent(db: Session, user: User, key: str, due: date | None, today: date) -> bool:
    query = select(ReminderLog.sent_on).where(ReminderLog.user_id == user.id, ReminderLog.item_key == key)
    if key == "dose" or key.startswith("visit"):
        query = query.where(ReminderLog.due_date == due)
    last = db.scalar(query.order_by(ReminderLog.sent_on.desc()).limit(1))
    repeat = 1 if key in ("dose", "doctor_digest") or key.startswith("visit") else REPEAT_DAYS
    return last is not None and (today - last).days < repeat


def due_text(due: date, today: date) -> str:
    late = (today - due).days
    return "termin: dzisiaj" if late == 0 else f"zaległe od {late} {'dnia' if late == 1 else 'dni'}"


def patient_items(db: Session, patient: User, today: date) -> list[tuple[str, date, str]]:
    treatment = db.scalar(select(Treatment).where(Treatment.patient_id == patient.id, Treatment.status == "active"))
    if treatment is None:
        return []
    items = []
    for i in schedule_for(treatment, today, db):
        if i.key == "visit":
            days = (i.due_date - today).days
            if days in (0, 1):
                when = "dzisiaj" if days == 0 else "jutro"
                items.append((f"visit-{days}", i.due_date, f"{i.title} - {when}, {i.details.lower()}"))
        elif i.due_date <= today:
            items.append((i.key, i.due_date, f"{i.title} - {due_text(i.due_date, today)}"))
    yesterday = today - timedelta(days=1)
    if treatment.start_date <= yesterday <= adherence.last_dose_day(treatment, today):
        recent = db.scalar(select(DoseIntake.id).where(
            DoseIntake.treatment_id == treatment.id,
            DoseIntake.intake_date >= today - timedelta(days=DOSE_DIARY_RECENT_DAYS)).limit(1))
        marked = db.scalar(select(DoseIntake.id).where(DoseIntake.treatment_id == treatment.id,
                                                       DoseIntake.intake_date == yesterday))
        if recent and not marked:
            items.append(("dose", yesterday, "Dziennik leku - nie zaznaczono wczorajszej dawki"))
    return [it for it in items if not recently_sent(db, patient, it[0], it[1], today)]


def doctor_summary(db: Session, doctor: User) -> list[str]:
    from app.routers.alerts import doctor_alerts
    unread = [a for a in doctor_alerts(doctor, db) if not a.read]
    by_patient: dict[str, set[str]] = defaultdict(set)
    for a in unread:
        by_patient[a.patient_name].add(ALERT_LABEL.get(a.type, a.type))
    return [f"{name}: {', '.join(sorted(kinds))}" for name, kinds in sorted(by_patient.items())]


def send(db: Session, user: User, subject: str, paragraphs: list[str], path: str,
         logs: list[tuple[str, date | None]], today: date, dry_run: bool) -> bool:
    if dry_run:
        print(f"[próba] {user.email}: {subject}\n  " + "\n  ".join(paragraphs[1:]))
        return True
    msg = build_message(user.email, subject, paragraphs, ("Przejdź do aplikacji", link(path)),
                        "Przypomnienia e-mail możesz wyłączyć w zakładce „Moje konto”.")
    try:
        mailer.deliver(msg)
    except Exception:
        log.exception("Nie udało się wysłać przypomnienia do %s", user.email)
        return False
    for key, due in logs:
        db.add(ReminderLog(user_id=user.id, item_key=key, due_date=due, sent_on=today))
    db.commit()
    return True


def run(db: Session, today: date | None = None, dry_run: bool = False) -> dict:
    today = today or local_today()
    sent = {"patients": 0, "doctors": 0}
    for patient in recipients(db, Role.patient):
        items = patient_items(db, patient, today)
        if items:
            lines = [f"• {text}" for _, _, text in items]
            if send(db, patient, "Przypomnienie z RetinoCare",
                    [f"Dzień dobry {patient.first_name},", "przypominamy o zadaniach w Twoim leczeniu:", *lines],
                    "/patient", [(k, d) for k, d, _ in items], today, dry_run):
                sent["patients"] += 1
    for doctor in recipients(db, Role.doctor):
        if substitutions.current_substitution(db, doctor.id, today):
            continue
        if recently_sent(db, doctor, "doctor_digest", None, today):
            continue
        lines = doctor_summary(db, doctor)
        if lines:
            if send(db, doctor, f"Poranne podsumowanie: {len(lines)} pacjentów wymaga uwagi - RetinoCare",
                    [f"Dzień dobry {display_name(doctor)},",
                     "pacjenci z nowymi (nieodczytanymi) alertami:", *[f"• {line}" for line in lines],
                     "Szczegóły zobaczysz po zalogowaniu."],
                    "/doctor", [("doctor_digest", None)], today, dry_run):
                sent["doctors"] += 1
    if not dry_run and (sent["patients"] or sent["doctors"]):
        db.add(AuditLog(user_id=None, action=f"Przypomnienia e-mail: {sent['patients']} pacjentów, "
                                             f"{sent['doctors']} lekarzy"))
        db.commit()
    return sent


def loop() -> None:
    zone = ZoneInfo(settings.timezone)
    started = datetime.now(zone)
    last_run: date | None = started.date() if started.hour >= settings.reminder_hour else None
    print(f"Przypomnienia e-mail: codziennie o {settings.reminder_hour}:00 ({settings.timezone})", flush=True)
    while True:
        now = datetime.now(zone)
        if now.hour >= settings.reminder_hour and last_run != now.date():
            try:
                with SessionLocal() as db:
                    result = run(db, now.date())
                print(f"{now:%Y-%m-%d %H:%M} wysłano: {result}", flush=True)
                last_run = now.date()
            except Exception:
                log.exception("Błąd przypomnień")
        time.sleep(60)


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    if "--loop" in sys.argv:
        loop()
        return
    with SessionLocal() as db:
        result = run(db, dry_run="--dry-run" in sys.argv)
    print(f"Gotowe: {result}")


if __name__ == "__main__":
    main()
