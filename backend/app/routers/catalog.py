from fastapi import APIRouter

from app.catalog import OTHER_SYMPTOM, SYMPTOMS
from app.symptom_tips import DISCLAIMER, SYMPTOM_TIPS

router = APIRouter(prefix="/api/catalog", tags=["catalog"])


@router.get("/symptoms")
def symptom_catalog():
    return {"symptoms": SYMPTOMS, "other": OTHER_SYMPTOM, "tips": SYMPTOM_TIPS, "disclaimer": DISCLAIMER}
