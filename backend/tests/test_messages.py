def send(client, treatment, headers, body="Dzień dobry"):
    return client.post(f"/api/treatments/{treatment.id}/messages", json={"body": body}, headers=headers)


def conv(client, headers):
    return client.get("/api/messages/conversations", headers=headers).json()


def test_conversation_and_unread(client, treatment, patient_h, doctor_h):
    assert send(client, treatment, patient_h, "Mam pytanie o dawkę").status_code == 201
    doctor_view = conv(client, doctor_h)
    assert doctor_view[0]["unread"] == 1
    assert doctor_view[0]["last_body"] == "Mam pytanie o dawkę"
    assert conv(client, patient_h)[0]["other_name"].startswith("dr ")
    msgs = client.get(f"/api/treatments/{treatment.id}/messages", headers=doctor_h).json()
    assert len(msgs) == 1
    assert conv(client, doctor_h)[0]["unread"] == 0
    send(client, treatment, doctor_h, "Proszę zostać przy 40 mg")
    assert conv(client, patient_h)[0]["unread"] == 1


def test_empty_message_rejected(client, treatment, patient_h):
    assert send(client, treatment, patient_h, "   ").status_code == 422


def test_other_patient_cannot_read(client, treatment, patient_h, other_h):
    send(client, treatment, patient_h)
    assert client.get(f"/api/treatments/{treatment.id}/messages", headers=other_h).status_code == 403
    assert send(client, treatment, other_h).status_code == 403
    assert conv(client, other_h) == []
