import json
import os

from pathlib import Path
from typing import Literal
from functools import lru_cache

import joblib
import numpy as np
import pandas as pd

from fastapi import (
    Depends,
    FastAPI,
    Header,
    HTTPException,
    Query,
)

from pydantic import BaseModel, Field


# =========================================================
# MODEL AND DATA PATHS
# =========================================================

MODELS = Path(__file__).resolve().parents[1] / "models"


# =========================================================
# LOAD MODEL METADATA
# =========================================================

meta = json.loads(
    (MODELS / "model_meta.json").read_text()
)

FEATS = meta["features"]


# =========================================================
# LOAD TRAINED ML MODELS
# =========================================================

m_anom = joblib.load(
    MODELS / "flood_anomaly_rf.joblib"
)

m_susc = joblib.load(
    MODELS / "flood_susceptibility_rf.joblib"
)


# =========================================================
# LOAD DATASETS
# =========================================================

clim = pd.read_csv(
    MODELS / "climatology.csv"
)

store = pd.read_csv(
    MODELS / "feature_store.csv"
)

drought = pd.read_csv(
    MODELS / "drought_store.csv"
)


# =========================================================
# MODEL TARGETS
# =========================================================

MODELS_BY_TARGET = {
    "anomaly": m_anom,
    "susceptibility": m_susc,
}

TOP_N = 8


# =========================================================
# LAZY SHAP EXPLAINER
# =========================================================

@lru_cache(maxsize=1)
def get_explainer(target: str):
    """
    Load SHAP only when an explanation is requested.

    Cache one explainer at a time to reduce
    unnecessary memory consumption.
    """

    import shap

    return shap.TreeExplainer(
        MODELS_BY_TARGET[target]
    )


# =========================================================
# DROUGHT DATA COLUMNS
# =========================================================

DROUGHT_COLS = [
    "district",
    "year",
    "month",
    "spi1",
    "spi3",
    "spi6",
    "spi3_class",
    "ndvi",
    "vci",
    "vci_class",
    "vci_available",
    "cdi",
]


# =========================================================
# FEATURE LABELS
# =========================================================

LABELS = {
    "rain_mean": (
        "Rainfall this month",
        "mm",
    ),

    "rain_max": (
        "Wettest part of the district this month",
        "mm",
    ),

    "rain_std": (
        "Rainfall variation across the district",
        "mm",
    ),

    "rain_3m": (
        "Rainfall, this and the 2 previous months",
        "mm",
    ),

    "rain_prev1": (
        "Rainfall last month",
        "mm",
    ),

    "rain_prev3sum": (
        "Rainfall in the 3 months before this one",
        "mm",
    ),

    "season_cum": (
        "Rainfall since 1 June",
        "mm",
    ),

    "rain_anom": (
        "Rainfall compared with normal for this month",
        "%",
    ),

    "elev_mean": (
        "Average elevation",
        "m",
    ),

    "elev_min": (
        "Lowest point",
        "m",
    ),

    "elev_std": (
        "Elevation variation",
        "m",
    ),

    "relief": (
        "Elevation range",
        "m",
    ),

    "slope_mean": (
        "Average slope",
        "deg",
    ),

    "pct_low_100m": (
        "Share of land below 100 m",
        "%",
    ),

    "month": (
        "Month",
        "",
    ),
}


DIRECTIONS = {
    "north": "north of Assam (Arunachal and Bhutan foothills)",
    "east": "east of Assam (eastern Arunachal)",
    "south": "south of Assam (Meghalaya hills)",
}

WHEN = {
    "": "this month",
    "prev1": "last month",
    "season": "since 1 June",
}


# =========================================================
# FEATURE DESCRIPTION
# =========================================================

def describe(
    feature: str,
    value: float,
) -> tuple[str, str]:

    if feature in LABELS:
        label, unit = LABELS[feature]

    else:
        parts = feature.split("_")

        direction = (
            parts[1] if len(parts) > 1 else feature
        )

        period = (
            parts[2] if len(parts) > 2 else ""
        )

        label = (
            f"Rainfall "
            f"{DIRECTIONS.get(direction, direction)}, "
            f"{WHEN.get(period, '')}"
        )

        unit = "mm"

    if feature == "month":
        shown = pd.Timestamp(
            2000,
            int(value),
            1,
        ).strftime("%B")

    elif feature == "rain_anom":
        shown = f"{value * 100:+.0f}%"

    elif unit == "deg":
        shown = f"{value:.1f} deg"

    elif unit:
        shown = f"{value:.0f} {unit}"

    else:
        shown = f"{value:.2f}"

    return label, shown


