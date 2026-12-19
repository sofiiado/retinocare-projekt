from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import adherence, substitutions
from app.models import DoseIntake, LabResult, Message, Role, SymptomLog, Treatment, User, Visit
from app.routers.alerts import doctor_alerts, format_range
from app.schedule import schedule_for
from app.timeutil import now_local, today as local_today

SOON_DAYS = 3
VISIT_SOON_DAYS = 7
SYMPTOM_DAYS = 7
TIP_SEVERITY = 3
TIP_LIMIT = 2
TARGET_NEAR = 0.9


def hint(code: str, level: str = "info", link: str | None = None, **params) -> dict:
    return {"code": code, "level": level, "link": link, "params": params}


def current_treatment(user: User, db: Session) -> Treatment | None:
    rows = db.scalars(select(Treatment).where(Treatment.patient_id == user.id)
                      .order_by(Treatment.start_date.desc(), Treatment.id.desc())).all()
    return next((t for t in rows if t.status == "active"), rows[0] if rows else None)


def unread_count(db: Session, treatment_ids: list[int], user: User) -> int:
    if not treatment_ids:
        return 0
    return db.scalar(select(func.count()).select_from(Message).where(
        Message.treatment_id.in_(treatment_ids), Message.sender_id != user.id, Message.read_at.is_(None))) or 0


def latest_labs(t: Treatment, db: Session) -> list[dict]:
    rows = db.scalars(select(LabResult).where(LabResult.treatment_id == t.id)
                      .order_by(LabResult.test_date, LabResult.id)).all()
    latest = {lab.test_name: lab for lab in rows}
    return [{"name": lab.test_name, "value": lab.value, "unit": lab.unit, "date": lab.test_date,
             "range": format_range(lab.ref_min, lab.ref_max), "out_of_range": lab.out_of_range}
            for lab in sorted(latest.values(), key=lambda lab: lab.test_name)]


def recent_symptoms(t: Treatment, db: Session, today: date) -> list[dict]:
    rows = db.scalars(select(SymptomLog).where(SymptomLog.treatment_id == t.id,
                                               SymptomLog.log_date > today - timedelta(days=SYMPTOM_DAYS))).all()
    worst: dict[str, int] = {}
    for log in rows:
        worst[log.symptom] = max(worst.get(log.symptom, 0), log.severity)
    return [{"symptom": s, "severity": v} for s, v in sorted(worst.items(), key=lambda kv: (-kv[1], kv[0]))]


def next_visit(t: Treatment, db: Session) -> Visit | None:
    return db.scalar(select(Visit).where(Visit.treatment_id == t.id, Visit.status == "planned",
                                         Visit.scheduled_at >= now_local())
                     .order_by(Visit.scheduled_at).limit(1))


def patient_facts(user: User, db: Session, today: date) -> dict:
    t = current_treatment(user, db)
    if t is None:
        return {"treatment": None}
    changes = adherence.dose_changes(t, db)
    summary = adherence.summary(t, db, today)
    intake = db.scalar(select(DoseIntake).where(DoseIntake.treatment_id == t.id, DoseIntake.intake_date == today))
    target = round(t.weight_kg * t.target_mg_per_kg) if t.weight_kg else None
    visit = next_visit(t, db)
    doctor = db.get(User, t.doctor_id)
    total = (t.end_date - t.start_date).days + 1 if t.end_date else None
    return {
        "treatment": {
            "id": t.id, "status": t.status, "drug_name": t.drug_name, "start_date": t.start_date,
            "end_date": t.end_date, "day": (today - t.start_date).days + 1, "total_days": total,
            "dose_today_mg": adherence.planned_dose_on(t, changes, today),
            "dose_today_taken": None if intake is None else intake.taken,
            "cumulative_mg": summary["actual_mg"], "target_mg": target,
            "adherence_rate": summary["rate"],
        },
        "doctor_name": f"{doctor.first_name} {doctor.last_name}" if doctor else None,
        "schedule": [i.model_dump() for i in schedule_for(t, today, db)],
        "labs": latest_labs(t, db),
        "symptoms": recent_symptoms(t, db, today),
        "diary_today": db.scalar(select(func.count()).select_from(SymptomLog).where(
            SymptomLog.treatment_id == t.id, SymptomLog.log_date == today)) > 0,
        "next_visit": visit.scheduled_at if visit else None,
        "unread_messages": unread_count(db, [t.id], user),
    }


