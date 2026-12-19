import base64

import pytest

from app import totp
from app.config import settings
from app.models import AuditLog, BackupCode, Role, User
from app.routers import auth
from app.security import create_email_token
from tests.conftest import PASSWORD, login, make_user


def code(secret, offset=0):
    return totp.code_at(secret, totp.current_step() + offset)


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def enable_2fa(client, headers):
    setup = client.post("/api/auth/2fa/setup", headers=headers).json()
    res = client.post("/api/auth/2fa/enable", json={"code": code(setup["secret"])}, headers=headers)
    assert res.status_code == 200, res.text
    return setup["secret"], res.json()["backup_codes"], bearer(res.json()["access_token"])


def password_step(client, email):
    res = client.post("/api/auth/login", data={"username": email, "password": PASSWORD})
    assert res.status_code == 200
    return res.json()


def second_step(client, mfa_token, value):
    return client.post("/api/auth/2fa/login", json={"mfa_token": mfa_token, "code": value})


def text(message):
    return message.get_body(("plain",)).get_content()


def test_rfc6238_test_vectors():
    secret = base64.b32encode(b"12345678901234567890").decode()
    assert totp.code_at(secret, 59 // 30) == "287082"
    assert totp.code_at(secret, 1111111109 // 30) == "081804"
    assert totp.code_at(secret, 2000000000 // 30) == "279037"


def test_code_cannot_be_reused():
    secret = totp.new_secret()
    step = totp.match(secret, code(secret), None)
    assert step is not None
    assert totp.match(secret, code(secret), step) is None
    assert totp.match(secret, code(secret, 1), step) is not None
    assert totp.match(secret, code(secret, 3), None) is None


def test_enable_flow(client, db, mailbox, doctor, doctor_h):
    assert client.get("/api/auth/2fa", headers=doctor_h).json() == {
        "enabled": False, "required": False, "backup_codes_left": 0}
    setup = client.post("/api/auth/2fa/setup", headers=doctor_h).json()
    assert setup["qr_svg"].startswith("data:image/svg+xml")
    assert setup["otpauth_uri"].startswith("otpauth://totp/RetinoCare%3Alekarz%40test.pl?secret=")
    db.refresh(doctor)
    assert doctor.totp_secret != setup["secret"]
    assert totp.decrypt(doctor.totp_secret) == setup["secret"]

    assert client.post("/api/auth/2fa/enable", json={"code": "000000"}, headers=doctor_h).status_code == 400
    res = client.post("/api/auth/2fa/enable", json={"code": code(setup["secret"])}, headers=doctor_h)
    assert res.status_code == 200
    codes = res.json()["backup_codes"]
    assert len(codes) == 10 and len(set(codes)) == 10 and all(len(c) == 11 and c[5] == "-" for c in codes)
    assert client.get("/api/auth/me", headers=doctor_h).status_code == 401
    me = client.get("/api/auth/me", headers=bearer(res.json()["access_token"])).json()
    assert me["totp_enabled"] is True
    assert db.query(BackupCode).filter_by(user_id=doctor.id).count() == 10
    assert "Włączono logowanie dwuetapowe" in text(mailbox[-1])


def test_login_requires_code(client, db, doctor, doctor_h):
    secret, _, _ = enable_2fa(client, doctor_h)
    step1 = password_step(client, doctor.email)
    assert step1["mfa_required"] is True and step1["access_token"] is None
    assert second_step(client, step1["mfa_token"], "123456").status_code == 400
    res = second_step(client, step1["mfa_token"], code(secret, 1))
    assert res.status_code == 200
    assert client.get("/api/treatments", headers=bearer(res.json()["access_token"])).status_code == 200
    again = second_step(client, password_step(client, doctor.email)["mfa_token"], code(secret, 1))
    assert again.status_code == 400
    actions = [a.action for a in db.query(AuditLog).filter_by(user_id=doctor.id)]
    assert "Logowanie (2FA)" in actions
    assert any(a.startswith("Nieudane logowanie (błędny kod 2FA)") for a in actions)


def test_mfa_token_is_not_a_session(client, doctor, doctor_h):
    enable_2fa(client, doctor_h)
    mfa_token = password_step(client, doctor.email)["mfa_token"]
    assert client.get("/api/auth/me", headers=bearer(mfa_token)).status_code == 401


def test_expired_or_wrong_purpose_token(client, doctor, doctor_h):
    secret, _, _ = enable_2fa(client, doctor_h)
    version = doctor.token_version + 1
    expired = create_email_token(doctor.id, "mfa", -1, version)
    assert second_step(client, expired, code(secret, 1)).status_code == 401
    reset_link = create_email_token(doctor.id, "reset", 60, version)
    assert second_step(client, reset_link, code(secret, 1)).status_code == 401


def test_backup_code_works_once(client, mailbox, doctor, doctor_h):
    _, codes, h = enable_2fa(client, doctor_h)
    mfa = password_step(client, doctor.email)["mfa_token"]
    assert second_step(client, mfa, codes[0].lower()).status_code == 200
    assert "kodu zapasowego" in text(mailbox[-1])
    mfa = password_step(client, doctor.email)["mfa_token"]
    assert second_step(client, mfa, codes[0]).status_code == 400
    assert client.get("/api/auth/2fa", headers=h).json()["backup_codes_left"] == 9


def test_new_backup_codes_replace_old(client, doctor, doctor_h):
    secret, old, h = enable_2fa(client, doctor_h)
    res = client.post("/api/auth/2fa/backup-codes", json={"code": code(secret, 1)}, headers=h)
    assert res.status_code == 200 and set(res.json()["backup_codes"]).isdisjoint(old)
    mfa = password_step(client, doctor.email)["mfa_token"]
    assert second_step(client, mfa, old[0]).status_code == 400
    assert second_step(client, mfa, res.json()["backup_codes"][0]).status_code == 200


def test_too_many_wrong_codes(client, doctor, doctor_h):
    secret, _, _ = enable_2fa(client, doctor_h)
    mfa = password_step(client, doctor.email)["mfa_token"]
    for _ in range(5):
        assert second_step(client, mfa, "000000").status_code == 400
    res = second_step(client, mfa, code(secret, 1))
    assert res.status_code == 429 and "Retry-After" in res.headers


def test_disable_needs_password_and_code(client, db, doctor, doctor_h):
    secret, _, h = enable_2fa(client, doctor_h)
    wrong_password = client.post("/api/auth/2fa/disable", json={"password": "zle-haslo", "code": code(secret, 1)},
                                 headers=h)
    assert wrong_password.status_code == 400
    wrong_code = client.post("/api/auth/2fa/disable", json={"password": PASSWORD, "code": "000000"}, headers=h)
    assert wrong_code.status_code == 400
    ok = client.post("/api/auth/2fa/disable", json={"password": PASSWORD, "code": code(secret, 1)}, headers=h)
    assert ok.status_code == 204
    db.refresh(doctor)
    assert not doctor.totp_enabled and doctor.totp_secret is None
    assert db.query(BackupCode).filter_by(user_id=doctor.id).count() == 0
    assert password_step(client, doctor.email)["access_token"]


def test_admin_resets_lost_phone(client, db, mailbox, doctor, doctor_h):
    admin = make_user(db, "admin@test.pl", Role.admin)
    admin_h = login(client, admin.email)
    _, _, h = enable_2fa(client, doctor_h)
    assert client.post(f"/api/users/{admin.id}/reset-2fa", headers=admin_h).status_code == 400
    assert client.post(f"/api/users/{doctor.id}/reset-2fa", headers=h).status_code == 403
    assert client.post(f"/api/users/{doctor.id}/reset-2fa", headers=admin_h).status_code == 204
    assert client.get("/api/auth/me", headers=h).status_code == 401
    assert password_step(client, doctor.email)["access_token"]
    assert "Administrator wyłączył logowanie dwuetapowe" in text(mailbox[-1])
    listed = {u["email"]: u for u in client.get("/api/users", headers=admin_h).json()}
    assert listed[doctor.email]["totp_enabled"] is False


def test_google_login_also_asks_for_code(client, monkeypatch, doctor, doctor_h):
    enable_2fa(client, doctor_h)
    monkeypatch.setattr(auth, "verify_google_token",
                        lambda credential: {"sub": "g-9", "email": doctor.email, "email_verified": True})
    res = client.post("/api/auth/google", json={"credential": "token-google-123"})
    assert res.status_code == 200
    assert res.json()["mfa_required"] is True and res.json()["access_token"] is None


@pytest.fixture
def staff_2fa_required(monkeypatch):
    monkeypatch.setattr(settings, "require_2fa_for_staff", True)


def test_required_for_staff(client, staff_2fa_required, treatment, doctor_h, patient_h):
    res = client.get("/api/treatments", headers=doctor_h)
    assert res.status_code == 403 and res.headers["X-Reason"] == "mfa-setup-required"
    assert client.get("/api/auth/me", headers=doctor_h).json()["mfa_setup_required"] is True
    assert client.get("/api/auth/2fa", headers=doctor_h).json()["required"] is True
    _, _, h = enable_2fa(client, doctor_h)
    assert client.get("/api/treatments", headers=h).status_code == 200
    assert client.get("/api/treatments", headers=patient_h).status_code == 200


def test_export_and_delete_without_secrets(client, db, other_patient, other_h):
    _, _, h = enable_2fa(client, other_h)
    exported = client.get("/api/auth/export", headers=h).json()["konto"]
    assert exported["totp_enabled"] is True
    assert "totp_secret" not in exported and "totp_last_step" not in exported
    res = client.post("/api/auth/delete-account", json={"password": PASSWORD}, headers=h)
    assert res.json()["result"] == "deleted"
    assert db.query(BackupCode).count() == 0
    assert db.query(User).filter_by(email=other_patient.email).first() is None
