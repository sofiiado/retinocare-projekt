import io

from PIL import Image

from app.config import settings
from tests.test_photos import image_bytes

PDF = b"%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n"


def send(client, treatment, headers, content, name="plik.pdf", body=""):
    return client.post(f"/api/treatments/{treatment.id}/messages/attachment", headers=headers,
                       files={"file": (name, content, "application/octet-stream")}, data={"body": body})


def test_pdf_with_text(client, mailbox, treatment, patient_h, doctor_h):
    res = send(client, treatment, patient_h, PDF, "Wyniki ALT.pdf", "Wyniki z wczoraj")
    assert res.status_code == 201
    msg = res.json()
    assert msg["body"] == "Wyniki z wczoraj"
    assert msg["attachment_name"] == "Wyniki ALT.pdf" and msg["attachment_type"] == "application/pdf"
    assert msg["attachment_size"] == len(PDF)
    file = client.get(f"/api/messages/{msg['id']}/attachment", headers=doctor_h)
    assert file.status_code == 200 and file.content == PDF
    assert file.headers["content-disposition"].startswith("attachment")
    assert "Nowa wiadomość" in mailbox[-1]["Subject"]
    conv = client.get("/api/messages/conversations", headers=doctor_h).json()[0]
    assert conv["last_body"] == "Wyniki z wczoraj" and conv["unread"] == 1


def test_photo_is_reencoded_without_metadata(client, treatment, patient_h, doctor_h):
    res = send(client, treatment, patient_h, image_bytes(exif=True), "C:\\Users\\Ola\\IMG_0001.HEIC.png")
    assert res.status_code == 201
    msg = res.json()
    assert msg["attachment_type"] == "image/jpeg" and msg["attachment_name"] == "IMG_0001.HEIC.jpg"
    assert msg["body"] == ""
    file = client.get(f"/api/messages/{msg['id']}/attachment", headers=doctor_h)
    assert file.headers["content-type"] == "image/jpeg" and file.headers["content-disposition"].startswith("inline")
    img = Image.open(io.BytesIO(file.content))
    assert dict(img.getexif()) == {} and max(img.size) == 1600
    conv = client.get("/api/messages/conversations", headers=doctor_h).json()[0]
    assert conv["last_body"] == "Załącznik: IMG_0001.HEIC.jpg"


def test_wrong_type_and_size(client, monkeypatch, treatment, patient_h):
    res = send(client, treatment, patient_h, b"MZ\x90\x00 to jest program", "faktura.pdf")
    assert res.status_code == 400 and "PDF" in res.json()["detail"]
    assert send(client, treatment, patient_h, b"", "pusty.pdf").status_code == 400
    monkeypatch.setattr(settings, "max_attachment_mb", 1)
    assert send(client, treatment, patient_h, PDF + b"0" * 1024 * 1024).status_code == 413


def test_only_participants(client, treatment, patient_h, other_h):
    assert send(client, treatment, other_h, PDF).status_code == 403
    msg = send(client, treatment, patient_h, PDF).json()
    assert client.get(f"/api/messages/{msg['id']}/attachment", headers=other_h).status_code == 403
    text = client.post(f"/api/treatments/{treatment.id}/messages", json={"body": "Bez pliku"}, headers=patient_h)
    assert client.get(f"/api/messages/{text.json()['id']}/attachment", headers=patient_h).status_code == 404


def test_export_hides_stored_filename(client, treatment, patient_h):
    send(client, treatment, patient_h, PDF, "badania.pdf")
    exported = client.get("/api/auth/export", headers=patient_h).json()
    message = exported["leczenia"][0]["wiadomosci"][0]
    assert message["attachment_name"] == "badania.pdf" and "attachment_file" not in message
