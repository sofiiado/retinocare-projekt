from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import get_current_user
from app.models import AuditLog, Role, User
from app.config import settings
from app import care, notifications
from app.google_auth import GoogleTokenError, verify_google_token
from app.mailer import link, send_email
from app.ratelimit import email_throttle, invite_limiter, login_limiter
from app.schemas import (EmailRequest, GoogleLogin, LoginResult, PasswordChange, Preferences, ResetWithToken,
                         Token, TokenRequest, UserOut, UserRegister)
from app.security import (create_access_token, create_email_token, hash_password, read_email_token,
                          verify_password)

router = APIRouter(prefix="/api/auth", tags=["auth"])

VERIFY_LINK_HOURS = 48
RESET_LINK_MINUTES = 60
MFA_LOGIN_MINUTES = 5


def send_verification(user: User, background: BackgroundTasks) -> None:
    token = create_email_token(user.id, "verify", VERIFY_LINK_HOURS * 60)
    background.add_task(
        send_email, user.email, "Potwierdź adres e-mail - RetinoCare",
        [f"Dzień dobry {user.first_name},",
         "dziękujemy za założenie konta w RetinoCare. Kliknij przycisk poniżej, aby potwierdzić adres e-mail "
         "i móc się zalogować."],
        ("Potwierdź adres e-mail", link(f"/verify-email?token={token}")),
        f"Link jest ważny {VERIFY_LINK_HOURS} godziny. Jeśli nie zakładano konta z tego adresu, zignoruj tę wiadomość.",
    )


@router.post("/register", response_model=UserOut, status_code=201)
def register(data: UserRegister, request: Request, background: BackgroundTasks, db: Session = Depends(get_db)):
    exists = db.scalar(select(User).where(User.email == data.email))
    if exists:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ten e-mail jest już zajęty")
    is_doctor = data.role == "doctor"
    invite = None
    if data.invite_code and data.invite_code.strip():
        ip = client_ip(request)
        if invite_limiter.retry_after(f"ip:{ip}", ip):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                                "Za dużo błędnych kodów. Spróbuj ponownie za kilkanaście minut.")
        try:
            invite = care.find_usable(db, data.invite_code)
        except HTTPException:
            invite_limiter.failure(f"ip:{ip}", ip)
            raise
    user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        role=Role.doctor if is_doctor else Role.patient,
        approval_status="pending" if is_doctor else "approved",
        license_number=data.license_number,
        privacy_accepted_at=datetime.now(timezone.utc).replace(tzinfo=None),
    )
    db.add(user)
    db.flush()
    if invite:
        doctor = care.redeem(db, invite, user)
        notifications.patient_joined(background, doctor, user)
    who = "lekarza (czeka na zatwierdzenie)" if is_doctor else "pacjenta"
    db.add(AuditLog(user_id=user.id, action=f"Rejestracja {who} {data.email}"
                    + (" z kodem zaproszenia" if invite else "")))
    db.commit()
    db.refresh(user)
    email_throttle.allow(f"verify:{user.email}")
    send_verification(user, background)
    return user


@router.post("/verify-email")
def verify_email(data: TokenRequest, background: BackgroundTasks, db: Session = Depends(get_db)):
    found = read_email_token(data.token, "verify")
    user = db.get(User, found[0]) if found else None
    if user is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Link jest nieprawidłowy lub wygasł. Wyślij nowy ze strony logowania.")
    if not user.email_verified:
        user.email_verified = True
        db.add(AuditLog(user_id=user.id, action="Potwierdzono adres e-mail"))
        db.commit()
        if user.approval_status == "pending":
            admins = db.scalars(select(User).where(User.role == Role.admin, User.is_active.is_(True))).all()
            notifications.doctor_registered(background, list(admins), user)
    if user.approval_status == "pending":
        return {"detail": "Adres e-mail potwierdzony. Konto lekarza czeka teraz na zatwierdzenie przez "
                          "administratora - dostaniesz e-mail, gdy to nastąpi."}
    return {"detail": "Adres e-mail potwierdzony. Możesz się zalogować."}


@router.post("/resend-verification", status_code=202)
def resend_verification(data: EmailRequest, background: BackgroundTasks, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email))
    if user and not user.email_verified and email_throttle.allow(f"verify:{user.email}"):
        send_verification(user, background)
    return {"detail": "Jeśli konto wymaga potwierdzenia, wysłaliśmy nowy link."}


def ensure_approved(user: User) -> None:
    if user.approval_status == "pending":
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Konto lekarza czeka na zatwierdzenie przez administratora. Dostaniesz e-mail, "
                            "gdy będzie aktywne.", headers={"X-Reason": "pending-approval"})
    if user.approval_status == "rejected":
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Wniosek o konto lekarza został odrzucony. Skontaktuj się z administratorem.",
                            headers={"X-Reason": "rejected"})


def client_ip(request: Request) -> str:
    return request.headers.get("x-real-ip") or (request.client.host if request.client else "nieznany")


def finish_login(user: User, db: Session, action: str) -> LoginResult:
    if user.totp_enabled:
        return LoginResult(mfa_required=True,
                           mfa_token=create_email_token(user.id, "mfa", MFA_LOGIN_MINUTES, user.token_version))
    db.add(AuditLog(user_id=user.id, action=action))
    db.commit()
    return LoginResult(access_token=create_access_token(user.id, user.role.value, user.token_version))


