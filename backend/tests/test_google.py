import pytest

from app.google_auth import GoogleTokenError
from app.models import Role, User
from app.routers import auth
from tests.conftest import PASSWORD, login


@pytest.fixture
def google(monkeypatch):
    def fake_verify(credential):
        if not credential.startswith("ok:"):
            raise GoogleTokenError("Nieprawidłowy token Google")
        _, sub, email = credential.split(":")
        return {"sub": sub, "email": email, "email_verified": True, "given_name": "Ewa", "family_name": "Google"}
    monkeypatch.setattr(auth, "verify_google_token", fake_verify)


def google_login(client, sub="g-1", email="ewa@gmail.com"):
    return client.post("/api/auth/google", json={"credential": f"ok:{sub}:{email}"})


def headers(res):
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_new_google_user_becomes_patient(client, google):
    res = google_login(client)
    assert res.status_code == 200
    me = client.get("/api/auth/me", headers=headers(res)).json()
    assert me["role"] == "patient"
    assert me["first_name"] == "Ewa"
    assert me["google_linked"] is True
    assert me["has_password"] is False
    assert client.get("/api/auth/me", headers=headers(google_login(client))).json()["id"] == me["id"]


def test_google_links_existing_account(client, db, google, doctor):
    res = google_login(client, sub="g-doc", email=doctor.email.upper())
    me = client.get("/api/auth/me", headers=headers(res)).json()
    assert me["id"] == doctor.id
    assert me["role"] == "doctor"
    login(client, doctor.email)


def test_google_user_can_set_password(client, google):
    h = headers(google_login(client))
    assert client.post("/api/auth/login", data={"username": "ewa@gmail.com", "password": "cokolwiek"}).status_code == 401
    res = client.post("/api/auth/change-password", json={"new_password": "Wlasne12345"}, headers=h)
    assert res.status_code == 200
    login(client, "ewa@gmail.com", "Wlasne12345")


def test_password_user_needs_current_password(client, patient_h):
    res = client.post("/api/auth/change-password", json={"new_password": "Wlasne12345"}, headers=patient_h)
    assert res.status_code == 400


def test_bad_google_token(client, google):
    assert client.post("/api/auth/google", json={"credential": "falszywy-token"}).status_code == 401


def test_blocked_account_via_google(client, db, google, patient):
    patient.is_active = False
    db.commit()
    assert google_login(client, sub="g-x", email=patient.email).status_code == 403


def test_not_configured(client):
    assert client.post("/api/auth/google", json={"credential": "x" * 50}).status_code == 401
    assert client.get("/api/auth/config").json() == {"google_client_id": None}


def test_signature_audience_and_issuer(monkeypatch):
    import time
    import jwt
    from cryptography.hazmat.primitives.asymmetric import rsa
    from app import google_auth
    from app.config import settings

    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    monkeypatch.setattr(settings, "google_client_id", "moj-klient.apps.googleusercontent.com")
    monkeypatch.setattr(google_auth._jwks, "get_signing_key_from_jwt",
                        lambda token: type("Key", (), {"key": private.public_key()})())

    def token(**changes):
        claims = {"iss": "https://accounts.google.com", "aud": "moj-klient.apps.googleusercontent.com",
                  "sub": "123", "email": "ewa@gmail.com", "email_verified": True, "exp": int(time.time()) + 300}
        claims.update(changes)
        return jwt.encode(claims, private, algorithm="RS256")

    assert google_auth.verify_google_token(token())["sub"] == "123"
    for bad in (token(aud="cudzy-klient"), token(iss="https://evil.example"), token(email_verified=False),
                token(exp=int(time.time()) - 10)):
        with pytest.raises(GoogleTokenError):
            google_auth.verify_google_token(bad)
    other_key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    forged = jwt.encode({"iss": "accounts.google.com", "aud": "moj-klient.apps.googleusercontent.com", "sub": "1",
                         "email": "x@gmail.com", "email_verified": True, "exp": int(time.time()) + 300},
                        other_key, algorithm="RS256")
    with pytest.raises(GoogleTokenError):
        google_auth.verify_google_token(forged)
