from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app import care, notifications, substitutions
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, CareLink, Role, Treatment, User
from app.schemas import (AuditOut, CareLinkCreate, CareLinkOut, PasswordReset, PatientOut, UserCreateByAdmin,
                         UserOut)
from app.routers.two_factor import clear_two_factor
from app.security import hash_password

router = APIRouter(prefix="/api", tags=["users"])


@router.get("/users/patients", response_model=list[PatientOut])
def list_patients(user: User = Depends(require_roles(Role.doctor)), db: Session = Depends(get_db)):
    linked = set(db.scalars(select(CareLink.patient_id).where(CareLink.doctor_id == user.id)))
    treated = select(Treatment.patient_id).where(Treatment.doctor_id == user.id)
    covered = {t.patient_id: notifications.display_name(db.get(User, t.doctor_id)) for t in db.scalars(
        select(Treatment).where(Treatment.doctor_id.in_(substitutions.covered_doctor_ids(db, user.id)),
                                Treatment.status == "active"))}
    patients = db.scalars(select(User).where(User.role == Role.patient,
                                             or_(User.id.in_(linked), User.id.in_(treated), User.id.in_(covered)))
                          .order_by(User.last_name, User.first_name)).all()
    return [PatientOut.model_validate(p).model_copy(update={
        "linked": p.id in linked,
        "substitute_for": covered.get(p.id) if p.id not in linked else None,
    }) for p in patients]


@router.get("/users", response_model=list[UserOut])
def list_users(user: User = Depends(require_roles(Role.admin)), db: Session = Depends(get_db)):
    return db.scalars(select(User).order_by(User.id)).all()


