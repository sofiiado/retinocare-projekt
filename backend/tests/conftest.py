import os
import tempfile

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["SECRET_KEY"] = "klucz-testowy-o-dlugosci-co-najmniej-32-bajtow"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp(prefix="retinocare-test-")

from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.db import Base, get_db
from app.main import app
from app import mailer
from app.ratelimit import email_throttle, invite_limiter, login_limiter, mfa_limiter
from app.models import CareLink, Role, Treatment, User
from app.security import hash_password
from app.timeutil import today

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db

PASSWORD = "Haslo12345"


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.create_all(engine)
    login_limiter.reset()
    invite_limiter.reset()
    mfa_limiter.reset()
    email_throttle.reset()
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def mailbox(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "deliver", sent.append)
    return sent


def mail_link(message, path):
    text = message.get_body(("plain",)).get_content()
    start = text.index(f"{path}?token=") + len(f"{path}?token=")
    return text[start:].split()[0]


@pytest.fixture
def db():
    session = TestingSession()
    yield session
    session.close()


@pytest.fixture
def client():
    return TestClient(app)


def make_user(db, email, role, active=True):
    user = User(email=email, password_hash=hash_password(PASSWORD), first_name="Test",
                last_name=email.split("@")[0].capitalize(), role=role, is_active=active, email_verified=True,
                privacy_accepted_at=datetime.now())
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def login(client, email, password=PASSWORD):
    res = client.post("/api/auth/login", data={"username": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def doctor(db):
    return make_user(db, "lekarz@test.pl", Role.doctor)


@pytest.fixture
def patient(db, doctor):
    user = make_user(db, "pacjent@test.pl", Role.patient)
    db.add(CareLink(doctor_id=doctor.id, patient_id=user.id, source="admin"))
    db.commit()
    return user


@pytest.fixture
def other_patient(db):
    return make_user(db, "inny@test.pl", Role.patient)


@pytest.fixture
def treatment(db, doctor, patient):
    t = Treatment(patient_id=patient.id, doctor_id=doctor.id, drug_name="Izotretynoina",
                  daily_dose_mg=40, start_date=today() - timedelta(days=30))
    db.add(t)
    db.commit()
    db.refresh(t)
    return t


@pytest.fixture
def doctor_h(client, doctor):
    return login(client, doctor.email)


@pytest.fixture
def patient_h(client, patient):
    return login(client, patient.email)


@pytest.fixture
def other_h(client, other_patient):
    return login(client, other_patient.email)
