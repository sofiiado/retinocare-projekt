from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, LabResult, Role, SymptomLog, User
from app.routers.treatments import ensure_active, get_allowed_treatment, is_out_of_range
from app.schemas import LabCreate, LabOut, SymptomCreate, SymptomOut

router = APIRouter(prefix="/api", tags=["entries"])


def get_symptom(symptom_id: int, user: User, db: Session) -> SymptomLog:
    log = db.get(SymptomLog, symptom_id)
    if log is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono wpisu")
    ensure_active(get_allowed_treatment(log.treatment_id, user, db))
    return log


def get_lab(lab_id: int, user: User, db: Session) -> LabResult:
    lab = db.get(LabResult, lab_id)
    if lab is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono wyniku")
    ensure_active(get_allowed_treatment(lab.treatment_id, user, db))
    return lab


@router.put("/symptoms/{symptom_id}", response_model=SymptomOut)
def update_symptom(symptom_id: int, data: SymptomCreate,
                   user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    log = get_symptom(symptom_id, user, db)
    for field, value in data.model_dump().items():
        setattr(log, field, value)
    db.add(AuditLog(user_id=user.id, action=f"Poprawiono objaw {log.id} w leczeniu {log.treatment_id}"))
    db.commit()
    db.refresh(log)
    return log


@router.delete("/symptoms/{symptom_id}", status_code=204)
def delete_symptom(symptom_id: int, user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    log = get_symptom(symptom_id, user, db)
    db.delete(log)
    db.add(AuditLog(user_id=user.id, action=f"Usunięto objaw {log.id} w leczeniu {log.treatment_id}"))
    db.commit()


@router.put("/labs/{lab_id}", response_model=LabOut)
def update_lab(lab_id: int, data: LabCreate,
               user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    lab = get_lab(lab_id, user, db)
    for field, value in data.model_dump().items():
        setattr(lab, field, value)
    lab.out_of_range = is_out_of_range(data.value, data.ref_min, data.ref_max)
    db.add(AuditLog(user_id=user.id, action=f"Poprawiono wynik {lab.id} w leczeniu {lab.treatment_id}"))
    db.commit()
    db.refresh(lab)
    return lab


@router.delete("/labs/{lab_id}", status_code=204)
def delete_lab(lab_id: int, user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    lab = get_lab(lab_id, user, db)
    db.delete(lab)
    db.add(AuditLog(user_id=user.id, action=f"Usunięto wynik {lab.id} w leczeniu {lab.treatment_id}"))
    db.commit()