@router.post("/users", response_model=UserOut, status_code=201)
def create_user(
    data: UserCreateByAdmin,
    background: BackgroundTasks,
    admin: User = Depends(require_roles(Role.admin)),
    db: Session = Depends(get_db),
):
    if db.scalar(select(User).where(User.email == data.email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Ten e-mail jest już zajęty")
    doctor = None
    if data.doctor_id is not None:
        if data.role != Role.patient:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Lekarza można przypisać tylko pacjentowi")
        doctor = get_doctor(db, data.doctor_id)
    new_user = User(
        email=data.email,
        password_hash=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        role=data.role,
        email_verified=True,
        must_change_password=True,
    )
    db.add(new_user)
    db.flush()
    if doctor:
        care.link(db, doctor.id, new_user.id, "admin")
    db.add(AuditLog(user_id=admin.id, action=f"Utworzono konto {data.email} ({data.role.value})"
                    + (f" pod opieką lekarza {doctor.id}" if doctor else "")))
    db.commit()
    db.refresh(new_user)
    notifications.account_created(background, new_user, doctor)
    return new_user


@router.patch("/users/{user_id}/active", response_model=UserOut)
def set_active(
    user_id: int,
    active: bool,
    admin: User = Depends(require_roles(Role.admin)),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono użytkownika")
    if target.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Nie możesz zablokować własnego konta")
    target.is_active = active
    db.add(AuditLog(user_id=admin.id, action=f"Zmieniono aktywność konta {target.id} na {active}"))
    db.commit()
    db.refresh(target)
    return target


@router.get("/audit", response_model=list[AuditOut])
def list_audit(user: User = Depends(require_roles(Role.admin)), db: Session = Depends(get_db)):
    return db.scalars(select(AuditLog).order_by(AuditLog.id.desc()).limit(200)).all()


@router.post("/users/{user_id}/password", status_code=204)
def reset_password(
    user_id: int,
    data: PasswordReset,
    background: BackgroundTasks,
    admin: User = Depends(require_roles(Role.admin)),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono użytkownika")
    if target.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Własne hasło zmień na stronie „Moje konto”")
    target.password_hash = hash_password(data.new_password)
    target.token_version += 1
    target.must_change_password = True
    db.add(AuditLog(user_id=admin.id, action=f"Zresetowano hasło konta {target.email}"))
    db.commit()
    notifications.password_changed(background, target, by_admin=True)


@router.post("/users/{user_id}/reset-2fa", status_code=204)
def reset_two_factor(user_id: int, background: BackgroundTasks, admin: User = Depends(require_roles(Role.admin)),
                     db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if target is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono użytkownika")
    if target.id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Własne logowanie dwuetapowe zmień na stronie „Moje konto”")
    if not target.totp_enabled:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "To konto nie ma włączonego logowania dwuetapowego")
    clear_two_factor(db, target)
    target.token_version += 1
    db.add(AuditLog(user_id=admin.id, action=f"Zresetowano logowanie dwuetapowe konta {target.email}"))
    db.commit()
    notifications.two_factor_changed(background, target, "reset")


def get_doctor(db: Session, doctor_id: int) -> User:
    doctor = db.get(User, doctor_id)
    if doctor is None or doctor.role != Role.doctor or not doctor.is_active or doctor.approval_status != "approved":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Wybierz aktywne konto lekarza")
    return doctor


@router.get("/care-links", response_model=list[CareLinkOut])
def list_care_links(admin: User = Depends(require_roles(Role.admin)), db: Session = Depends(get_db)):
    return db.scalars(select(CareLink).order_by(CareLink.id)).all()


@router.post("/care-links", response_model=CareLinkOut, status_code=201)
def create_care_link(data: CareLinkCreate, background: BackgroundTasks,
                     admin: User = Depends(require_roles(Role.admin)), db: Session = Depends(get_db)):
    doctor = get_doctor(db, data.doctor_id)
    patient = db.get(User, data.patient_id)
    if patient is None or patient.role != Role.patient:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pacjenta")
    if not care.link(db, doctor.id, patient.id, "admin"):
        raise HTTPException(status.HTTP_409_CONFLICT, "Pacjent jest już pod opieką tego lekarza")
    db.add(AuditLog(user_id=admin.id, action=f"Przypisano pacjenta {patient.id} do lekarza {doctor.id}"))
    db.commit()
    notifications.doctor_assigned(background, patient, doctor)
    return db.scalar(select(CareLink).where(CareLink.doctor_id == doctor.id, CareLink.patient_id == patient.id))


@router.delete("/care-links", status_code=204)
def delete_care_link(doctor_id: int, patient_id: int, admin: User = Depends(require_roles(Role.admin)),
                     db: Session = Depends(get_db)):
    found = db.scalar(select(CareLink).where(CareLink.doctor_id == doctor_id, CareLink.patient_id == patient_id))
    if found is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono powiązania")
    active = db.scalar(select(Treatment.id).where(Treatment.doctor_id == doctor_id, Treatment.patient_id == patient_id,
                                                  Treatment.status == "active"))
    if active:
        raise HTTPException(status.HTTP_400_BAD_REQUEST,
                            "Pacjent ma u tego lekarza aktywne leczenie - najpierw je zakończ")
    db.delete(found)
    db.add(AuditLog(user_id=admin.id, action=f"Odpięto pacjenta {patient_id} od lekarza {doctor_id}"))
    db.commit()


@router.post("/users/{user_id}/approve", response_model=UserOut)
def approve_doctor(user_id: int, background: BackgroundTasks, admin: User = Depends(require_roles(Role.admin)),
                   db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if target is None or target.role != Role.doctor or target.approval_status == "approved":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono konta czekającego na zatwierdzenie")
    target.approval_status = "approved"
    db.add(AuditLog(user_id=admin.id, action=f"Zatwierdzono konto lekarza {target.email}"))
    db.commit()
    db.refresh(target)
    notifications.doctor_decision(background, target, approved=True)
    return target


@router.post("/users/{user_id}/reject", response_model=UserOut)
def reject_doctor(user_id: int, background: BackgroundTasks, admin: User = Depends(require_roles(Role.admin)),
                  db: Session = Depends(get_db)):
    target = db.get(User, user_id)
    if target is None or target.role != Role.doctor or target.approval_status != "pending":
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono konta czekającego na zatwierdzenie")
    target.approval_status = "rejected"
    db.add(AuditLog(user_id=admin.id, action=f"Odrzucono konto lekarza {target.email}"))
    db.commit()
    db.refresh(target)
    notifications.doctor_decision(background, target, approved=False)
    return target
