import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select, update
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import (AlertRead, AuditLog, BackupCode, CareLink, DoseChange, DoseIntake, InviteCode, LabResult,
                        Message, MoodCheck, PregnancyCheck, ReminderLog, Role, SkinPhoto, SymptomLog, Treatment, User,
                        Substitution, Visit)
from app.schemas import AccountDelete, UserOut
from app.security import verify_password

router = APIRouter(prefix="/api/auth", tags=["privacy"])


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


@router.post("/accept-privacy", response_model=UserOut)
def accept_privacy(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.privacy_accepted_at is None:
        user.privacy_accepted_at = utcnow()
        db.add(AuditLog(user_id=user.id, action="Zaakceptowano politykę prywatności"))
        db.commit()
        db.refresh(user)
    return user


def rows(db: Session, model, *where, exclude: tuple[str, ...] = ()) -> list[dict]:
    result = []
    for obj in db.scalars(select(model).where(*where)):
        result.append({c.name: getattr(obj, c.name) for c in model.__table__.columns if c.name not in exclude})
    return result


@router.get("/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = {c.name: getattr(user, c.name) for c in User.__table__.columns
               if c.name not in ("password_hash", "token_version", "google_sub", "totp_secret", "totp_last_step")}
    data: dict = {"wygenerowano": utcnow().isoformat() + "Z", "konto": profile}
    treatments = db.scalars(select(Treatment).where(
        or_(Treatment.patient_id == user.id, Treatment.doctor_id == user.id))).all()
    if user.role == Role.patient:
        data["leczenia"] = []
        for t in treatments:
            doctor = db.get(User, t.doctor_id)
            ids = (t.id,)
            data["leczenia"].append({
                **{c.name: getattr(t, c.name) for c in Treatment.__table__.columns},
                "lekarz_prowadzacy": f"{doctor.first_name} {doctor.last_name} ({doctor.email})",
                "historia_dawek": rows(db, DoseChange, DoseChange.treatment_id.in_(ids)),
                "dziennik_leku": rows(db, DoseIntake, DoseIntake.treatment_id.in_(ids)),
                "dziennik_objawow": rows(db, SymptomLog, SymptomLog.treatment_id.in_(ids)),
                "wyniki_badan": rows(db, LabResult, LabResult.treatment_id.in_(ids)),
                "ankiety_nastroju": rows(db, MoodCheck, MoodCheck.treatment_id.in_(ids)),
                "program_zapobiegania_ciazy": rows(db, PregnancyCheck, PregnancyCheck.treatment_id.in_(ids)),
                "wizyty": rows(db, Visit, Visit.treatment_id.in_(ids), exclude=("doctor_note",)),
                "zdjecia_skory": rows(db, SkinPhoto, SkinPhoto.treatment_id.in_(ids), exclude=("filename",)),
                "wiadomosci": rows(db, Message, Message.treatment_id.in_(ids), exclude=("attachment_file",)),
            })
        data["lekarze"] = [f"{d.first_name} {d.last_name} ({d.email})" for d in db.scalars(
            select(User).join(CareLink, CareLink.doctor_id == User.id).where(CareLink.patient_id == user.id))]
    else:
        data["wyslane_wiadomosci"] = rows(db, Message, Message.sender_id == user.id, exclude=("attachment_file",))
        if user.role == Role.doctor:
            data["kody_zaproszen"] = rows(db, InviteCode, InviteCode.doctor_id == user.id)
            data["zastepstwa"] = rows(db, Substitution, or_(Substitution.doctor_id == user.id,
                                                            Substitution.substitute_id == user.id))
    data["historia_logowan_i_operacji"] = rows(db, AuditLog, AuditLog.user_id == user.id)
    db.add(AuditLog(user_id=user.id, action="Pobrano eksport własnych danych"))
    db.commit()
    body = json.dumps(data, ensure_ascii=False, indent=2, default=str)
    filename = f"retinocare-moje-dane-{utcnow():%Y-%m-%d}.json"
    return Response(body, media_type="application/json",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.post("/delete-account")
def delete_account(data: AccountDelete, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.has_password and not verify_password(data.password or "", user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nieprawidłowe hasło")
    if user.role == Role.admin:
        admins = db.scalar(select(User.id).where(User.role == Role.admin, User.is_active.is_(True),
                                                 User.id != user.id).limit(1))
        if admins is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można usunąć ostatniego konta administratora")

    has_records = db.scalar(select(Treatment.id).where(
        or_(Treatment.patient_id == user.id, Treatment.doctor_id == user.id)).limit(1)) is not None
    if has_records:
        user.is_active = False
        user.email_reminders = False
        user.token_version += 1
        db.add(AuditLog(user_id=user.id, action="Dezaktywowano konto na prośbę użytkownika (dokumentacja medyczna "
                                                "zachowana zgodnie z przepisami)"))
        db.commit()
        return {"result": "deactivated",
                "detail": "Konto zostało dezaktywowane. Dokumentacja medyczna jest przechowywana zgodnie z przepisami."}

    db.execute(update(AuditLog).where(AuditLog.user_id == user.id).values(user_id=None))
    db.execute(update(InviteCode).where(InviteCode.used_by == user.id).values(used_by=None))
    for model, column in ((AlertRead, AlertRead.doctor_id), (ReminderLog, ReminderLog.user_id),
                          (InviteCode, InviteCode.doctor_id), (BackupCode, BackupCode.user_id),
                          (Substitution, Substitution.doctor_id), (Substitution, Substitution.substitute_id)):
        for obj in db.scalars(select(model).where(column == user.id)):
            db.delete(obj)
    for link in db.scalars(select(CareLink).where(or_(CareLink.patient_id == user.id, CareLink.doctor_id == user.id))):
        db.delete(link)
    db.add(AuditLog(user_id=None, action=f"Usunięto konto użytkownika #{user.id} na jego prośbę"))
    db.delete(user)
    db.commit()
    return {"result": "deleted", "detail": "Konto i dane zostały usunięte."}
