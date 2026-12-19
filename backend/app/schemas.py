from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from app.catalog import OTHER_SYMPTOM, SYMPTOMS
from app.pwz import is_valid_pwz
from app.models import Role
from app.timeutil import today


def not_in_future(value: date) -> date:
    if value > today():
        raise ValueError("Data nie może być z przyszłości")
    return value


class UserBase(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class UserRegister(UserBase):
    role: Literal["patient", "doctor"] = "patient"
    license_number: str | None = Field(default=None, max_length=20)
    invite_code: str | None = Field(default=None, max_length=20)
    accept_privacy: bool = Field(default=False, validate_default=True)

    @field_validator("accept_privacy")
    @classmethod
    def privacy_required(cls, value: bool) -> bool:
        if not value:
            raise ValueError("Zaakceptuj politykę prywatności, aby założyć konto")
        return value

    @model_validator(mode="after")
    def doctor_fields(self):
        if self.role == "doctor":
            number = (self.license_number or "").strip()
            if not (number.isdigit() and len(number) == 7):
                raise ValueError("Podaj numer prawa wykonywania zawodu (7 cyfr)")
            if not is_valid_pwz(number):
                raise ValueError("Nieprawidłowy numer prawa wykonywania zawodu - sprawdź, czy nie ma literówki")
            self.license_number = number
            self.invite_code = None
        else:
            self.license_number = None
        return self


class EmailRequest(BaseModel):
    email: EmailStr

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.strip().lower()


class TokenRequest(BaseModel):
    token: str = Field(min_length=10, max_length=2000)


class GoogleLogin(BaseModel):
    credential: str = Field(min_length=10, max_length=5000)


class ResetWithToken(TokenRequest):
    new_password: str = Field(min_length=8, max_length=128)


class UserCreateByAdmin(UserBase):
    role: Role
    doctor_id: int | None = None


class CareLinkCreate(BaseModel):
    doctor_id: int
    patient_id: int


class CareLinkOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    doctor_id: int
    patient_id: int
    source: str
    created_at: datetime


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: EmailStr
    first_name: str
    last_name: str
    role: Role
    is_active: bool
    has_password: bool = True
    google_linked: bool = False
    must_change_password: bool = False
    approval_status: Literal["pending", "approved", "rejected"] = "approved"
    email_reminders: bool = True
    privacy_accepted_at: datetime | None = None
    license_number: str | None = None
    totp_enabled: bool = False
    mfa_setup_required: bool = False
    email_verified: bool = True
    created_at: datetime | None = None


class PatientOut(UserOut):
    linked: bool = True
    substitute_for: str | None = None


class DoctorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    first_name: str
    last_name: str
    email: EmailStr


class InviteCreate(BaseModel):
    note: str | None = Field(default=None, max_length=100)
    email: EmailStr | None = None

    @field_validator("note")
    @classmethod
    def empty_note(cls, value: str | None) -> str | None:
        return (value or "").strip() or None

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str | None) -> str | None:
        return value.strip().lower() if value else None


class InviteOut(BaseModel):
    id: int
    code: str
    note: str | None
    email: str | None
    created_at: datetime
    expires_at: datetime
    status: Literal["active", "used", "expired", "revoked"]
    used_by_name: str | None


class InviteRedeem(BaseModel):
    code: str = Field(min_length=4, max_length=20)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class LoginResult(BaseModel):
    access_token: str | None = None
    token_type: str = "bearer"
    mfa_required: bool = False
    mfa_token: str | None = None


class MfaLogin(BaseModel):
    mfa_token: str = Field(min_length=10, max_length=2000)
    code: str = Field(min_length=6, max_length=20)


class TotpCode(BaseModel):
    code: str = Field(min_length=6, max_length=20)


class TotpDisable(TotpCode):
    password: str = ""


class TotpSetup(BaseModel):
    secret: str
    otpauth_uri: str
    qr_svg: str


class TotpStatus(BaseModel):
    enabled: bool
    required: bool
    backup_codes_left: int


class BackupCodes(BaseModel):
    backup_codes: list[str]
    access_token: str | None = None


class TreatmentCreate(BaseModel):
    patient_id: int
    drug_name: str = Field(min_length=1, max_length=100)
    daily_dose_mg: float = Field(gt=0, le=200)
    start_date: date
    end_date: date | None = None
    notes: str | None = None
    weight_kg: float | None = Field(default=None, gt=0, le=400)
    target_mg_per_kg: float = Field(default=120, ge=50, le=300)
    pregnancy_prevention: bool = False
    lab_interval_days: int = Field(default=28, ge=7, le=120)


class TreatmentOut(TreatmentCreate):
    model_config = ConfigDict(from_attributes=True)
    id: int
    doctor_id: int
    status: str


class TreatmentUpdate(BaseModel):
    daily_dose_mg: float | None = Field(default=None, gt=0, le=200)
    dose_from: date | None = None
    end_date: date | None = None
    status: Literal["active", "finished"] | None = None
    notes: str | None = None
    weight_kg: float | None = Field(default=None, gt=0, le=400)
    target_mg_per_kg: float | None = Field(default=None, ge=50, le=300)
    pregnancy_prevention: bool | None = None
    lab_interval_days: int | None = Field(default=None, ge=7, le=120)


class DoseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    start_date: date
    daily_dose_mg: float


