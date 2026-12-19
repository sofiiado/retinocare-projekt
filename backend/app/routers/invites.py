from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import care, notifications
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, CareLink, InviteCode, Role, User
from app.ratelimit import invite_limiter
from app.routers.auth import client_ip
from app.schemas import DoctorOut, InviteCreate, InviteOut, InviteRedeem

router = APIRouter(prefix="/api", tags=["invites"])

MAX_ACTIVE_CODES = 50


def invite_out(invite: InviteCode, db: Session) -> InviteOut:
    patient = db.get(User, invite.used_by) if invite.used_by else None
    return InviteOut(id=invite.id, code=care.format_code(invite.code), note=invite.note, email=invite.email,
                     created_at=invite.created_at, expires_at=invite.expires_at, status=care.invite_status(invite),
                     used_by_name=f"{patient.first_name} {patient.last_name}" if patient else None)


@router.get("/invites", response_model=list[InviteOut])
def list_invites(user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    invites = db.scalars(select(InviteCode).where(InviteCode.doctor_id == user.id)
                         .order_by(InviteCode.id.desc()).limit(50)).all()
    return [invite_out(i, db) for i in invites]


@router.post("/invites", response_model=InviteOut, status_code=201)
def create_invite(data: InviteCreate, background: BackgroundTasks,
                  user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    active = db.scalar(select(func.count(InviteCode.id)).where(
        InviteCode.doctor_id == user.id, InviteCode.used_at.is_(None), InviteCode.revoked.is_(False),
        InviteCode.expires_at > care.utcnow()))
    if active >= MAX_ACTIVE_CODES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Masz za dużo aktywnych kodów - anuluj nieużywane.")
    code = care.new_code()
    while db.scalar(select(InviteCode.id).where(InviteCode.code == code)):
        code = care.new_code()
    invite = InviteCode(code=code, doctor_id=user.id, note=data.note, email=data.email, expires_at=care.expiry())
    db.add(invite)
    db.add(AuditLog(user_id=user.id, action="Utworzono kod zaproszenia"
                    + (f" wysłany na {data.email}" if data.email else "")))
    db.commit()
    db.refresh(invite)
    if data.email:
        notifications.invite(background, data.email, user, care.format_code(code), care.CODE_VALID_DAYS)
    return invite_out(invite, db)


@router.delete("/invites/{invite_id}", status_code=204)
def revoke_invite(invite_id: int, user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    invite = db.get(InviteCode, invite_id)
    if invite is None or invite.doctor_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono kodu")
    if invite.used_at is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Kod został już wykorzystany")
    invite.revoked = True
    db.add(AuditLog(user_id=user.id, action=f"Anulowano kod zaproszenia {invite.id}"))
    db.commit()


def check_invite_limit(key: str, ip: str) -> None:
    if invite_limiter.retry_after(key, ip):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            "Za dużo błędnych kodów. Spróbuj ponownie za kilkanaście minut.")


@router.post("/invites/redeem", response_model=DoctorOut)
def redeem_invite(data: InviteRedeem, request: Request, background: BackgroundTasks,
                  user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    ip = client_ip(request)
    check_invite_limit(f"user:{user.id}", ip)
    try:
        invite = care.find_usable(db, data.code)
    except HTTPException:
        invite_limiter.failure(f"user:{user.id}", ip)
        raise
    if care.is_linked(db, invite.doctor_id, user.id):
        raise HTTPException(status.HTTP_409_CONFLICT, "Jesteś już pod opieką tego lekarza")
    doctor = care.redeem(db, invite, user)
    db.add(AuditLog(user_id=user.id, action=f"Dołączono do lekarza {doctor.id} kodem zaproszenia"))
    db.commit()
    notifications.patient_joined(background, doctor, user)
    return doctor


@router.get("/my-doctors", response_model=list[DoctorOut])
def my_doctors(user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    return db.scalars(select(User).join(CareLink, CareLink.doctor_id == User.id)
                      .where(CareLink.patient_id == user.id).order_by(User.last_name)).all()
