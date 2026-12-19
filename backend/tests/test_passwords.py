from app.models import Role
from tests.conftest import PASSWORD, login, make_user


def test_change_password(client, patient, patient_h):
    res = client.post("/api/auth/change-password", headers=patient_h,
                      json={"current_password": PASSWORD, "new_password": "NoweHaslo123"})
    assert res.status_code == 200
    new_h = {"Authorization": f"Bearer {res.json()['access_token']}"}
    assert client.get("/api/auth/me", headers=patient_h).status_code == 401
    assert client.get("/api/auth/me", headers=new_h).status_code == 200
    login(client, patient.email, "NoweHaslo123")


def test_change_password_wrong_current(client, patient_h):
    res = client.post("/api/auth/change-password", headers=patient_h,
                      json={"current_password": "zle-haslo", "new_password": "NoweHaslo123"})
    assert res.status_code == 400


def test_admin_resets_password(client, db, patient, patient_h):
    make_user(db, "admin@test.pl", Role.admin)
    admin_h = login(client, "admin@test.pl")
    res = client.post(f"/api/users/{patient.id}/password", headers=admin_h, json={"new_password": "Reset12345"})
    assert res.status_code == 204
    assert client.get("/api/auth/me", headers=patient_h).status_code == 401
    login(client, patient.email, "Reset12345")


def test_only_admin_can_reset(client, patient, doctor_h):
    res = client.post(f"/api/users/{patient.id}/password", headers=doctor_h, json={"new_password": "Reset12345"})
    assert res.status_code == 403