class SymptomCreate(BaseModel):
    log_date: date
    symptom: str
    severity: int = Field(ge=1, le=5)
    note: str | None = Field(default=None, max_length=1000)

    _check_date = field_validator("log_date")(not_in_future)

    @model_validator(mode="after")
    def check_symptom(self):
        if self.symptom not in SYMPTOMS and self.symptom != OTHER_SYMPTOM:
            raise ValueError("Wybierz objaw z listy")
        if self.symptom == OTHER_SYMPTOM and not (self.note or "").strip():
            raise ValueError("Opisz objaw w notatce")
        return self


class SymptomOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    log_date: date
    symptom: str
    severity: int
    note: str | None


class LabCreate(BaseModel):
    test_date: date
    test_name: str = Field(min_length=1, max_length=100)
    value: float
    unit: str = Field(min_length=1, max_length=20)
    ref_min: float | None = None
    ref_max: float | None = None

    _check_date = field_validator("test_date")(not_in_future)

    @model_validator(mode="after")
    def check_range(self):
        if self.ref_min is not None and self.ref_max is not None and self.ref_min > self.ref_max:
            raise ValueError("Dolna granica normy nie może być większa od górnej")
        return self


class LabOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    test_date: date
    test_name: str
    value: float
    unit: str
    ref_min: float | None
    ref_max: float | None
    out_of_range: bool


class AuditOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int | None
    action: str
    created_at: datetime


class AlertOut(BaseModel):
    treatment_id: int
    patient_id: int
    patient_name: str
    type: Literal["lab", "symptom", "inactivity", "mood", "pregnancy", "labs_due", "adherence"]
    level: Literal["high", "medium"]
    message: str
    date: date
    key: str = ""
    read: bool = False


class AlertsRead(BaseModel):
    treatment_id: int | None = None


class PhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    uploaded_by: int
    taken_date: date
    body_area: str
    note: str | None
    created_at: datetime


class MoodCreate(BaseModel):
    interest: int = Field(ge=0, le=3)
    mood: int = Field(ge=0, le=3)


class MoodOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    check_date: date
    interest: int
    mood: int
    score: int


class ScheduleItem(BaseModel):
    key: str
    title: str
    due_date: date
    overdue: bool
    details: str | None = None


class PregnancyCreate(BaseModel):
    test_negative: bool
    contraception: bool


class PregnancyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    check_date: date
    test_negative: bool
    contraception: bool


class MessageCreate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)

    @field_validator("body")
    @classmethod
    def not_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Wiadomość nie może być pusta")
        return value.strip()


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    sender_id: int
    body: str
    created_at: datetime
    read_at: datetime | None
    attachment_name: str | None = None
    attachment_type: str | None = None
    attachment_size: int | None = None
    sender_name: str | None = None
    by_substitute: bool = False


class ConversationOut(BaseModel):
    treatment_id: int
    other_name: str
    treatment_status: str
    last_body: str | None
    last_at: datetime | None
    unread: int


class PasswordChange(BaseModel):
    current_password: str = ""
    new_password: str = Field(min_length=8, max_length=128)


class PasswordReset(BaseModel):
    new_password: str = Field(min_length=8, max_length=128)


class IntakeSet(BaseModel):
    taken: bool
    dose_mg: float | None = Field(default=None, gt=0, le=200)


class IntakeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    intake_date: date
    taken: bool
    dose_mg: float


class AdherenceOut(BaseModel):
    window_days: int
    elapsed_days: int
    taken_days: int
    missed_days: int
    unrecorded_days: int
    rate: float | None
    planned_mg: int
    actual_mg: int
    missed_total: int
    diary_used: bool


class Preferences(BaseModel):
    email_reminders: bool


class VisitCreate(BaseModel):
    scheduled_at: datetime


class VisitUpdate(BaseModel):
    scheduled_at: datetime | None = None
    status: Literal["planned", "done", "cancelled"] | None = None
    acne_grade: int | None = Field(default=None, ge=0, le=4)
    doctor_note: str | None = Field(default=None, max_length=2000)


class VisitOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    treatment_id: int
    scheduled_at: datetime
    status: str
    acne_grade: int | None


class VisitDoctorOut(VisitOut):
    doctor_note: str | None = None


class UpcomingVisitOut(BaseModel):
    id: int
    treatment_id: int
    patient_name: str
    scheduled_at: datetime


class AccountDelete(BaseModel):
    password: str | None = None


class WeekCount(BaseModel):
    week_start: date
    count: int


class AdminStats(BaseModel):
    users: dict[str, int]
    treatments: dict[str, float | int | None]
    activity: dict[str, int]
    registrations: list[WeekCount]


class SubstitutionCreate(BaseModel):
    substitute_id: int
    start_date: date
    end_date: date
    note: str | None = Field(default=None, max_length=200)
    doctor_id: int | None = None

    @model_validator(mode="after")
    def check_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("Data końca nie może być wcześniejsza niż data początku")
        return self


class PersonRef(BaseModel):
    id: int
    name: str


class SubstitutionOut(BaseModel):
    id: int
    doctor: PersonRef
    substitute: PersonRef
    start_date: date
    end_date: date
    note: str | None
    status: Literal["planned", "active"]
    patients: int


class CurrentSubstitution(BaseModel):
    doctor_name: str
    substitute_name: str
    end_date: date
