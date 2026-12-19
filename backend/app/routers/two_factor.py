from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app import notifications, totp
from app.db import get_db
from app.deps import get_current_user
from app.models import AuditLog, BackupCode, User
from app.ratelimit import mfa_limiter
from app.routers.auth import client_ip, ensure_approved
from app.schemas import BackupCodes, MfaLogin, Token, TotpCode, TotpDisable, TotpSetup, TotpStatus
from app.security import create_access_token, read_email_token, verify_password

router = APIRouter(prefix="/api/auth/2fa", tags=["2fa"])

INVALID_CODE = "Nieprawidłowy kod. Wpisz aktualny kod z aplikacji albo jeden z kodów zapasowych."


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def check_code(db: Session, user: User, raw: str) -> str | None:
    code = raw.replace(" ", "").replace("-", "")
    if len(code) == totp.DIGITS and code.isdigit():
        secret = totp.decrypt(user.totp_secret) if user.totp_secret else None
        step = totp.match(secret, code, user.totp_last_step) if secret else None
        if step is None:
            return None
        user.totp_last_step = step
        return "totp"
    if not user.totp_enabled:
        return None
    found = db.scalar(select(BackupCode).where(BackupCode.user_id == user.id, BackupCode.used_at.is_(None),
                                               BackupCode.code_hash == totp.hash_backup(totp.normalize_backup(code))))
    if found is None:
        return None
    found.used_at = utcnow()
    return "backup"


def require_code(db: Session, user: User, raw: str) -> str:
    method = check_code(db, user, raw)
    if method is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_CODE)
    return method


def require_enabled(user: User) -> None:
    if not user.totp_enabled:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Logowanie dwuetapowe nie jest włączone")


def backup_codes_left(db: Session, user: User) -> int:
    return db.scalar(select(func.count(BackupCode.id)).where(BackupCode.user_id == user.id,
                                                             BackupCode.used_at.is_(None))) or 0


def replace_backup_codes(db: Session, user: User) -> list[str]:
    db.execute(delete(BackupCode).where(BackupCode.user_id == user.id))
    codes = totp.new_backup_codes()
    db.add_all(BackupCode(user_id=user.id, code_hash=totp.hash_backup(code)) for code in codes)
    return [totp.format_backup(code) for code in codes]


def clear_two_factor(db: Session, user: User) -> None:
    user.totp_enabled = False
    user.totp_secret = None
    user.totp_last_step = None
    db.execute(delete(BackupCode).where(BackupCode.user_id == user.id))


@router.get("", response_model=TotpStatus)
def two_factor_status(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return TotpStatus(enabled=user.totp_enabled, required=user.mfa_required,
                      backup_codes_left=backup_codes_left(db, user) if user.totp_enabled else 0)


@router.post("/setup", response_model=TotpSetup)
def setup(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.totp_enabled:
        raise HTTPException(status.HTTP_409_CONFLICT, "Logowanie dwuetapowe jest już włączone")
    secret = totp.new_secret()
    user.totp_secret = totp.encrypt(secret)
    user.totp_last_step = None
    db.commit()
    uri = totp.provisioning_uri(secret, user.email)
    return TotpSetup(secret=secret, otpauth_uri=uri, qr_svg=totp.qr_data_uri(uri))


@router.post("/enable", response_model=BackupCodes)
def enable(data: TotpCode, background: BackgroundTasks, user: User = Depends(get_current_user),
           db: Session = Depends(get_db)):
    if user.totp_enabled:
        raise HTTPException(status.HTTP_409_CONFLICT, "Logowanie dwuetapowe jest już włączone")
    if not user.totp_secret:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Najpierw zeskanuj kod QR")
    code = data.code.replace(" ", "")
    if len(code) != totp.DIGITS or not code.isdigit():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wpisz 6-cyfrowy kod z aplikacji")
    require_code(db, user, code)
    user.totp_enabled = True
    user.token_version += 1
    codes = replace_backup_codes(db, user)
    db.add(AuditLog(user_id=user.id, action="Włączono logowanie dwuetapowe"))
    db.commit()
    notifications.two_factor_changed(background, user, "enabled")
    return BackupCodes(backup_codes=codes,
                       access_token=create_access_token(user.id, user.role.value, user.token_version))


@router.post("/disable", status_code=204)
def disable(data: TotpDisable, background: BackgroundTasks, user: User = Depends(get_current_user),
            db: Session = Depends(get_db)):
    require_enabled(user)
    if user.has_password and not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nieprawidłowe hasło")
    require_code(db, user, data.code)
    clear_two_factor(db, user)
    db.add(AuditLog(user_id=user.id, action="Wyłączono logowanie dwuetapowe"))
    db.commit()
    notifications.two_factor_changed(background, user, "disabled")


@router.post("/backup-codes", response_model=BackupCodes)
def new_backup_codes(data: TotpCode, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    require_enabled(user)
    require_code(db, user, data.code)
    codes = replace_backup_codes(db, user)
    db.add(AuditLog(user_id=user.id, action="Wygenerowano nowe kody zapasowe 2FA"))
    db.commit()
    return BackupCodes(backup_codes=codes)


@router.post("/login", response_model=Token)
def login_with_code(data: MfaLogin, request: Request, background: BackgroundTasks, db: Session = Depends(get_db)):
    found = read_email_token(data.mfa_token, "mfa")
    user = db.get(User, found[0]) if found else None
    if user is None or found[1] != user.token_version or not user.totp_enabled or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Czas na wpisanie kodu minął. Zaloguj się ponownie.")
    ip = client_ip(request)
    key = f"user:{user.id}"
    wait = mfa_limiter.retry_after(key, ip)
    if wait:
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            f"Za dużo błędnych kodów. Spróbuj ponownie za {(wait + 59) // 60} min.",
                            headers={"Retry-After": str(wait)})
    method = check_code(db, user, data.code)
    if method is None:
        mfa_limiter.failure(key, ip)
        db.add(AuditLog(user_id=user.id, action=f"Nieudane logowanie (błędny kod 2FA) z {ip}"))
        db.commit()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, INVALID_CODE)
    mfa_limiter.success(key)
    ensure_approved(user)
    db.add(AuditLog(user_id=user.id, action="Logowanie (2FA" + (", kod zapasowy)" if method == "backup" else ")")))
    db.commit()
    if method == "backup":
        notifications.backup_code_used(background, user, backup_codes_left(db, user))
    return Token(access_token=create_access_token(user.id, user.role.value, user.token_version))