def patient_hints(facts: dict, today: date) -> list[dict]:
    t = facts["treatment"]
    if t is None:
        return [hint("no_treatment")]
    if t["status"] != "active":
        return [hint("treatment_finished", link="/patient")]
    hints = []
    for item in facts["schedule"]:
        link = {"mood": "/patient/mood", "pregnancy": "/patient/pregnancy", "labs": "/patient/labs"}.get(item["key"])
        if item["key"] == "visit":
            continue
        if item["overdue"]:
            hints.append(hint("task_overdue", "high", link, task=item["key"], date=item["due_date"]))
        elif item["due_date"] <= today + timedelta(days=SOON_DAYS):
            hints.append(hint("task_soon", "medium", link, task=item["key"], date=item["due_date"]))
    if t["dose_today_taken"] is None:
        hints.append(hint("dose_unrecorded", "medium", "/patient", dose=t["dose_today_mg"]))
    if not facts["diary_today"]:
        hints.append(hint("diary_missing", "info", "/patient/symptoms"))
    for lab in facts["labs"]:
        if lab["out_of_range"]:
            hints.append(hint("lab_out_of_range", "high", "/patient/labs", name=lab["name"], value=lab["value"],
                              unit=lab["unit"], range=lab["range"], date=lab["date"]))
    for s in [s for s in facts["symptoms"] if s["severity"] >= TIP_SEVERITY][:TIP_LIMIT]:
        hints.append(hint("symptom_tip", "high" if s["severity"] >= 4 else "info", "/patient/symptoms", **s))
    visit = facts["next_visit"]
    if visit and visit.date() <= today + timedelta(days=VISIT_SOON_DAYS):
        hints.append(hint("visit_soon", "info", "/patient", date=visit.date(), time=f"{visit:%H:%M}"))
    if facts["unread_messages"]:
        hints.append(hint("unread_messages", "medium", "/patient/messages", count=facts["unread_messages"]))
    if t["target_mg"] and t["cumulative_mg"] >= TARGET_NEAR * t["target_mg"]:
        hints.append(hint("target_near", "info", "/patient",
                          percent=min(100, round(100 * t["cumulative_mg"] / t["target_mg"]))))
    if not hints:
        hints.append(hint("all_good"))
    return hints


def doctor_treatments(user: User, db: Session) -> list[Treatment]:
    return db.scalars(select(Treatment).where(
        Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)))).all()


def visits_to_complete(user: User, db: Session) -> list[tuple[Visit, User]]:
    return db.execute(
        select(Visit, User).join(Treatment, Treatment.id == Visit.treatment_id)
        .join(User, User.id == Treatment.patient_id)
        .where(Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)), Treatment.status == "active",
               Visit.status == "planned", Visit.scheduled_at < now_local())
        .order_by(Visit.scheduled_at)
    ).all()


def doctor_facts(user: User, db: Session, today: date) -> dict:
    treatments = doctor_treatments(user, db)
    active = [t for t in treatments if t.status == "active"]
    alerts = doctor_alerts(user, db)
    unread_alerts = [a for a in alerts if not a.read]
    visits_today = db.scalar(select(func.count()).select_from(Visit).join(Treatment).where(
        Treatment.id.in_([t.id for t in active] or [0]), Visit.status == "planned",
        func.date(Visit.scheduled_at) == today)) or 0
    return {
        "patients": len({t.patient_id for t in treatments}),
        "active_treatments": len(active),
        "alerts": len(alerts),
        "urgent_alerts": sum(1 for a in alerts if a.level == "high"),
        "urgent_patients": len({a.treatment_id for a in alerts if a.level == "high"}),
        "unread_alerts": len(unread_alerts),
        "patients_with_alerts": len({a.treatment_id for a in unread_alerts}),
        "visits_to_complete": len(visits_to_complete(user, db)),
        "visits_today": visits_today,
        "unread_messages": unread_count(db, [t.id for t in treatments], user),
    }


def doctor_hints(facts: dict) -> list[dict]:
    hints = []
    if facts["urgent_alerts"]:
        hints.append(hint("urgent_alerts", "high", "/doctor", count=facts["urgent_alerts"],
                          patients=facts["urgent_patients"]))
    if facts["unread_alerts"]:
        hints.append(hint("new_alerts", "medium", "/doctor", count=facts["unread_alerts"],
                          patients=facts["patients_with_alerts"]))
    if facts["visits_to_complete"]:
        hints.append(hint("visits_to_complete", "medium", "/doctor", count=facts["visits_to_complete"]))
    if facts["visits_today"]:
        hints.append(hint("visits_today", "info", "/doctor", count=facts["visits_today"]))
    if facts["unread_messages"]:
        hints.append(hint("unread_messages", "medium", "/doctor/messages", count=facts["unread_messages"]))
    if not hints:
        hints.append(hint("doctor_all_clear"))
    return hints


def pending_doctors(db: Session) -> list[User]:
    return db.scalars(select(User).where(User.role == Role.doctor, User.approval_status == "pending")
                      .order_by(User.id)).all()


