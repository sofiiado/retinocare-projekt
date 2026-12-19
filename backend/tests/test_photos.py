import io

from PIL import Image

from app.timeutil import today


def image_bytes(fmt="PNG", size=(2400, 1800), exif=False):
    img = Image.new("RGB", size, (220, 170, 150))
    out = io.BytesIO()
    if exif:
        data = Image.Exif()
        data[0x010F] = "TelefonTestowy"
        img.save(out, "JPEG", exif=data)
    else:
        img.save(out, fmt)
    return out.getvalue()


def upload(client, treatment, headers, content, name="zdjecie.png"):
    return client.post(f"/api/treatments/{treatment.id}/photos", headers=headers,
                       files={"file": (name, content, "application/octet-stream")},
                       data={"taken_date": today().isoformat(), "body_area": "Twarz"})


def test_upload_resizes_and_strips_metadata(client, treatment, patient_h, doctor_h):
    res = upload(client, treatment, patient_h, image_bytes(exif=True), "a.jpg")
    assert res.status_code == 201
    photo_id = res.json()["id"]
    file = client.get(f"/api/photos/{photo_id}/file", headers=doctor_h)
    assert file.headers["content-type"] == "image/jpeg"
    img = Image.open(io.BytesIO(file.content))
    assert max(img.size) == 1600
    assert dict(img.getexif()) == {}


def test_non_image_rejected(client, treatment, patient_h):
    res = upload(client, treatment, patient_h, b"to nie jest obraz")
    assert res.status_code == 400


def test_other_patient_has_no_access(client, treatment, patient_h, other_h):
    photo_id = upload(client, treatment, patient_h, image_bytes()).json()["id"]
    assert client.get(f"/api/photos/{photo_id}/file", headers=other_h).status_code == 403
    assert client.delete(f"/api/photos/{photo_id}", headers=other_h).status_code == 403
    assert client.get(f"/api/photos/{photo_id}/file").status_code == 401


def test_delete_photo(client, treatment, patient_h):
    photo_id = upload(client, treatment, patient_h, image_bytes()).json()["id"]
    assert client.delete(f"/api/photos/{photo_id}", headers=patient_h).status_code == 204
    assert client.get(f"/api/treatments/{treatment.id}/photos", headers=patient_h).json() == []
