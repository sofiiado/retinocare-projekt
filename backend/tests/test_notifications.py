from app.models import Role
from app.timeutil import today
from tests.conftest import PASSWORD, login, mail_link


def subjects(mailbox):
    return [m["Subject"] for m in mailbox]


def test_password_change_notice(client, mailbox, patient, patient_h):
    client.post("/api/auth/change-password", json={"current_password": PASSWORD, "new_password": "Zmienione123"},
                headers=patient_h)
    assert mailbox[-1]["To"] == patient.email
    assert "Hasło zostało zmienione" in mailbox[-1]["Subject"]


def test_admin_reset_notice_without_password(client, db, mailbox, patient):
    from tests.conftest import make_user
    make_user(db, "admin@test.pl", Role.admin)
    client.post(f"/api/users/{patient.id}/password", json={"new_password": "OdAdmina123"},
                headers=login(client, "admin@test.pl"))
    text = mailbox[-1].get_body(("plain",)).get_content()
    assert "Administrator ustawił nowe hasło" in text
    assert "OdAdmina123" not in text


def test_account_created_with_set_password_link(client, db, mailbox):
    from tests.conftest import make_user
    make_user(db, "admin@test.pl", Role.admin)
    client.post("/api/users", json={"email": "nowy.lekarz@test.pl", "password": "Tymczasowe123", "first_name": "Jan",
                                    "last_name": "Lekarz", "role": "doctor"}, headers=login(client, "admin@test.pl"))
    assert mailbox[-1]["To"] == "nowy.lekarz@test.pl"
    token = mail_link(mailbox[-1], "/reset-password")
    assert client.post("/api/auth/reset-password", json={"token": token, "new_password": "Wlasne12345"}).status_code == 200
    login(client, "nowy.lekarz@test.pl", "Wlasne12345")


def test_treatment_created_notice(client, mailbox, patient, doctor_h):
    client.post("/api/treatments", json={"patient_id": patient.id, "drug_name": "Izotretynoina",
                                         "daily_dose_mg": 20, "start_date": str(today())}, headers=doctor_h)
    assert mailbox[-1]["To"] == patient.email
    assert "plan leczenia" in mailbox[-1]["Subject"]


def test_message_notice_once_until_read(client, mailbox, doctor, treatment, patient_h, doctor_h):
    send = lambda h, body: client.post(f"/api/treatments/{treatment.id}/messages", json={"body": body}, headers=h)
    send(patient_h, "Pierwsza")
    send(patient_h, "Druga")
    to_doctor = [m for m in mailbox if m["To"] == doctor.email]
    assert len(to_doctor) == 1
    assert "Pierwsza" not in to_doctor[0].get_body(("plain",)).get_content()
    client.get(f"/api/treatments/{treatment.id}/messages", headers=doctor_h)
    send(patient_h, "Trzecia")
    assert len([m for m in mailbox if m["To"] == doctor.email]) == 2