def admin_facts(db: Session) -> dict:
    counts = dict(db.execute(select(User.role, func.count()).group_by(User.role)).all())
    return {
        "patients": counts.get(Role.patient, 0),
        "doctors": counts.get(Role.doctor, 0),
        "pending_doctors": len(pending_doctors(db)),
        "active_treatments": db.scalar(select(func.count()).select_from(Treatment)
                                       .where(Treatment.status == "active")) or 0,
    }


def admin_hints(facts: dict) -> list[dict]:
    if facts["pending_doctors"]:
        return [hint("pending_doctors", "medium", "/admin", count=facts["pending_doctors"])]
    return [hint("admin_all_clear")]


def lumi_for(user: User, db: Session) -> dict:
    today = local_today()
    if user.role == Role.patient:
        facts = patient_facts(user, db, today)
        hints = patient_hints(facts, today)
    elif user.role == Role.doctor:
        facts = doctor_facts(user, db, today)
        hints = doctor_hints(facts)
    else:
        facts = admin_facts(db)
        hints = admin_hints(facts)
    return {"role": user.role.value, "today": today, "facts": facts, "hints": hints}


def notification(key: str, kind: str, level: str, link: str, when: date | datetime, **params) -> dict:
    return {"key": key, "kind": kind, "level": level, "link": link, "date": when, "params": params}


def message_notifications(user: User, db: Session, treatments: list[Treatment], base: str) -> list[dict]:
    result = []
    for t in treatments:
        rows = db.scalars(select(Message).where(Message.treatment_id == t.id, Message.sender_id != user.id,
                                                Message.read_at.is_(None))
                          .order_by(Message.created_at.desc())).all()
        if not rows:
            continue
        sender = db.get(User, rows[0].sender_id)
        name = f"{'dr ' if sender.role == Role.doctor else ''}{sender.first_name} {sender.last_name}"
        result.append(notification(f"msg:{t.id}:{rows[0].id}", "message", "medium", f"{base}/messages",
                                   rows[0].created_at, name=name, count=len(rows)))
    return result


def notifications_for(user: User, db: Session) -> list[dict]:
    today = local_today()
    items: list[dict] = []
    if user.role == Role.patient:
        t = current_treatment(user, db)
        if t is not None:
            for item in schedule_for(t, today, db):
                if item.key == "visit":
                    if item.due_date <= today + timedelta(days=1):
                        visit = next_visit(t, db)
                        if visit:
                            items.append(notification(f"visit:{visit.id}", "visit", "info", "/patient",
                                                      visit.scheduled_at, time=f"{visit.scheduled_at:%H:%M}"))
                    continue
                if item.due_date <= today:
                    link = {"mood": "/patient/mood", "pregnancy": "/patient/pregnancy",
                            "labs": "/patient/labs"}.get(item.key, "/patient")
                    items.append(notification(f"task:{item.key}:{item.due_date}", "task",
                                              "high" if item.overdue else "medium", link, item.due_date,
                                              task=item.key, overdue=item.overdue))
            items += message_notifications(user, db, [t], "/patient")
    elif user.role == Role.doctor:
        by_treatment: dict[int, list] = {}
        for a in doctor_alerts(user, db):
            if not a.read:
                by_treatment.setdefault(a.treatment_id, []).append(a)
        for tid, alerts in by_treatment.items():
            newest = max(alerts, key=lambda a: a.date)
            items.append(notification(
                f"alert:{tid}:{'|'.join(sorted(a.key for a in alerts))}", "alert",
                "high" if any(a.level == "high" for a in alerts) else "medium",
                f"/doctor/treatments/{tid}", newest.date, name=alerts[0].patient_name, count=len(alerts),
                message=newest.message))
        for visit, patient in visits_to_complete(user, db):
            items.append(notification(f"visitdone:{visit.id}", "visit_to_complete", "medium",
                                      f"/doctor/treatments/{visit.treatment_id}", visit.scheduled_at,
                                      name=f"{patient.first_name} {patient.last_name}"))
        items += message_notifications(user, db, doctor_treatments(user, db), "/doctor")
    else:
        for doc in pending_doctors(db):
            items.append(notification(f"pending:{doc.id}", "pending_doctor", "medium", "/admin",
                                      doc.created_at or today,
                                      name=f"{doc.first_name} {doc.last_name}"))

    level_order = {"high": 0, "medium": 1, "info": 2}

    def sort_key(n: dict):
        when = n["date"]
        if not isinstance(when, datetime):
            when = datetime.combine(when, datetime.min.time())
        stamp = when.timestamp()
        return (level_order[n["level"]], -stamp)

    return sorted(items, key=sort_key)
