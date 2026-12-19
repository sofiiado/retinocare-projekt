from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import care, notifications, substitutions
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, DoseChange, LabResult, Role, SymptomLog, Treatment, User
from app.schemas import (DoseOut, LabCreate, LabOut, SymptomCreate, SymptomOut,
                         TreatmentCreate, TreatmentOut, TreatmentUpdate)
from app.timeutil import today

router = APIRouter(prefix="/api/treatments", tags=["treatments"])

PATIENT_OR_DOCTOR = require_roles(Role.patient, Role.doctor)


def get_allowed_treatment(treatment_id: int, user: User, db: Session) -> Treatment:
    treatment = db.get(Treatment, treatment_id)
    if treatment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono leczenia")
    if user.role == Role.patient and treatment.patient_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak uprawnień")
    if user.role == Role.doctor and not substitutions.can_treat(db, user, treatment.doctor_id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak uprawnień")
    return treatment


def ensure_active(treatment: Treatment) -> None:
    if treatment.status != "active":
        raise HTTPException(status.HTTP_409_CONFLICT, "Leczenie jest zakończone - nie można dodawać nowych danych")


def ensure_no_other_active(patient_id: int, db: Session, exclude_id: int | None = None) -> None:
    query = select(Treatment).where(Treatment.patient_id == patient_id, Treatment.status == "active")
    if exclude_id is not None:
        query = query.where(Treatment.id != exclude_id)
    if db.scalar(query):
        raise HTTPException(status.HTTP_409_CONFLICT,
                            "Pacjent ma już aktywne leczenie. Zakończ je, zanim rozpoczniesz nowe.")


def is_out_of_range(value: float, ref_min: float | None, ref_max: float | None) -> bool:
    if ref_min is not None and value < ref_min:
        return True
    if ref_max is not None and value > ref_max:
        return True
    return False


@router.get("", response_model=list[TreatmentOut])
def list_treatments(user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    query = select(Treatment)
    if user.role == Role.patient:
        query = query.where(Treatment.patient_id == user.id)
    else:
        query = query.where(Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)))
    return db.scalars(query.order_by(Treatment.start_date.desc())).all()


@router.post("", response_model=TreatmentOut, status_code=201)
def create_treatment(
    data: TreatmentCreate,
    background: BackgroundTasks,
    user: User = Depends(require_roles(Role.doctor)),
    db: Session = Depends(get_db),
):
    patient = db.get(User, data.patient_id)
    if patient is None or patient.role != Role.patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pacjenta")
    if not care.is_linked(db, user.id, patient.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Ten pacjent nie jest pod Twoją opieką - przekaż mu kod zaproszenia")
    if data.end_date is not None and data.end_date < data.start_date:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Koniec leczenia nie może być przed jego początkiem")
    ensure_no_other_active(patient.id, db)
    treatment = Treatment(**data.model_dump(), doctor_id=user.id)
    db.add(treatment)
    db.flush()
    db.add(DoseChange(treatment_id=treatment.id, start_date=data.start_date, daily_dose_mg=data.daily_dose_mg))
    db.add(AuditLog(user_id=user.id, action=f"Utworzono leczenie dla pacjenta {patient.id}"))
    db.commit()
    db.refresh(treatment)
    notifications.treatment_created(background, patient, user)
    return treatment


@router.get("/{treatment_id}", response_model=TreatmentOut)
def get_treatment(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    return get_allowed_treatment(treatment_id, user, db)


@router.patch("/{treatment_id}", response_model=TreatmentOut)
def update_treatment(
    treatment_id: int,
    data: TreatmentUpdate,
    user: User = Depends(require_roles(Role.doctor)),
    db: Session = Depends(get_db),
):
    treatment = get_allowed_treatment(treatment_id, user, db)
    changes = data.model_dump(exclude_unset=True)
    for field in ("daily_dose_mg", "target_mg_per_kg", "status", "pregnancy_prevention", "lab_interval_days"):
        if field in changes and changes[field] is None:
            del changes[field]
    dose_from = changes.pop("dose_from", None) or today()
    if "daily_dose_mg" in changes and changes["daily_dose_mg"] != treatment.daily_dose_mg:
        record_dose_change(treatment, changes["daily_dose_mg"], dose_from, db)
    end_date = changes.get("end_date", treatment.end_date)
    if end_date is not None and end_date < treatment.start_date:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Koniec leczenia nie może być przed jego początkiem")
    if changes.get("status") == "active" and treatment.status != "active":
        ensure_no_other_active(treatment.patient_id, db, exclude_id=treatment.id)
    for field, value in changes.items():
        setattr(treatment, field, value)
    db.add(AuditLog(user_id=user.id, action=f"Zmieniono leczenie {treatment.id}: {', '.join(changes) or 'bez zmian'}"))
    db.commit()
    db.refresh(treatment)
    return treatment


def record_dose_change(treatment: Treatment, dose: float, dose_from, db: Session) -> None:
    if dose_from < treatment.start_date or dose_from > today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Nowa dawka musi obowiązywać od dnia między początkiem leczenia a dziś")
    last = db.scalar(select(DoseChange).where(DoseChange.treatment_id == treatment.id)
                     .order_by(DoseChange.start_date.desc()))
    if last and dose_from < last.start_date:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            f"Zmiana dawki nie może być wcześniejsza niż poprzednia ({last.start_date:%d.%m.%Y})")
    if last and dose_from == last.start_date:
        last.daily_dose_mg = dose
    else:
        db.add(DoseChange(treatment_id=treatment.id, start_date=dose_from, daily_dose_mg=dose))


@router.get("/{treatment_id}/doses", response_model=list[DoseOut])
def list_doses(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(DoseChange).where(DoseChange.treatment_id == treatment.id)
    return db.scalars(query.order_by(DoseChange.start_date)).all()


@router.get("/{treatment_id}/symptoms", response_model=list[SymptomOut])
def list_symptoms(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(SymptomLog).where(SymptomLog.treatment_id == treatment.id)
    return db.scalars(query.order_by(SymptomLog.log_date)).all()


@router.post("/{treatment_id}/symptoms", response_model=SymptomOut, status_code=201)
def add_symptom(
    treatment_id: int,
    data: SymptomCreate,
    user: User = Depends(require_roles(Role.patient)),
    db: Session = Depends(get_db),
):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    log = SymptomLog(**data.model_dump(), treatment_id=treatment.id)
    db.add(log)
    db.add(AuditLog(user_id=user.id, action=f"Dodano objaw w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(log)
    return log


@router.get("/{treatment_id}/labs", response_model=list[LabOut])
def list_labs(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(LabResult).where(LabResult.treatment_id == treatment.id)
    return db.scalars(query.order_by(LabResult.test_date)).all()


@router.post("/{treatment_id}/labs", response_model=LabOut, status_code=201)
def add_lab(
    treatment_id: int,
    data: LabCreate,
    user: User = Depends(require_roles(Role.doctor)),
    db: Session = Depends(get_db),
):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    result = LabResult(
        **data.model_dump(),
        treatment_id=treatment.id,
        out_of_range=is_out_of_range(data.value, data.ref_min, data.ref_max),
    )
    db.add(result)
    db.add(AuditLog(user_id=user.id, action=f"Dodano wynik badania w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(result)
    return result
