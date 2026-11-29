from datetime import date, timedelta
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)


def test_baseline_when_history_short():
    res = client.post(
        "/forecast",
        json={
            "product_id": "p-1",
            "current_stock": 10,
            "min_stock": 8,
            "horizon_days": 7,
            "history": [{"date": date.today().isoformat(), "quantity": 4}],
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_baseline_only"] is True
    assert data["predicted_demand"] > 0


def test_ensemble_when_sufficient_history():
    start = date.today() - timedelta(days=27)
    history = [
        {"date": (start + timedelta(days=i)).isoformat(), "quantity": float(4 + (i % 4))}
        for i in range(28)
    ]
    res = client.post(
        "/forecast",
        json={
            "product_id": "p-1",
            "current_stock": 12,
            "min_stock": 10,
            "horizon_days": 14,
            "history": history,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["is_baseline_only"] is False
    assert data["model_used"] == "gbr_rf_ensemble"
    assert data["predicted_demand"] > 0
