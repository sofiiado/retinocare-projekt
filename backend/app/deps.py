import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.models import Role, User

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")


def get_current_user(
    token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)
) -> User:
    try:
        payload = jwt.decode(token, settings.secret_key, algorithms=["HS256"])
        user_id = int(payload["sub"])
        version = int(payload.get("ver", 0))
    except (jwt.PyJWTError, KeyError, ValueError, TypeError):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nieprawidłowy token")
    if "purpose" in payload:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nieprawidłowy token")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Konto nieaktywne")
    if version != user.token_version:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesja wygasła po zmianie hasła")
    return user


def get_working_user(user: User = Depends(get_current_user)) -> User:
    if user.approval_status != "approved":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Konto czeka na zatwierdzenie przez administratora")
    if user.mfa_setup_required:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Najpierw włącz logowanie dwuetapowe",
                            headers={"X-Reason": "mfa-setup-required"})
    if user.must_change_password:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Najpierw ustaw własne hasło",
                            headers={"X-Reason": "password-change-required"})
    if user.privacy_accepted_at is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Najpierw zaakceptuj politykę prywatności",
                            headers={"X-Reason": "privacy-consent-required"})
    return user


def require_roles(*roles: Role):
    def checker(user: User = Depends(get_working_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak uprawnień")
        return user

    return checker