import json, os
from pathlib import Path

import joblib
import pandas as pd
from fastapi import Depends, FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

MODELS = Path(__file__).resolve().parents[1] / "models"

meta = json.loads((MODELS / "model_meta.json").read_text())
FEATS = meta["features"]
m_anom = joblib.load(MODELS / "flood_anomaly_rf.joblib")
m_susc = joblib.load(MODELS / "flood_susceptibility_rf.joblib")
clim = pd.read_csv(MODELS / "climatology.csv")
store = pd.read_csv(MODELS / "feature_store.csv")
drought = pd.read_csv(MODELS / "drought_store.csv")

DROUGHT_COLS = ["district", "year", "month", "spi1", "spi3", "spi6", "spi3_class",
                "ndvi", "vci", "vci_class", "vci_available", "cdi"]


def check_key(x_api_key: str | None = Header(default=None)):
    """Internal service: only the Express backend should call this."""
    expected = os.environ.get("ML_API_KEY")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid API key")


app = FastAPI(title="TerraPulse ML Service", version=meta["version"])


def category(p: float) -> str:
    # indicative bands on the anomaly probability, not calibrated risk levels
    return "low" if p < 0.2 else "moderate" if p < 0.4 else "high" if p < 0.6 else "very_high"


def predict_rows(rows: pd.DataFrame) -> list[dict]:
    X = rows[[f for f in FEATS if f != "rain_anom"]].copy()
    c = rows[["district", "month"]].merge(clim, on=["district", "month"], how="left")["clim"].values
    X["rain_anom"] = (rows["rain_mean"].values - c) / c
    X = X[FEATS]

    out = rows[["district", "year", "month"]].copy()
    out["anomaly_probability"] = m_anom.predict_proba(X)[:, 1].round(3)
    out["susceptibility_probability"] = m_susc.predict_proba(X)[:, 1].round(3)
    out["anomaly_category"] = out["anomaly_probability"].map(category)
    out["in_training_period"] = out["year"].between(2017, 2023)
    out["model_version"] = meta["version"]
    return out.to_dict(orient="records")


def drought_records(rows: pd.DataFrame) -> list[dict]:
    """NaN is not valid JSON, so missing values become null."""
    sub = rows[DROUGHT_COLS]
    return sub.astype(object).where(sub.notna(), None).to_dict(orient="records")


class PredictIn(BaseModel):
    district: str
    year: int
    month: int


class DroughtIn(BaseModel):
    district: str
    year: int = Field(ge=2000, le=2023)
    month: int = Field(ge=1, le=12)


@app.get("/health")
def health():
    return {"status": "ok", "model_version": meta["version"],
            "flood_rows": len(store), "drought_rows": len(drought)}


@app.get("/ml/meta", dependencies=[Depends(check_key)])
def get_meta():
    return meta


@app.get("/ml/districts", dependencies=[Depends(check_key)])
def districts():
    return sorted(store["district"].unique().tolist())


@app.post("/ml/flood/predict", dependencies=[Depends(check_key)])
def flood_predict(body: PredictIn):
    rows = store[(store.district.str.lower() == body.district.lower())
                 & (store.year == body.year) & (store.month == body.month)]
    if rows.empty:
        raise HTTPException(404, "No data for that district and period (Jun-Sep, 2000-2023 only)")
    return predict_rows(rows)[0]


@app.get("/ml/flood/map", dependencies=[Depends(check_key)])
def flood_map(year: int = Query(..., ge=2000, le=2023), month: int = Query(..., ge=6, le=9)):
    rows = store[(store.year == year) & (store.month == month)]
    if rows.empty:
        raise HTTPException(404, "No data for that period")
    return predict_rows(rows)


@app.post("/ml/drought/indicators", dependencies=[Depends(check_key)])
def drought_indicators(body: DroughtIn):
    rows = drought[(drought.district.str.lower() == body.district.lower())
                   & (drought.year == body.year) & (drought.month == body.month)]
    if rows.empty:
        raise HTTPException(404, "No data for that district and period (2000-2023 only)")
    return drought_records(rows)[0]


@app.get("/ml/drought/map", dependencies=[Depends(check_key)])
def drought_map(year: int = Query(..., ge=2000, le=2023), month: int = Query(..., ge=1, le=12)):
    rows = drought[(drought.year == year) & (drought.month == month)]
    if rows.empty:
        raise HTTPException(404, "No data for that period")
    return drought_records(rows)

@app.get("/ml/history", dependencies=[Depends(check_key)])
def history(district: str):
    name = district.lower()
    f = store[store.district.str.lower() == name]
    d = drought[drought.district.str.lower() == name]
    if f.empty and d.empty:
        raise HTTPException(404, "Unknown district")
    flood = predict_rows(f.sort_values(["year", "month"]).reset_index(drop=True)) if not f.empty else []
    dr = drought_records(d.sort_values(["year", "month"])) if not d.empty else []
    return {
        "district": (f.district.iloc[0] if not f.empty else d.district.iloc[0]),
        "flood": flood,
        "drought": dr,
    }