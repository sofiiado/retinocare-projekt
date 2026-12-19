import secrets
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import CareLink, InviteCode, User

CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 8
CODE_VALID_DAYS = 7
INVALID_CODE = "Nieprawidłowy lub nieaktualny kod. Poproś lekarza o nowy."


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def new_code() -> str:
    return "".join(secrets.choice(CODE_ALPHABET) for _ in range(CODE_LENGTH))


def normalize_code(raw: str) -> str:
    code = "".join(ch for ch in raw.upper() if ch.isalnum())
    return code.removeprefix("RC") if len(code) == CODE_LENGTH + 2 else code


def format_code(code: str) -> str:
    return f"{code[:4]}-{code[4:]}"


def invite_status(invite: InviteCode) -> str:
    if invite.used_at is not None:
        return "used"
    if invite.revoked:
        return "revoked"
    if invite.expires_at <= utcnow():
        return "expired"
    return "active"


def is_linked(db: Session, doctor_id: int, patient_id: int) -> bool:
    return db.scalar(select(CareLink.id).where(CareLink.doctor_id == doctor_id,
                                               CareLink.patient_id == patient_id)) is not None


def link(db: Session, doctor_id: int, patient_id: int, source: str) -> bool:
    if is_linked(db, doctor_id, patient_id):
        return False
    db.add(CareLink(doctor_id=doctor_id, patient_id=patient_id, source=source))
    return True


def find_usable(db: Session, raw_code: str) -> InviteCode:
    invite = db.scalar(select(InviteCode).where(InviteCode.code == normalize_code(raw_code)))
    if invite is None or invite_status(invite) != "active":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_CODE)
    return invite


def redeem(db: Session, invite: InviteCode, patient: User) -> User:
    invite.used_by = patient.id
    invite.used_at = utcnow()
    link(db, invite.doctor_id, patient.id, "invite")
    return db.get(User, invite.doctor_id)


def expiry() -> datetime:
    return utcnow() + timedelta(days=CODE_VALID_DAYS)
