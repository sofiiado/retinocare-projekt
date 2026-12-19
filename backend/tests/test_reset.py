from app.models import User
from app.security import create_email_token
from tests.conftest import PASSWORD, login, mail_link

NEW = "NoweHaslo123"


def forgot(client, email):
    return client.post("/api/auth/forgot-password", json={"email": email})


def reset(client, token, password=NEW):
    return client.post("/api/auth/reset-password", json={"token": token, "new_password": password})


def test_reset_flow(client, mailbox, patient):
    old_session = login(client, patient.email)
    assert forgot(client, patient.email.upper()).status_code == 202
    assert "nowe hasło" in mailbox[0]["Subject"]
    token = mail_link(mailbox[0], "/reset-password")
    assert reset(client, token).status_code == 200
    login(client, patient.email, NEW)
    assert client.get("/api/auth/me", headers=old_session).status_code == 401
    assert reset(client, token, "JeszczeInne123").status_code == 400


def test_unknown_email_same_answer(client, mailbox):
    res = forgot(client, "nikt@test.pl")
    assert res.status_code == 202
    assert "Jeśli konto" in res.json()["detail"]
    assert mailbox == []


def test_blocked_account_gets_no_link(client, db, mailbox, patient):
    patient.is_active = False
    db.commit()
    forgot(client, patient.email)
    assert mailbox == []


def test_link_invalid_after_password_change(client, mailbox, patient):
    forgot(client, patient.email)
    token = mail_link(mailbox[0], "/reset-password")
    headers = login(client, patient.email)
    client.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "Zmienione123"},
                headers=headers)
    assert reset(client, token).status_code == 400


def test_verify_token_cannot_reset(client, patient):
    assert reset(client, create_email_token(patient.id, "verify", 60)).status_code == 400


def test_link_tokens_are_not_session_tokens(client, patient):
    for purpose in ("verify", "reset"):
        token = create_email_token(patient.id, purpose, 60, patient.token_version)
        assert client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"}).status_code == 401


def test_reset_confirms_email(client, db, mailbox, patient):
    patient.email_verified = False
    db.commit()
    forgot(client, patient.email)
    reset(client, mail_link(mailbox[0], "/reset-password"))
    db.expire_all()
    assert db.get(User, patient.id).email_verified is True


def test_short_new_password(client, mailbox, patient):
    forgot(client, patient.email)
    assert reset(client, mail_link(mailbox[0], "/reset-password"), "krotkie").status_code == 422