# =========================================================
# API KEY SECURITY
# =========================================================

def check_key(
    x_api_key: str | None = Header(default=None),
):
    """
    Internal service:
    only the Express backend should call this.
    """

    expected = os.environ.get("ML_API_KEY")

    if expected and x_api_key != expected:
        raise HTTPException(
            status_code=401,
            detail="Invalid API key",
        )


# =========================================================
# FASTAPI APPLICATION
# =========================================================

app = FastAPI(
    title="Surakshit Assam ML Service",
    version=meta["version"],
)


# =========================================================
# RISK CATEGORY
# =========================================================

def category(p: float) -> str:
    """
    Indicative probability bands.
    These are not calibrated risk levels.
    """

    if p < 0.2:
        return "low"

    elif p < 0.4:
        return "moderate"

    elif p < 0.6:
        return "high"

    return "very_high"


# =========================================================
# FEATURE ENGINEERING
# =========================================================

def make_X(rows: pd.DataFrame) -> pd.DataFrame:

    X = rows[
        [f for f in FEATS if f != "rain_anom"]
    ].copy()

    c = rows[
        ["district", "month"]
    ].merge(
        clim,
        on=["district", "month"],
        how="left",
    )["clim"].values

    X["rain_anom"] = (
        rows["rain_mean"].values - c
    ) / c

    return X[FEATS]


# =========================================================
# FLOOD PREDICTION
# =========================================================

def predict_rows(
    rows: pd.DataFrame,
) -> list[dict]:

    X = make_X(rows)

    out = rows[
        ["district", "year", "month"]
    ].copy()

    out["anomaly_probability"] = (
        m_anom.predict_proba(X)[:, 1].round(3)
    )

    out["susceptibility_probability"] = (
        m_susc.predict_proba(X)[:, 1].round(3)
    )

    out["anomaly_category"] = (
        out["anomaly_probability"].map(category)
    )

    out["in_training_period"] = (
        out["year"].between(2017, 2023)
    )

    out["model_version"] = meta["version"]

    return out.to_dict(orient="records")


# =========================================================
# DROUGHT DATA SERIALIZATION
# =========================================================

def drought_records(
    rows: pd.DataFrame,
) -> list[dict]:
    """
    Convert NaN values into JSON-compatible null.
    """

    sub = rows[DROUGHT_COLS]

    return sub.astype(object).where(
        sub.notna(),
        None,
    ).to_dict(orient="records")


# =========================================================
# REQUEST SCHEMAS
# =========================================================

class PredictIn(BaseModel):
    district: str
    year: int
    month: int


class DroughtIn(BaseModel):
    district: str
    year: int = Field(ge=2000, le=2023)
    month: int = Field(ge=1, le=12)


class ExplainIn(BaseModel):
    district: str
    year: int = Field(ge=2000, le=2023)
    month: int = Field(ge=6, le=9)

    target: Literal[
        "anomaly",
        "susceptibility",
    ] = "anomaly"


# =========================================================
# HEALTH CHECK
# =========================================================

@app.get("/health")
def health():

    return {
        "status": "ok",
        "model_version": meta["version"],
        "flood_rows": len(store),
        "drought_rows": len(drought),
    }


# =========================================================
# MODEL METADATA
# =========================================================

@app.get(
    "/ml/meta",
    dependencies=[Depends(check_key)],
)
def get_meta():

    return meta


# =========================================================
# DISTRICT LIST
# =========================================================

@app.get(
    "/ml/districts",
    dependencies=[Depends(check_key)],
)
def districts():

    return sorted(
        store["district"].unique().tolist()
    )


# =========================================================
# FLOOD PREDICTION ENDPOINT
# =========================================================

@app.post(
    "/ml/flood/predict",
    dependencies=[Depends(check_key)],
)
def flood_predict(body: PredictIn):

    rows = store[
        (store.district.str.lower() == body.district.lower())
        & (store.year == body.year)
        & (store.month == body.month)
    ]

    if rows.empty:
        raise HTTPException(
            status_code=404,
            detail=(
                "No data for that district and period "
                "(Jun-Sep, 2000-2023 only)"
            ),
        )

    return predict_rows(rows)[0]


# =========================================================
# FLOOD EXPLAINABILITY ENDPOINT
# =========================================================

