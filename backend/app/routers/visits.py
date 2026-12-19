from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import ics, substitutions
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, Role, Treatment, User, Visit
from app.routers.treatments import PATIENT_OR_DOCTOR, ensure_active, get_allowed_treatment
from app.schemas import UpcomingVisitOut, VisitCreate, VisitDoctorOut, VisitOut, VisitUpdate
from app.mailer import link
from app.notifications import display_name
from app.timeutil import now_local

router = APIRouter(prefix="/api", tags=["visits"])

VISIT_MINUTES = 30
CALENDAR_ALARM_MINUTES = 120


def get_own_visit(visit_id: int, user: User, db: Session) -> Visit:
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono wizyty")
    get_allowed_treatment(visit.treatment_id, user, db)
    return visit


@router.get("/treatments/{treatment_id}/visits", response_model=list[VisitDoctorOut | VisitOut])
def list_visits(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    visits = db.scalars(select(Visit).where(Visit.treatment_id == treatment.id)
                        .order_by(Visit.scheduled_at, Visit.id)).all()
    schema = VisitDoctorOut if user.role == Role.doctor else VisitOut
    return [schema.model_validate(v) for v in visits]


@router.post("/treatments/{treatment_id}/visits", response_model=VisitDoctorOut, status_code=201)
def plan_visit(treatment_id: int, data: VisitCreate, user: User = Depends(require_roles(Role.doctor)),
               db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    if data.scheduled_at <= now_local():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Termin wizyty musi być w przyszłości")
    visit = Visit(treatment_id=treatment.id, scheduled_at=data.scheduled_at, status="planned")
    db.add(visit)
    db.add(AuditLog(user_id=user.id, action=f"Zaplanowano wizytę w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(visit)
    return visit


@router.patch("/visits/{visit_id}", response_model=VisitDoctorOut)
def update_visit(visit_id: int, data: VisitUpdate, user: User = Depends(require_roles(Role.doctor)),
                 db: Session = Depends(get_db)):
    visit = get_own_visit(visit_id, user, db)
    changes = data.model_dump(exclude_unset=True)
    if "scheduled_at" in changes:
        if visit.status != "planned":
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Termin można zmienić tylko w zaplanowanej wizycie")
        if changes["scheduled_at"] is None or changes["scheduled_at"] <= now_local():
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Termin wizyty musi być w przyszłości")
    new_status = changes.get("status") or visit.status
    if new_status == "done" and visit.scheduled_at > now_local():
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie można zapisać wizyty, która jeszcze się nie odbyła")
    if new_status != "done" and changes.get("acne_grade") is not None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Ocenę nasilenia zapisuje się dla odbytej wizyty")
    for field, value in changes.items():
        setattr(visit, field, value)
    if visit.status != "done":
        visit.acne_grade = None
    db.add(AuditLog(user_id=user.id, action=f"Zmieniono wizytę {visit.id} (status: {visit.status})"))
    db.commit()
    db.refresh(visit)
    return visit


@router.delete("/visits/{visit_id}", status_code=204)
def delete_visit(visit_id: int, user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    visit = get_own_visit(visit_id, user, db)
    if visit.status == "done":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Odbytej wizyty nie można usunąć")
    db.delete(visit)
    db.add(AuditLog(user_id=user.id, action=f"Usunięto zaplanowaną wizytę {visit_id}"))
    db.commit()


@router.get("/visits/upcoming", response_model=list[UpcomingVisitOut])
def upcoming_visits(user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Visit, User)
        .join(Treatment, Treatment.id == Visit.treatment_id)
        .join(User, User.id == Treatment.patient_id)
        .where(Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)), Treatment.status == "active",
               Visit.status == "planned")
        .order_by(Visit.scheduled_at).limit(20)
    ).all()
    return [UpcomingVisitOut(id=v.id, treatment_id=v.treatment_id, scheduled_at=v.scheduled_at,
                             patient_name=f"{p.first_name} {p.last_name}") for v, p in rows]


@router.get("/visits/{visit_id}/calendar.ics")
def visit_calendar(visit_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono wizyty")
    treatment = get_allowed_treatment(visit.treatment_id, user, db)
    if visit.status != "planned":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Do kalendarza można dodać tylko zaplanowaną wizytę")
    if user.role == Role.patient:
        summary = f"Wizyta kontrolna - {display_name(db.get(User, treatment.doctor_id))}"
    else:
        patient = db.get(User, treatment.patient_id)
        summary = f"Wizyta kontrolna - {patient.first_name} {patient.last_name[:1]}."
    description = f"Wizyta kontrolna w leczeniu prowadzonym w RetinoCare.\n{link('/')}"
    body = ics.event(uid=f"visit-{visit.id}@retinocare", start_local=visit.scheduled_at, minutes=VISIT_MINUTES,
                     summary=summary, description=description, alarm_minutes=CALENDAR_ALARM_MINUTES)
    filename = f"wizyta-{visit.scheduled_at:%Y-%m-%d}.ics"
    return Response(body, media_type="text/calendar; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})
