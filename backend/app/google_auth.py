import jwt

from app.config import settings

GOOGLE_CERTS = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_ISSUERS = ("accounts.google.com", "https://accounts.google.com")

_jwks = jwt.PyJWKClient(GOOGLE_CERTS, cache_keys=True, lifespan=6 * 3600, timeout=10)


class GoogleTokenError(Exception):
    pass


def verify_google_token(credential: str) -> dict:
    if not settings.google_client_id:
        raise GoogleTokenError("Logowanie przez Google nie jest skonfigurowane")
    try:
        key = _jwks.get_signing_key_from_jwt(credential)
        claims = jwt.decode(credential, key.key, algorithms=["RS256"], audience=settings.google_client_id,
                            options={"require": ["exp", "iss", "sub", "aud"]})
    except (jwt.PyJWTError, jwt.PyJWKClientError) as exc:
        raise GoogleTokenError("Nieprawidłowy token Google") from exc
    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleTokenError("Nieprawidłowy wydawca tokenu")
    if not claims.get("email") or not claims.get("email_verified"):
        raise GoogleTokenError("Konto Google nie ma potwierdzonego adresu e-mail")
    return claims
