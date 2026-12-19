from app.models import Treatment
from app.timeutil import today
from tests.conftest import PASSWORD, login, mail_link


def create_code(client, headers, **body):
    res = client.post("/api/invites", json=body, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


def new_treatment(patient_id):
    return {"patient_id": patient_id, "drug_name": "Izotretynoina", "daily_dose_mg": 20,
            "start_date": today().isoformat()}


def test_doctor_sees_only_own_patients(client, doctor_h, patient, other_patient):
    emails = [p["email"] for p in client.get("/api/users/patients", headers=doctor_h).json()]
    assert emails == [patient.email]


def test_no_treatment_for_unlinked_patient(client, doctor_h, other_patient):
    res = client.post("/api/treatments", json=new_treatment(other_patient.id), headers=doctor_h)
    assert res.status_code == 403


def test_redeem_code_links_patient(client, mailbox, doctor, doctor_h, other_patient, other_h):
    invite = create_code(client, doctor_h, note="Pan Inny")
    assert invite["status"] == "active" and len(invite["code"]) == 9
    res = client.post("/api/invites/redeem", json={"code": invite["code"].lower().replace("-", " ")}, headers=other_h)
    assert res.status_code == 200
    assert res.json()["id"] == doctor.id
    assert [d["id"] for d in client.get("/api/my-doctors", headers=other_h).json()] == [doctor.id]
    assert client.post("/api/treatments", json=new_treatment(other_patient.id), headers=doctor_h).status_code == 201
    assert any(m["To"] == doctor.email and "Nowy pacjent" in m["Subject"] for m in mailbox)
    used = client.get("/api/invites", headers=doctor_h).json()[0]
    assert used["status"] == "used" and used["used_by_name"] == "Test Inny"


def test_code_single_use(client, db, doctor_h, other_patient, other_h):
    from tests.conftest import make_user
    from app.models import Role
    code = create_code(client, doctor_h)["code"]
    client.post("/api/invites/redeem", json={"code": code}, headers=other_h)
    make_user(db, "trzeci@test.pl", Role.patient)
    res = client.post("/api/invites/redeem", json={"code": code}, headers=login(client, "trzeci@test.pl"))
    assert res.status_code == 400


def test_revoked_and_expired_codes(client, db, doctor_h, other_h):
    from datetime import timedelta
    from app.models import InviteCode
    revoked = create_code(client, doctor_h)
    assert client.delete(f"/api/invites/{revoked['id']}", headers=doctor_h).status_code == 204
    assert client.post("/api/invites/redeem", json={"code": revoked["code"]}, headers=other_h).status_code == 400
    expired = create_code(client, doctor_h)
    row = db.get(InviteCode, expired["id"])
    row.expires_at = row.created_at - timedelta(days=1)
    db.commit()
    assert client.post("/api/invites/redeem", json={"code": expired["code"]}, headers=other_h).status_code == 400


def test_register_with_code(client, mailbox, doctor, doctor_h):
    code = create_code(client, doctor_h, email="nowa@test.pl")["code"]
    invite_mail = mailbox[-1]
    assert invite_mail["To"] == "nowa@test.pl" and code in invite_mail.get_body(("plain",)).get_content()
    res = client.post("/api/auth/register", json={"accept_privacy": True, "email": "nowa@test.pl", "password": PASSWORD, "first_name": "Nowa",
                                                  "last_name": "Pacjentka", "invite_code": code})
    assert res.status_code == 201
    names = [p["first_name"] for p in client.get("/api/users/patients", headers=doctor_h).json()]
    assert "Nowa" in names


def test_register_with_bad_code_creates_nothing(client, doctor_h):
    res = client.post("/api/auth/register", json={"accept_privacy": True, "email": "zly@test.pl", "password": PASSWORD, "first_name": "A",
                                                  "last_name": "B", "invite_code": "ZZZZ-ZZZZ"})
    assert res.status_code == 400
    res = client.post("/api/auth/register", json={"accept_privacy": True, "email": "zly@test.pl", "password": PASSWORD, "first_name": "A",
                                                  "last_name": "B"})
    assert res.status_code == 201


def test_guessing_codes_is_limited(client, other_h):
    for _ in range(5):
        assert client.post("/api/invites/redeem", json={"code": "AAAA-AAAA"}, headers=other_h).status_code == 400
    assert client.post("/api/invites/redeem", json={"code": "AAAA-AAAA"}, headers=other_h).status_code == 429


def test_only_own_codes_revocable(client, db, doctor_h):
    from tests.conftest import make_user
    from app.models import Role
    invite = create_code(client, doctor_h)
    make_user(db, "drugi.lekarz@test.pl", Role.doctor)
    other = login(client, "drugi.lekarz@test.pl")
    assert client.delete(f"/api/invites/{invite['id']}", headers=other).status_code == 404
    assert client.get("/api/invites", headers=other).json() == []


def test_former_patient_still_listed_but_not_linked(client, db, doctor, doctor_h, other_patient):
    db.add(Treatment(patient_id=other_patient.id, doctor_id=doctor.id, drug_name="X", daily_dose_mg=10,
                     start_date=today(), status="finished"))
    db.commit()
    found = {p["email"]: p["linked"] for p in client.get("/api/users/patients", headers=doctor_h).json()}
    assert found[other_patient.email] is False


def test_roles(client, patient_h, doctor_h):
    assert client.post("/api/invites", json={}, headers=patient_h).status_code == 403
    assert client.post("/api/invites/redeem", json={"code": "AAAA-AAAA"}, headers=doctor_h).status_code == 403
