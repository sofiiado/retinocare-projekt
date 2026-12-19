from app.models import Role
from tests.conftest import PASSWORD, login, mail_link, make_user


def register(client, email, password=PASSWORD):
    return client.post("/api/auth/register", json={"accept_privacy": True, 
        "email": email, "password": password, "first_name": "Jan", "last_name": "Kowalski",
    })


def verify(client, mailbox):
    token = mail_link(mailbox[-1], "/verify-email")
    assert client.post("/api/auth/verify-email", json={"token": token}).status_code == 200


def test_register_and_login(client, mailbox):
    res = register(client, "jan@test.pl")
    assert res.status_code == 201
    assert res.json()["role"] == "patient"
    verify(client, mailbox)
    me = client.get("/api/auth/me", headers=login(client, "jan@test.pl"))
    assert me.json()["email"] == "jan@test.pl"


def test_email_is_case_insensitive(client, mailbox):
    assert register(client, "Jan.Nowak@Test.PL").json()["email"] == "jan.nowak@test.pl"
    assert register(client, "jan.nowak@test.pl").status_code == 409
    verify(client, mailbox)
    login(client, "JAN.NOWAK@test.pl")


def test_short_password_rejected(client):
    res = register(client, "a@test.pl", password="krotkie")
    assert res.status_code == 422
    assert isinstance(res.json()["detail"], str)


def test_wrong_password(client, db):
    make_user(db, "x@test.pl", Role.patient)
    res = client.post("/api/auth/login", data={"username": "x@test.pl", "password": "zle-haslo"})
    assert res.status_code == 401


def test_blocked_account(client, db):
    make_user(db, "zablokowany@test.pl", Role.patient, active=False)
    res = client.post("/api/auth/login", data={"username": "zablokowany@test.pl", "password": PASSWORD})
    assert res.status_code == 403
    assert res.json()["detail"] == "Konto zostało zablokowane"


def test_me_requires_token(client):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers={"Authorization": "Bearer zly"}).status_code == 401


def test_patient_cannot_use_admin_endpoints(client, patient_h):
    assert client.get("/api/users", headers=patient_h).status_code == 403
