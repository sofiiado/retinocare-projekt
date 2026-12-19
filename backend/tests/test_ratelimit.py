from app.models import Role
from tests.conftest import PASSWORD, make_user


def attempt(client, email, password):
    return client.post("/api/auth/login", data={"username": email, "password": password})


def test_account_locked_after_failures(client, db):
    make_user(db, "ofiara@test.pl", Role.patient)
    for _ in range(5):
        assert attempt(client, "ofiara@test.pl", "zle-haslo").status_code == 401
    res = attempt(client, "ofiara@test.pl", PASSWORD)
    assert res.status_code == 429
    assert "Retry-After" in res.headers
    make_user(db, "inny@test.pl", Role.patient)
    assert attempt(client, "inny@test.pl", PASSWORD).status_code == 200


def test_success_clears_failures(client, db):
    make_user(db, "jan@test.pl", Role.patient)
    for _ in range(4):
        attempt(client, "jan@test.pl", "zle-haslo")
    assert attempt(client, "jan@test.pl", PASSWORD).status_code == 200
    for _ in range(4):
        attempt(client, "jan@test.pl", "zle-haslo")
    assert attempt(client, "jan@test.pl", PASSWORD).status_code == 200


def test_failed_login_is_audited(client, db):
    from app.models import AuditLog
    attempt(client, "nieistnieje@test.pl", "x")
    assert db.query(AuditLog).filter(AuditLog.action.like("Nieudane logowanie%")).count() == 1
