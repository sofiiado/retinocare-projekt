import uuid
from pathlib import Path, PurePath

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app import notifications, substitutions
from app.config import settings
from app.db import get_db
from app.models import AuditLog, Message, Role, Treatment, User
from app.routers.photos import process_image, upload_dir
from app.routers.treatments import PATIENT_OR_DOCTOR, get_allowed_treatment
from app.schemas import ConversationOut, MessageCreate, MessageOut

router = APIRouter(prefix="/api", tags=["messages"])

MAX_BODY = 2000
PDF_TYPE = "application/pdf"
JPEG_TYPE = "image/jpeg"


def attachments_dir() -> Path:
    path = upload_dir() / "attachments"
    path.mkdir(parents=True, exist_ok=True)
    return path


def preview(message: Message) -> str:
    return message.body or f"Załącznik: {message.attachment_name}"


def display_filename(raw: str | None, extension: str) -> str:
    stem = PurePath((raw or "").replace("\\", "/")).stem.strip()[:120] or "zalacznik"
    return f"{stem}.{extension}"


def store_attachment(data: bytes, original_name: str | None) -> tuple[str, str, str, int]:
    if data.startswith(b"%PDF-"):
        content, kind, ext = data, PDF_TYPE, "pdf"
    else:
        try:
            content = process_image(data)
        except HTTPException:
            raise HTTPException(status.HTTP_400_BAD_REQUEST,
                                "Załącznik musi być zdjęciem (JPG, PNG, WEBP) albo plikiem PDF")
        kind, ext = JPEG_TYPE, "jpg"
    stored = f"{uuid.uuid4().hex}.{ext}"
    (attachments_dir() / stored).write_bytes(content)
    return display_filename(original_name, ext), stored, kind, len(content)


def notify_recipient(background: BackgroundTasks, treatment: Treatment, sender: User, db: Session,
                     already_waiting: int) -> None:
    if already_waiting:
        return
    recipients = [db.get(User, treatment.doctor_id if sender.role == Role.patient else treatment.patient_id)]
    if sender.role == Role.patient:
        recipients.append(substitutions.current_substitute(db, treatment.doctor_id))
    for recipient in recipients:
        if recipient is not None and recipient.is_active:
            notifications.new_message(background, recipient, sender)


def with_senders(db: Session, treatment: Treatment, messages: list[Message]) -> list[MessageOut]:
    senders = {uid: db.get(User, uid) for uid in {m.sender_id for m in messages}}
    return [MessageOut.model_validate(m).model_copy(update={
        "sender_name": notifications.display_name(senders[m.sender_id]),
        "by_substitute": senders[m.sender_id].role == Role.doctor and m.sender_id != treatment.doctor_id,
    }) for m in messages]


def unread_from(db: Session, treatment: Treatment, sender: User) -> int:
    return db.scalar(select(func.count(Message.id)).where(
        Message.treatment_id == treatment.id, Message.sender_id == sender.id, Message.read_at.is_(None)))


@router.get("/messages/conversations", response_model=list[ConversationOut])
def conversations(user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    own = (Treatment.patient_id == user.id if user.role == Role.patient
           else Treatment.doctor_id.in_(substitutions.treating_doctor_ids(db, user)))
    result = []
    for t in db.scalars(select(Treatment).where(own)):
        other = db.get(User, t.doctor_id if user.role == Role.patient else t.patient_id)
        last = db.scalar(select(Message).where(Message.treatment_id == t.id)
                         .order_by(Message.created_at.desc(), Message.id.desc()))
        unread = db.scalar(select(func.count()).select_from(Message).where(
            Message.treatment_id == t.id, Message.sender_id != user.id, Message.read_at.is_(None)))
        prefix = "dr " if other.role == Role.doctor else ""
        result.append(ConversationOut(
            treatment_id=t.id, other_name=f"{prefix}{other.first_name} {other.last_name}",
            treatment_status=t.status, last_body=preview(last) if last else None,
            last_at=last.created_at if last else None, unread=unread,
        ))
    result.sort(key=lambda c: (c.last_at is None, -(c.last_at.timestamp() if c.last_at else 0)))
    return result


@router.get("/treatments/{treatment_id}/messages", response_model=list[MessageOut])
def list_messages(treatment_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    db.execute(update(Message)
               .where(Message.treatment_id == treatment.id, Message.sender_id != user.id, Message.read_at.is_(None))
               .values(read_at=func.now()))
    db.commit()
    query = select(Message).where(Message.treatment_id == treatment.id)
    return with_senders(db, treatment, db.scalars(query.order_by(Message.created_at, Message.id)).all())


@router.post("/treatments/{treatment_id}/messages", response_model=MessageOut, status_code=201)
def send_message(treatment_id: int, data: MessageCreate, background: BackgroundTasks,
                 user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    waiting = unread_from(db, treatment, user)
    message = Message(treatment_id=treatment.id, sender_id=user.id, body=data.body)
    db.add(message)
    db.add(AuditLog(user_id=user.id, action=f"Wysłano wiadomość w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(message)
    notify_recipient(background, treatment, user, db, waiting)
    return with_senders(db, treatment, [message])[0]


@router.post("/treatments/{treatment_id}/messages/attachment", response_model=MessageOut, status_code=201)
def send_attachment(treatment_id: int, background: BackgroundTasks, file: UploadFile = File(...),
                    body: str = Form("", max_length=MAX_BODY), user: User = Depends(PATIENT_OR_DOCTOR),
                    db: Session = Depends(get_db)):
    treatment = get_allowed_treatment(treatment_id, user, db)
    limit = settings.max_attachment_mb * 1024 * 1024
    data = file.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE,
                            f"Załącznik może mieć najwyżej {settings.max_attachment_mb} MB")
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Plik jest pusty")
    name, stored, kind, size = store_attachment(data, file.filename)
    waiting = unread_from(db, treatment, user)
    message = Message(treatment_id=treatment.id, sender_id=user.id, body=body.strip(), attachment_name=name,
                      attachment_file=stored, attachment_type=kind, attachment_size=size)
    db.add(message)
    db.add(AuditLog(user_id=user.id, action=f"Wysłano wiadomość z załącznikiem w leczeniu {treatment.id}"))
    db.commit()
    db.refresh(message)
    notify_recipient(background, treatment, user, db, waiting)
    return with_senders(db, treatment, [message])[0]


@router.get("/messages/{message_id}/attachment")
def get_attachment(message_id: int, user: User = Depends(PATIENT_OR_DOCTOR), db: Session = Depends(get_db)):
    message = db.get(Message, message_id)
    if message is None or not message.attachment_file:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono załącznika")
    get_allowed_treatment(message.treatment_id, user, db)
    path = attachments_dir() / message.attachment_file
    if not path.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Plik załącznika nie istnieje")
    disposition = "inline" if message.attachment_type == JPEG_TYPE else "attachment"
    return FileResponse(path, media_type=message.attachment_type, filename=message.attachment_name,
                        content_disposition_type=disposition)