@router.post("/login", response_model=LoginResult)
def login(request: Request, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    email = form.username.strip().lower()
    ip = client_ip(request)
    wait = login_limiter.retry_after(email, ip)
    if wait:
        minutes = (wait + 59) // 60
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS,
                            f"Za dużo nieudanych prób logowania. Spróbuj ponownie za {minutes} min.",
                            headers={"Retry-After": str(wait)})
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if not user or not verify_password(form.password, user.password_hash):
        login_limiter.failure(email, ip)
        db.add(AuditLog(user_id=user.id if user else None, action=f"Nieudane logowanie na {email[:100]} z {ip}"))
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Zły e-mail lub hasło")
    login_limiter.success(email)
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Konto zostało zablokowane")
    if settings.require_email_verification and not user.email_verified:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Potwierdź adres e-mail - kliknij link z wiadomości, którą wysłaliśmy po rejestracji.",
                            headers={"X-Reason": "email-unverified"})
    ensure_approved(user)
    return finish_login(user, db, "Logowanie")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user

@router.patch("/preferences", response_model=UserOut)
def update_preferences(data: Preferences, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.email_reminders = data.email_reminders
    db.add(AuditLog(user_id=user.id, action=f"Przypomnienia e-mail: {'włączone' if data.email_reminders else 'wyłączone'}"))
    db.commit()
    db.refresh(user)
    return user


@router.post("/change-password", response_model=Token)
def change_password(data: PasswordChange, background: BackgroundTasks, user: User = Depends(get_current_user),
                    db: Session = Depends(get_db)):
    if user.has_password and not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Obecne hasło jest nieprawidłowe")
    if verify_password(data.new_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nowe hasło musi różnić się od obecnego")
    user.password_hash = hash_password(data.new_password)
    user.token_version += 1
    user.must_change_password = False
    db.add(AuditLog(user_id=user.id, action="Zmieniono własne hasło"))
    db.commit()
    notifications.password_changed(background, user)
    return Token(access_token=create_access_token(user.id, user.role.value, user.token_version))


@router.post("/forgot-password", status_code=202)
def forgot_password(data: EmailRequest, background: BackgroundTasks, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == data.email))
    if user and user.is_active and email_throttle.allow(f"reset:{user.email}"):
        token = create_email_token(user.id, "reset", RESET_LINK_MINUTES, user.token_version)
        background.add_task(
            send_email, user.email, "Ustaw nowe hasło - RetinoCare",
            [f"Dzień dobry {user.first_name},",
             "otrzymaliśmy prośbę o ustawienie nowego hasła do Twojego konta w RetinoCare."],
            ("Ustaw nowe hasło", link(f"/reset-password?token={token}")),
            f"Link jest ważny {RESET_LINK_MINUTES} minut i działa tylko raz. Jeśli to nie Ty prosisz o zmianę "
            "hasła, zignoruj tę wiadomość - obecne hasło pozostaje bez zmian.",
        )
        db.add(AuditLog(user_id=user.id, action="Wysłano link do resetu hasła"))
        db.commit()
    return {"detail": "Jeśli konto z tym adresem istnieje, wysłaliśmy na nie link do ustawienia nowego hasła."}


@router.post("/reset-password")
def reset_password_with_token(data: ResetWithToken, background: BackgroundTasks, db: Session = Depends(get_db)):
    found = read_email_token(data.token, "reset")
    user = db.get(User, found[0]) if found else None
    if user is None or not user.is_active or found[1] != user.token_version:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Link jest nieprawidłowy, wygasł albo został już użyty. Poproś o nowy.")
    user.password_hash = hash_password(data.new_password)
    user.token_version += 1
    user.must_change_password = False
    user.email_verified = True
    login_limiter.success(user.email)
    db.add(AuditLog(user_id=user.id, action="Ustawiono nowe hasło z linku e-mail"))
    db.commit()
    notifications.password_changed(background, user)
    return {"detail": "Hasło zostało zmienione. Możesz się zalogować."}


@router.get("/config")
def auth_config():
    return {"google_client_id": settings.google_client_id or None}


@router.post("/google", response_model=LoginResult)
def google_login(data: GoogleLogin, request: Request, db: Session = Depends(get_db)):
    try:
        claims = verify_google_token(data.credential)
    except GoogleTokenError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc))
    email = claims["email"].strip().lower()
    user = db.scalar(select(User).where(User.google_sub == claims["sub"]))
    if user is None:
        user = db.scalar(select(User).where(User.email == email))
        if user is not None:
            user.google_sub = claims["sub"]
            user.email_verified = True
            db.add(AuditLog(user_id=user.id, action="Połączono konto z Google"))
        else:
            user = User(email=email, password_hash=None, role=Role.patient, email_verified=True,
                        google_sub=claims["sub"],
                        first_name=(claims.get("given_name") or email.split("@")[0])[:100],
                        last_name=(claims.get("family_name") or "")[:100])
            db.add(user)
            db.flush()
            db.add(AuditLog(user_id=user.id, action=f"Rejestracja pacjenta {email} przez Google"))
    if not user.is_active:
        db.commit()
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Konto zostało zablokowane")
    db.commit()
    ensure_approved(user)
    return finish_login(user, db, f"Logowanie przez Google z {client_ip(request)}")
