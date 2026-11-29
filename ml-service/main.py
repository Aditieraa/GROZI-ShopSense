"""
GROZI ML Forecasting Service (FastAPI + scikit-learn)
Optional dedicated Python ML microservice for RandomForest / GradientBoosting demand forecasting.
Uses statistical baselines automatically when historical series length < 21 days.
"""

from datetime import date, timedelta
from typing import List, Optional
import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor

app = FastAPI(title="GROZI ML Forecasting Service", version="1.0.0")


class DailyPoint(BaseModel):
    date: str
    quantity: float = Field(ge=0)


class ForecastRequest(BaseModel):
    product_id: str
    current_stock: int = Field(ge=0)
    min_stock: int = Field(ge=0)
    supplier_lead_days: int = Field(default=2, ge=0)
    horizon_days: int = Field(default=30)
    history: List[DailyPoint] = Field(default_factory=list)


class ForecastResponse(BaseModel):
    product_id: str
    horizon_days: int
    predicted_demand: int
    daily_rate: float
    recommended_reorder_qty: int
    estimated_stockout_date: Optional[str]
    days_until_stockout: Optional[int]
    confidence_score: float
    mae: Optional[float]
    model_used: str
    is_baseline_only: bool


@app.get("/health")
def health():
    return {"status": "ok", "service": "grozi-ml"}


@app.post("/forecast", response_model=ForecastResponse)
def forecast_demand(req: ForecastRequest):
    if req.horizon_days not in (7, 14, 30):
        raise HTTPException(status_code=400, detail="horizon_days must be 7, 14, or 30")

    qty_series = np.array([pt.quantity for pt in req.history], dtype=float)
    non_zero = int(np.sum(qty_series > 0)) if len(qty_series) > 0 else 0

    if len(qty_series) < 21 or non_zero < 14:
        # Insufficient data: do not overfit complex ML; use conservative statistical baseline
        avg = float(np.mean(qty_series[-7:])) if len(qty_series) > 0 else 1.0
        daily_rate = max(0.2, round(avg, 2))
        predicted = int(round(daily_rate * req.horizon_days))
        model_used = "statistical_moving_average_baseline"
        mae = None
        confidence = 62.0 if non_zero >= 3 else 55.0
        is_baseline = True
    else:
        # Build autoregressive + calendar lag features for GradientBoosting + RandomForest ensemble
        X, y = [], []
        dates = [date.fromisoformat(pt.date[:10]) for pt in req.history]
        for i in range(7, len(qty_series)):
            dow = dates[i].weekday()
            is_weekend = 1.0 if dow >= 4 else 0.0
            roll7 = float(np.mean(qty_series[i - 7 : i]))
            X.append([qty_series[i - 1], qty_series[i - 7], roll7, dow, is_weekend])
            y.append(qty_series[i])

        X_arr, y_arr = np.array(X), np.array(y)
        split = max(3, len(X_arr) - 5)
        X_train, y_train = X_arr[:split], y_arr[:split]
        X_val, y_val = X_arr[split:], y_arr[split:]

        gbr = GradientBoostingRegressor(n_estimators=60, max_depth=3, random_state=42)
        rf = RandomForestRegressor(n_estimators=60, max_depth=4, random_state=42)
        gbr.fit(X_train, y_train)
        rf.fit(X_train, y_train)

        if len(X_val) > 0:
            val_pred = 0.55 * gbr.predict(X_val) + 0.45 * rf.predict(X_val)
            mae = round(float(np.mean(np.abs(y_val - val_pred))), 2)
        else:
            mae = None

        # Fit on full series for forward prediction
        gbr.fit(X_arr, y_arr)
        rf.fit(X_arr, y_arr)

        buf = list(qty_series)
        last_date = dates[-1]
        preds = []
        for step in range(1, req.horizon_days + 1):
            d = last_date + timedelta(days=step)
            dow = d.weekday()
            is_weekend = 1.0 if dow >= 4 else 0.0
            feat = np.array([[buf[-1], buf[-7], float(np.mean(buf[-7:])), dow, is_weekend]])
            p = max(0.1, float(0.55 * gbr.predict(feat)[0] + 0.45 * rf.predict(feat)[0]))
            preds.append(p)
            buf.append(p)

        predicted = int(round(sum(preds)))
        daily_rate = round(predicted / req.horizon_days, 2)
        model_used = "gbr_rf_ensemble"
        is_baseline = False
        confidence = round(max(65.0, min(94.0, 90.0 - (mae or 1.0) * 3.0)), 1)

    days_until_stockout = 0 if req.current_stock <= 0 else int(req.current_stock // max(0.1, daily_rate))
    stockout_date = (date.today() + timedelta(days=days_until_stockout)).isoformat()
    target_stock = max(req.min_stock * 2, int(np.ceil(daily_rate * (req.supplier_lead_days + min(14, req.horizon_days)))))
    reorder_qty = max(0, target_stock - req.current_stock)

    return ForecastResponse(
        product_id=req.product_id,
        horizon_days=req.horizon_days,
        predicted_demand=predicted,
        daily_rate=daily_rate,
        recommended_reorder_qty=reorder_qty,
        estimated_stockout_date=stockout_date,
        days_until_stockout=days_until_stockout,
        confidence_score=confidence,
        mae=mae,
        model_used=model_used,
        is_baseline_only=is_baseline,
    )
