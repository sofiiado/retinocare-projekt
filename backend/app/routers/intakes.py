from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import adherence
from app.db import get_db
from app.deps import require_roles
from app.models import DoseIntake, Role, User
from app.routers.treatments import PATIENT_OR_DOCTOR, ensure_active, get_allowed_treatment
from app.schemas import AdherenceOut, IntakeOut, IntakeSet
from app.timeutil import today

router = APIRouter(prefix="/api/treatments", tags=["intakes"])


@router.get("/{treatment_id}/intakes", response_model=list[IntakeOut])
def list_intakes(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    return db.scalars(select(DoseIntake).where(DoseIntake.treatment_id == treatment.id)
                      .order_by(DoseIntake.intake_date)).all()


def check_day(treatment, day: date) -> None:
    if day > today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można oznaczyć dawki z przyszłości")
    if day < treatment.start_date or (treatment.end_date and day > treatment.end_date):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Ten dzień jest poza okresem leczenia")


@router.put("/{treatment_id}/intakes/{day}", response_model=IntakeOut)
def set_intake(treatment_id: int, day: date, data: IntakeSet, user: User = Depends(require_roles(Role.patient)),
               db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    check_day(treatment, day)
    planned = adherence.planned_dose_on(treatment, adherence.dose_changes(treatment, db), day)
    dose = (data.dose_mg or planned) if data.taken else 0
    intake = db.scalar(select(DoseIntake).where(DoseIntake.treatment_id == treatment.id,
                                                DoseIntake.intake_date == day))
    if intake is None:
        intake = DoseIntake(treatment_id=treatment.id, intake_date=day)
        db.add(intake)
    intake.taken = data.taken
    intake.dose_mg = dose
    db.commit()
    db.refresh(intake)
    return intake


@router.delete("/{treatment_id}/intakes/{day}", status_code=204)
def clear_intake(treatment_id: int, day: date, user: User = Depends(require_roles(Role.patient)),
                 db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    intake = db.scalar(select(DoseIntake).where(DoseIntake.treatment_id == treatment.id,
                                                DoseIntake.intake_date == day))
    if intake:
        db.delete(intake)
        db.commit()


@router.get("/{treatment_id}/adherence", response_model=AdherenceOut)
def get_adherence(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    return adherence.summary(treatment, db, today())
