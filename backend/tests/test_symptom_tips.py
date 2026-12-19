from app.catalog import OTHER_SYMPTOM, SYMPTOMS
from app.symptom_tips import SYMPTOM_TIPS


def test_every_symptom_has_tip():
    assert set(SYMPTOM_TIPS) == set(SYMPTOMS) | {OTHER_SYMPTOM}
    for name, tip in SYMPTOM_TIPS.items():
        assert tip["tip"] and tip["warning"], name


def test_catalog_returns_tips(client):
    data = client.get("/api/catalog/symptoms").json()
    assert data["tips"]["Suche usta"]["tip"].startswith("Nakładaj")
    assert "112" in data["disclaimer"]