@app.post(
    "/ml/flood/explain",
    dependencies=[Depends(check_key)],
)
def flood_explain(body: ExplainIn):

    rows = store[
        (store.district.str.lower() == body.district.lower())
        & (store.year == body.year)
        & (store.month == body.month)
    ]

    if rows.empty:
        raise HTTPException(
            status_code=404,
            detail=(
                "No data for that district and period "
                "(Jun-Sep, 2000-2023 only)"
            ),
        )

    X = make_X(
        rows.reset_index(drop=True)
    )

    model = MODELS_BY_TARGET[body.target]

    # Load SHAP only when required.
    explainer = get_explainer(body.target)

    sv = explainer.shap_values(
        X,
        check_additivity=False,
    )

    # Compatibility with different SHAP versions.
    if isinstance(sv, list):

        vals = np.asarray(sv[1])

    else:

        sv = np.asarray(sv)

        vals = (
            sv[:, :, 1]
            if sv.ndim == 3
            else sv
        )

    row_vals = vals[0]

    base = np.ravel(
        explainer.expected_value
    )

    base = float(
        base[1] if base.size > 1 else base[0]
    )

    prob = float(
        model.predict_proba(X)[0, 1]
    )

    order = np.argsort(
        -np.abs(row_vals)
    )

    contributions = []

    for i in order[:TOP_N]:

        label, shown = describe(
            FEATS[i],
            float(X.iloc[0, i]),
        )

        contributions.append({
            "feature": FEATS[i],
            "label": label,
            "display": shown,
            "shap": round(
                float(row_vals[i]),
                4,
            ),
        })

    rest = order[TOP_N:]

    return {
        "target": body.target,

        "probability": round(
            prob,
            4,
        ),

        "base_value": round(
            base,
            4,
        ),

        "contributions": contributions,

        "other_shap": round(
            float(row_vals[rest].sum()),
            4,
        ),

        "other_count": int(len(rest)),
    }


# =========================================================
# FLOOD MAP ENDPOINT
# =========================================================

@app.get(
    "/ml/flood/map",
    dependencies=[Depends(check_key)],
)
def flood_map(
    year: int = Query(..., ge=2000, le=2023),
    month: int = Query(..., ge=6, le=9),
):

    rows = store[
        (store.year == year)
        & (store.month == month)
    ]

    if rows.empty:
        raise HTTPException(
            status_code=404,
            detail="No data for that period",
        )

    return predict_rows(rows)


# =========================================================
# DROUGHT INDICATORS ENDPOINT
# =========================================================

@app.post(
    "/ml/drought/indicators",
    dependencies=[Depends(check_key)],
)
def drought_indicators(body: DroughtIn):

    rows = drought[
        (drought.district.str.lower() == body.district.lower())
        & (drought.year == body.year)
        & (drought.month == body.month)
    ]

    if rows.empty:
        raise HTTPException(
            status_code=404,
            detail=(
                "No data for that district and period "
                "(2000-2023 only)"
            ),
        )

    return drought_records(rows)[0]


# =========================================================
# DROUGHT MAP ENDPOINT
# =========================================================

@app.get(
    "/ml/drought/map",
    dependencies=[Depends(check_key)],
)
def drought_map(
    year: int = Query(..., ge=2000, le=2023),
    month: int = Query(..., ge=1, le=12),
):

    rows = drought[
        (drought.year == year)
        & (drought.month == month)
    ]

    if rows.empty:
        raise HTTPException(
            status_code=404,
            detail="No data for that period",
        )

    return drought_records(rows)


# =========================================================
# DISTRICT HISTORICAL ANALYSIS
# =========================================================

@app.get(
    "/ml/history",
    dependencies=[Depends(check_key)],
)
def history(district: str):

    name = district.lower()

    f = store[
        store.district.str.lower() == name
    ]

    d = drought[
        drought.district.str.lower() == name
    ]

    if f.empty and d.empty:
        raise HTTPException(
            status_code=404,
            detail="Unknown district",
        )

    flood = (
        predict_rows(
            f.sort_values(
                ["year", "month"]
            ).reset_index(drop=True)
        )
        if not f.empty
        else []
    )

    dr = (
        drought_records(
            d.sort_values(
                ["year", "month"]
            )
        )
        if not d.empty
        else []
    )

    return {
        "district": (
            f.district.iloc[0]
            if not f.empty
            else d.district.iloc[0]
        ),

        "flood": flood,
        "drought": dr,
    }


# =========================================================
# AI ASSISTANT ROUTER
# =========================================================

from app.assistant import router as assistant_router

app.include_router(assistant_router)


# =========================================================
# PDF REPORT ROUTER
# =========================================================

from app.report import router as report_router

app.include_router(report_router)