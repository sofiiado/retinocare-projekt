from app.security import create_email_token
from tests.conftest import PASSWORD, login, mail_link


def register(client, email="nowy@test.pl"):
    return client.post("/api/auth/register", json={"accept_privacy": True, 
        "email": email, "password": PASSWORD, "first_name": "Ola", "last_name": "Nowa",
    })


def try_login(client, email="nowy@test.pl"):
    return client.post("/api/auth/login", data={"username": email, "password": PASSWORD})


def test_registration_sends_verification_email(client, mailbox):
    register(client)
    assert len(mailbox) == 1
    assert mailbox[0]["To"] == "nowy@test.pl"
    assert "Potwierdź" in mailbox[0]["Subject"]
    assert mailbox[0].get_body(("html",)) is not None


def test_login_blocked_until_verified(client, mailbox):
    register(client)
    res = try_login(client)
    assert res.status_code == 403
    assert res.headers["X-Reason"] == "email-unverified"
    token = mail_link(mailbox[0], "/verify-email")
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 200
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 200
    login(client, "nowy@test.pl")


def test_bad_or_foreign_token_rejected(client, mailbox):
    register(client)
    assert client.post("/api/auth/verify-email", json={"token": "x" * 40}).status_code == 400
    other = create_email_token(1, "reset", 60)
    assert client.post("/api/auth/verify-email", json={"token": other}).status_code == 400


def test_resend_verification(client, mailbox):
    register(client)
    assert client.post("/api/auth/resend-verification", json={"email": "Nowy@test.pl"}).status_code == 202
    client.post("/api/auth/resend-verification", json={"email": "nowy@test.pl"})
    assert len(mailbox) == 1
    assert client.post("/api/auth/resend-verification", json={"email": "brak@test.pl"}).status_code == 202
    assert len(mailbox) == 1


def test_resend_skips_verified(client, mailbox, patient):
    client.post("/api/auth/resend-verification", json={"email": patient.email})
    assert mailbox == []
