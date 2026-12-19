import io
import uuid
from datetime import date
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.deps import require_roles
from app.models import AuditLog, Role, SkinPhoto, User
from app.routers.treatments import ensure_active, get_allowed_treatment
from app.schemas import PhotoOut, not_in_future

router = APIRouter(prefix="/api", tags=["photos"])

PATIENT_OR_DOCTOR = require_roles(Role.patient, Role.doctor)
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_SIDE = 1600
Image.MAX_IMAGE_PIXELS = 40_000_000


def upload_dir() -> Path:
    path = Path(settings.upload_dir)
    path.mkdir(parents=True, exist_ok=True)
    return path


def process_image(data: bytes) -> bytes:
    try:
        with Image.open(io.BytesIO(data)) as img:
            if img.format not in ALLOWED_FORMATS:
                raise ValueError
            img = ImageOps.exif_transpose(img).convert("RGB")
            img.thumbnail((MAX_SIDE, MAX_SIDE))
            out = io.BytesIO()
            img.save(out, "JPEG", quality=85, optimize=True)
            return out.getvalue()
    except (UnidentifiedImageError, ValueError, OSError, Image.DecompressionBombError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Plik musi być zdjęciem JPG, PNG lub WEBP")


def get_allowed_photo(photo_id: int, user: User, db: Session) -> SkinPhoto:
    photo = db.get(SkinPhoto, photo_id)
    if photo is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono zdjęcia")
    get_allowed_treatment(photo.treatment_id, user, db)
    return photo


@router.get("/treatments/{treatment_id}/photos", response_model=list[PhotoOut])
def list_photos(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    query = select(SkinPhoto).where(SkinPhoto.treatment_id == treatment.id)
    return db.scalars(query.order_by(SkinPhoto.taken_date, SkinPhoto.id)).all()


@router.post("/treatments/{treatment_id}/photos", response_model=PhotoOut, status_code=201)
def upload_photo(
    treatment_id: int,
    file: UploadFile = File(...),
    taken_date: date = Form(...),
    body_area: str = Form(..., min_length=1, max_length=50),
    note: str | None = Form(None),
    user: User = Depends(PATIENT_OR_DOCTOR),
    db: Session = Depends(get_db),
):
    treatment = get_allowed_treatment(treatment_id, user, db)
    ensure_active(treatment)
    try:
        not_in_future(taken_date)
    except ValueError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc))
    limit = settings.max_photo_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE,
                            f"Zdjęcie może mieć najwyżej {settings.max_photo_mb} MB")
    jpeg = process_image(data)

    filename = f"{uuid.uuid4().hex}.jpg"
    (upload_dir() / filename).write_bytes(jpeg)
    photo = SkinPhoto(treatment_id=treatment.id, uploaded_by=user.id, taken_date=taken_date,
                      body_area=body_area.strip(), note=note or None, filename=filename)
    db.add(photo)
    db.add(AuditLog(user_id=user.id, action=f"Dodano zdjęcie skóry w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(photo)
    return photo


@router.get("/photos/{photo_id}/file")
def photo_file(photo_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    photo = get_allowed_photo(photo_id, user, db)
    path = upload_dir() / photo.filename
    if not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brak pliku zdjęcia")
    return FileResponse(path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@router.delete("/photos/{photo_id}", status_code=204)
def delete_photo(photo_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    photo = get_allowed_photo(photo_id, user, db)
    (upload_dir() / photo.filename).unlink(missing_ok=True)
    db.delete(photo)
    db.add(AuditLog(user_id=user.id, action=f"Usunięto zdjęcie skóry w leczeniu {photo.treatment_id}"))
    db.commit()
