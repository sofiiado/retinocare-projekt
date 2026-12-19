from datetime import datetime, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app import notifications
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, Role, Substitution, Treatment, User
from app.routers.users import get_doctor
from app.schemas import CurrentSubstitution, DoctorOut, PersonRef, SubstitutionCreate, SubstitutionOut
from app.substitutions import MAX_DAYS, current_substitution
from app.timeutil import today as local_today

router = APIRouter(prefix="/api/substitutions", tags=["substitutions"])

STAFF = require_roles(Role.doctor, Role.admin)


def person(user: User) -> PersonRef:
    return PersonRef(id=user.id, name=notifications.display_name(user))


def active_patients(db: Session, doctor_id: int) -> list[User]:
    return list(db.scalars(select(User).join(Treatment, Treatment.patient_id == User.id).where(
        Treatment.doctor_id == doctor_id, Treatment.status == "active").distinct()))


def to_out(db: Session, item: Substitution) -> SubstitutionOut:
    return SubstitutionOut(
        id=item.id, doctor=person(db.get(User, item.doctor_id)), substitute=person(db.get(User, item.substitute_id)),
        start_date=item.start_date, end_date=item.end_date, note=item.note,
        status="active" if item.start_date <= local_today() else "planned",
        patients=db.scalar(select(func.count(Treatment.id)).where(
            Treatment.doctor_id == item.doctor_id, Treatment.status == "active")) or 0,
    )


def overlapping(db: Session, column, user_id: int, data: SubstitutionCreate) -> bool:
    return db.scalar(select(Substitution.id).where(
        column == user_id, Substitution.cancelled_at.is_(None),
        Substitution.start_date <= data.end_date, Substitution.end_date >= data.start_date).limit(1)) is not None


@router.get("", response_model=list[SubstitutionOut])
def list_substitutions(user: User = Depends(STAFF), db: Session = Depends(get_db)):
    query = select(Substitution).where(Substitution.cancelled_at.is_(None), Substitution.end_date >= local_today())
    if user.role == Role.doctor:
        query = query.where(or_(Substitution.doctor_id == user.id, Substitution.substitute_id == user.id))
    return [to_out(db, s) for s in db.scalars(query.order_by(Substitution.start_date, Substitution.id))]


@router.get("/candidates", response_model=list[DoctorOut])
def candidates(user: User = Depends(STAFF), db: Session = Depends(get_db)):
    return db.scalars(select(User).where(
        User.role == Role.doctor, User.is_active.is_(True), User.approval_status == "approved", User.id != user.id)
        .order_by(User.last_name, User.first_name)).all()


@router.post("", response_model=SubstitutionOut, status_code=201)
def create_substitution(data: SubstitutionCreate, background: BackgroundTasks, user: User = Depends(STAFF),
                        db: Session = Depends(get_db)):
    if user.role == Role.admin:
        if data.doctor_id is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wybierz lekarza, który będzie nieobecny")
        doctor = get_doctor(db, data.doctor_id)
    else:
        if data.doctor_id not in (None, user.id):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Zastępstwo możesz ustawić tylko za siebie")
        doctor = user
    substitute = get_doctor(db, data.substitute_id)
    if substitute.id == doctor.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Lekarz nie może zastępować samego siebie")
    if data.start_date < local_today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Zastępstwo nie może zaczynać się w przeszłości")
    if (data.end_date - data.start_date).days + 1 > MAX_DAYS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Zastępstwo może trwać najwyżej {MAX_DAYS} dni")
    if overlapping(db, Substitution.doctor_id, doctor.id, data):
        raise HTTPException(status.HTTP_409_CONFLICT, "W tym terminie jest już zaplanowane zastępstwo")
    if overlapping(db, Substitution.doctor_id, substitute.id, data):
        name = notifications.display_name(substitute)
        raise HTTPException(status.HTTP_409_CONFLICT,
                            f"{name} jest w tym czasie nieobecny(-a) - ma własne zastępstwo")
    item = Substitution(doctor_id=doctor.id, substitute_id=substitute.id, start_date=data.start_date,
                        end_date=data.end_date, note=(data.note or "").strip() or None, created_by=user.id)
    db.add(item)
    db.add(AuditLog(user_id=user.id, action=f"Zastępstwo za lekarza {doctor.id}: lekarz {substitute.id}, "
                                            f"{data.start_date}-{data.end_date}"))
    db.commit()
    db.refresh(item)
    notifications.substitution_created(background, item, doctor, substitute, active_patients(db, doctor.id))
    return to_out(db, item)


@router.delete("/{substitution_id}", status_code=204)
def cancel_substitution(substitution_id: int, background: BackgroundTasks, user: User = Depends(STAFF),
                        db: Session = Depends(get_db)):
    item = db.get(Substitution, substitution_id)
    if item is None or item.cancelled_at is not None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zastępstwa")
    if user.role != Role.admin and item.doctor_id != user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN,
                            "Zastępstwo może odwołać lekarz nieobecny albo administrator")
    if item.end_date < local_today():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "To zastępstwo już się zakończyło")
    item.cancelled_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.add(AuditLog(user_id=user.id, action=f"Odwołano zastępstwo {item.id}"))
    db.commit()
    notifications.substitution_cancelled(background, item, db.get(User, item.doctor_id),
                                         db.get(User, item.substitute_id))


@router.get("/current", response_model=list[CurrentSubstitution])
def current_for_patient(user: User = Depends(require_roles(Role.patient)), db: Session = Depends(get_db)):
    result = []
    doctor_ids = set(db.scalars(select(Treatment.doctor_id).where(
        Treatment.patient_id == user.id, Treatment.status == "active")))
    for doctor_id in sorted(doctor_ids):
        item = current_substitution(db, doctor_id)
        if item:
            result.append(CurrentSubstitution(
                doctor_name=notifications.display_name(db.get(User, doctor_id)),
                substitute_name=notifications.display_name(db.get(User, item.substitute_id)), end_date=item.end_date))
    return result
