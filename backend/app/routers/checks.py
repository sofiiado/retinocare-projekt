from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, MoodCheck, PregnancyCheck, Role, User
from app.routers.treatments import PATIENT_OR_DOCTOR, ensure_active, get_allowed_treatment
from app.schedule import schedule_for
from app.schemas import MoodCreate, MoodOut, PregnancyCreate, PregnancyOut, ScheduleItem
from app.timeutil import today

router = APIRouter(prefix="/api/treatments", tags=["checks"])


@router.get("/{treatment_id}/schedule", response_model=list[ScheduleItem])
def get_schedule(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    return schedule_for(get_allowed_treatment(treatment_id, user, db), today(), db)


@router.get("/{treatment_id}/mood", response_model=list[MoodOut])
def list_mood(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(MoodCheck).where(MoodCheck.treatment_id == treatment.id)
    return db.scalars(query.order_by(MoodCheck.check_date, MoodCheck.id)).all()


@router.post("/{treatment_id}/mood", response_model=MoodOut, status_code=201)
def add_mood(treatment_id: int, data: MoodCreate,
             user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    day = today()
    if db.scalar(select(MoodCheck).where(MoodCheck.treatment_id == treatment.id, MoodCheck.check_date == day)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ankieta z dzisiaj jest już zapisana")
    check = MoodCheck(treatment_id=treatment.id, check_date=day, interest=data.interest, mood=data.mood,
                      score=data.interest + data.mood)
    db.add(check)
    db.add(AuditLog(user_id=user.id, action=f"Wypełniono ankietę nastroju w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(check)
    return check


@router.get("/{treatment_id}/pregnancy", response_model=list[PregnancyOut])
def list_pregnancy(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(PregnancyCheck).where(PregnancyCheck.treatment_id == treatment.id)
    return db.scalars(query.order_by(PregnancyCheck.check_date, PregnancyCheck.id)).all()


@router.post("/{treatment_id}/pregnancy", response_model=PregnancyOut, status_code=201)
def add_pregnancy(treatment_id: int, data: PregnancyCreate,
                  user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    if not treatment.pregnancy_prevention:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "To leczenie nie jest objęte programem zapobiegania ciąży")
    day = today()
    if db.scalar(select(PregnancyCheck).where(PregnancyCheck.treatment_id == treatment.id,
                                              PregnancyCheck.check_date == day)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Potwierdzenie z dzisiaj jest już zapisane")
    check = PregnancyCheck(treatment_id=treatment.id, check_date=day, **data.model_dump())
    db.add(check)
    db.add(AuditLog(user_id=user.id, action=f"Potwierdzenie programu zapobiegania ciąży w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(check)
    return check
