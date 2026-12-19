from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_roles
from app.lumi import lumi_for, notifications_for
from app.models import Role, User

router = APIRouter(prefix="/api", tags=["lumi"])

ANY_ROLE = require_roles(Role.patient, Role.doctor, Role.admin)


@router.get("/lumi")
def lumi(user: User = Depends(ANY_ROLE), db: Session = Depends(get_db)):
    return lumi_for(user, db)


@router.get("/notifications")
def notifications(user: User = Depends(ANY_ROLE), db: Session = Depends(get_db)):
    return notifications_for(user, db)
