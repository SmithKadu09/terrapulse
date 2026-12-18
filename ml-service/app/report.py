import io
import threading
from datetime import date
from xml.sax.saxutils import escape

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Response
from matplotlib.patches import Patch
from matplotlib.ticker import PercentFormatter
from pydantic import BaseModel, Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Image, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.assistant import check_key

router = APIRouter()
_lock = threading.Lock()  # matplotlib's pyplot is not thread-safe

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
GREEN = colors.HexColor("#047857")
GREY = colors.HexColor("#475569")

_ss = getSampleStyleSheet()
H1 = ParagraphStyle("TPH1", parent=_ss["Title"], fontSize=24, leading=28, textColor=GREEN, alignment=0, spaceAfter=2)
H2 = ParagraphStyle("TPH2", parent=_ss["Heading2"], fontSize=14, textColor=GREEN, spaceBefore=14, spaceAfter=6)
BODY = ParagraphStyle("TPBody", parent=_ss["BodyText"], fontSize=9.5, leading=13.5)
SMALL = ParagraphStyle("TPSmall", parent=BODY, fontSize=8, leading=11, textColor=GREY)
BUL = ParagraphStyle("TPBul", parent=BODY, leftIndent=14, bulletIndent=3, spaceAfter=2)
CELL = ParagraphStyle("TPCell", parent=BODY, fontSize=8.5, leading=11)
LABEL = ParagraphStyle("TPLabel", parent=BODY, fontName="Helvetica-Bold")


def bullets(items):
    return [Paragraph(t, BUL, bulletText="-") for t in items]


def tbl(rows, widths):
    data = [[Paragraph(f"<b>{c}</b>" if i == 0 else c, CELL) for c in row] for i, row in enumerate(rows)]
    t = Table(data, colWidths=widths, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#ecfdf5")),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#cbd5e1")),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    return t


# ------------------------------------------------------------------ charts
def png(fig):
    fig.tight_layout()
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=160)
    plt.close(fig)
    buf.seek(0)
    return buf


def image(buf):
    width = 17 * cm
    return Image(buf, width=width, height=width * 2.6 / 7.0)


def clean(ax):
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    ax.tick_params(labelsize=8)


def year_ticks(d, y0, y1):
    step = max(1, int(np.ceil((y1 - y0 + 1) / 8)))
    idx = [i for i, (y, mo) in enumerate(zip(d["year"], d["month"])) if mo == 1 and (y - y0) % step == 0]
    return idx, [str(int(d["year"].iloc[i])) for i in idx]


def chart_flood(yearly):
    fig, ax = plt.subplots(figsize=(7, 2.6))
    ax.bar(yearly.index, yearly["mean"], color=["#059669" if y >= 2017 else "#38bdf8" for y in yearly.index])
    ax.set_ylim(0, 1.18)
    ax.set_yticks([0, 0.25, 0.5, 0.75, 1])
    ax.yaxis.set_major_formatter(PercentFormatter(1.0, decimals=0))
    ax.set_ylabel("Mean score, Jun-Sep", fontsize=8)
    step = max(1, len(yearly) // 12)
    ax.set_xticks(list(yearly.index)[::step])
    ax.legend(handles=[Patch(color="#38bdf8", label="model estimate, not verifiable"),
                       Patch(color="#059669", label="model trained on this period")],
              fontsize=7, loc="upper left", frameon=False, ncol=2)
    clean(ax)
    return png(fig)


def chart_spi(d, y0, y1):
    fig, ax = plt.subplots(figsize=(7, 2.6))
    v = np.nan_to_num(d["spi3"].to_numpy(dtype=float))
    ax.bar(np.arange(len(d)), v, width=1.0, color=["#3b82f6" if t >= 0 else "#dc2626" for t in v])
    for y in (-1, 1):
        ax.axhline(y, ls="--", c="#94a3b8", lw=0.8)
    ax.axhline(0, c="#94a3b8", lw=0.8)
    ax.set_ylim(-3, 3)
    ax.set_ylabel("SPI-3", fontsize=8)
    idx, labels = year_ticks(d, y0, y1)
    ax.set_xticks(idx)
    ax.set_xticklabels(labels)
    clean(ax)
    return png(fig)


def chart_vci(d, y0, y1):
    fig, ax = plt.subplots(figsize=(7, 2.6))
    v = np.where(d["vci_available"].astype(bool), d["vci"].astype(float), np.nan)
    ax.plot(np.arange(len(d)), v, marker="o", ms=2, lw=1, color="#059669")
    ax.axhline(30, ls="--", c="#dc2626", lw=0.8)
    ax.set_ylim(0, 100)
    ax.set_ylabel("VCI (0-100)", fontsize=8)
    idx, labels = year_ticks(d, y0, y1)
    ax.set_xticks(idx)
    ax.set_xticklabels(labels)
    clean(ax)
    return png(fig)


# ------------------------------------------------------------------ document
def make_footer(district, version):
    def footer(canvas, doc):
        canvas.saveState()
        canvas.setFont("Helvetica", 7.5)
        canvas.setFillColor(GREY)
        canvas.drawString(2 * cm, 1.2 * cm,
                          f"Surakshit Assam | {district} | model {version} | analytical estimates, not an official forecast or warning")
        canvas.drawRightString(A4[0] - 2 * cm, 1.2 * cm, f"Page {doc.page}")
        canvas.restoreState()
    return footer


def build_pdf(m, district, y0, y1):
    f = m.store[(m.store.district == district) & m.store.year.between(y0, y1)]
    f = f.sort_values(["year", "month"]).reset_index(drop=True)
    d = m.drought[(m.drought.district == district) & m.drought.year.between(y0, y1)]
    d = d.sort_values(["year", "month"]).reset_index(drop=True)
    flood = pd.DataFrame(m.predict_rows(f))

    yearly = flood.groupby("year").anomaly_probability.agg(mean="mean", peak="max")
    peak_month = flood.loc[flood.groupby("year").anomaly_probability.idxmax()].set_index("year")["month"]
    top = yearly.sort_values("mean", ascending=False).head(5)
    mean_susc = float(flood.susceptibility_probability.mean())

    spi = d[d.spi3.notna()]
    n_dry = int((spi.spi3 <= -1).sum())
    n_alert = int((d.cdi == "drought_alert").sum())
    jja = d[(d.month == 8) & d.spi3.notna()].sort_values("spi3")
    mt = m.meta["metrics"]
    version = m.meta["version"]
    name = escape(district)

    story = [
        Paragraph("Flood and drought report", H1),
        Paragraph(f"<b>{name}</b>, Assam | {y0} to {y1}", ParagraphStyle("TPSub", parent=BODY, fontSize=12, leading=16)),
        Paragraph(f"Generated {date.today():%d %B %Y} by Surakshit Assam, model {version}", SMALL),
        Spacer(1, 10),
        Paragraph(
            f"This report summarises modelled flood and drought indicators for {name} from free satellite and rainfall "
            "data. It is a decision-support summary. It is not an official forecast, warning or drought declaration. "
            "For warnings use the India Meteorological Department (IMD), the Assam State Disaster Management "
            "Authority (ASDMA) and the Central Water Commission (CWC).", BODY),
        Spacer(1, 8),
        tbl([
            ["Key figure", "Value"],
            ["Highest flood-score year", f"{int(top.index[0])} (mean {top['mean'].iloc[0]:.0%} over June-September)"],
            ["Average structural flood-proneness", f"{mean_susc:.0%} (relative score)"],
            ["Driest monsoon (SPI-3, June-August)",
             f"{int(jja.year.iloc[0])} (SPI-3 {jja.spi3.iloc[0]:.2f})" if len(jja) else "n/a"],
            ["Months drier than normal (SPI-3 at or below -1)", f"{n_dry} of {len(spi)}"],
            ["Drought alerts (rainfall deficit with vegetation stress)", str(n_alert)],
        ], [9 * cm, 8 * cm]),

        Paragraph("Flood", H2),
        KeepTogether([
            image(chart_flood(yearly)),
            Paragraph("Mean unusual-flooding score for each year, averaged over June to September. Blue bars are "
                      "model estimates for years before satellite flood labels exist. Green bars are years the model "
                      "was trained on, so they are optimistic.", SMALL),
        ]),
        Spacer(1, 6),
        Paragraph("Years with the highest flood scores", LABEL),
        Spacer(1, 3),
        tbl([["Year", "Mean score", "Peak month", "Basis"]] + [
            [str(int(y)), f"{r['mean']:.0%}", f"{r['peak']:.0%} in {MONTHS[int(peak_month[y]) - 1]}",
             "in training period" if y >= 2017 else "unverified estimate"] for y, r in top.iterrows()
        ], [2.5 * cm, 3.5 * cm, 5 * cm, 6 * cm]),
        Spacer(1, 6),
        *bullets([
            "Flood scores are relative model scores for comparing months and districts. They are not calibrated "
            "probabilities or forecasts.",
            "Satellite flood labels exist only for 2017 to 2023. Scores for earlier years cannot be verified.",
        ]),

        Paragraph("Drought", H2),
        KeepTogether([
            image(chart_spi(d, y0, y1)),
            Paragraph("Standardized Precipitation Index over three months (SPI-3). Blue is wetter than normal and "
                      "red is drier. Dashed lines mark -1 and +1.", SMALL),
        ]),
        Spacer(1, 6),
    ]

    if len(jja):
        story += [
            Paragraph("Driest monsoons (SPI-3, June to August)", LABEL),
            Spacer(1, 3),
            tbl([["Year", "SPI-3", "Reading"]] + [
                [str(int(r.year)), f"{r.spi3:.2f}", str(r.spi3_class).replace("_", " ")]
                for r in jja.head(5).itertuples()
            ], [2.5 * cm, 3.5 * cm, 6 * cm]),
            Spacer(1, 8),
        ]

    story += [
        KeepTogether([
            image(chart_vci(d, y0, y1)),
            Paragraph("Vegetation Condition Index (VCI): 0 is the worst this district has looked in that month "
                      "since 2000 and 100 the best. The dashed line at 30 marks vegetation stress. Gaps are months "
                      "with too much cloud, mainly June to August.", SMALL),
        ]),

        Paragraph("How to read these numbers", H2),
        *bullets([
            "<b>Flood score:</b> 0 to 100 percent. Higher means the model sees conditions more like past flooded months. "
            "Bands: under 20 low, 20 to 40 moderate, 40 to 60 high, 60 or more very high.",
            "<b>SPI-3:</b> rainfall over the last three months compared with normal for that district and month. "
            "Below -1 is drier than normal, below -2 is extremely dry.",
            "<b>VCI:</b> vegetation greenness compared with the same district and month in other years.",
            "<b>Drought alert:</b> SPI-3 at or below -1 and VCI below 30 in the same month. It shows two satellite "
            "signals agreeing, not a confirmed drought.",
        ]),

        Paragraph("How the models were checked", H2),
        Paragraph(
            "The flood models were checked by leaving out one year at a time and predicting it from the other six. "
            f"Unusual-flooding ROC-AUC was {mt['anomaly_roc_auc']} against {mt['anomaly_baseline_roc_auc']} for a "
            f"baseline that only knows each district's flood history. Structural flood-proneness scored "
            f"{mt['susceptibility_roc_auc']} against {mt['susceptibility_baseline_roc_auc']}. Accuracy is moderate "
            "and rests on seven years of labels. The drought indicators are computed directly from rainfall and "
            "vegetation data. Their 2021 rainfall deficit agrees with the 22 percent monsoon shortfall reported "
            "from IMD data, but no drought records were used to validate them.", BODY),

        Paragraph("Limitations", H2),
        *bullets([
            "Only seven years of flood labels exist, and they come from coarse radar maps (about 200 m), so small "
            "floods are missed.",
            "Rainfall is at about 5 km resolution. River-island districts are hard to measure.",
            "Upstream rainfall is summarised for large regions around Assam, not for each river catchment.",
            "SPI is calibrated on 24 years (2000 to 2023). The WMO suggests 30 or more.",
            "VCI is unavailable for June to August because of monsoon cloud, and it agrees only weakly with SPI.",
            "District boundaries come from one fixed snapshot and may differ from the current administrative map.",
            "Surakshit Assam reports estimates for past periods. It does not forecast future floods or droughts.",
        ]),

        Paragraph("Data sources", H2),
        Paragraph("CHIRPS v3.0 rainfall (UCSB Climate Hazards Center). SRTM elevation via OpenTopography. Sentinel-1 radar "
                  "and MODIS Terra vegetation data via Microsoft Planetary Computer. District boundaries from "
                  "geoBoundaries. All sources are free and open.", SMALL),
    ]

    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=2 * cm, rightMargin=2 * cm, topMargin=2 * cm,
                            bottomMargin=2 * cm, title=f"Surakshit Assam report - {district}", author="Surakshit Assam")
    foot = make_footer(district, version)
    doc.build(story, onFirstPage=foot, onLaterPages=foot)
    return buf.getvalue()


class ReportIn(BaseModel):
    district: str
    from_year: int = Field(ge=2000, le=2023)
    to_year: int = Field(ge=2000, le=2023)


@router.post("/ml/report/district", dependencies=[Depends(check_key)])
def district_report(body: ReportIn):
    from app import main as m  # imported late: main imports this module

    if body.to_year < body.from_year:
        raise HTTPException(400, "to_year must not be before from_year")
    names = {n.lower(): n for n in m.store["district"].unique()}
    district = names.get(body.district.lower())
    if not district:
        raise HTTPException(404, "Unknown district")
    with _lock:
        pdf = build_pdf(m, district, body.from_year, body.to_year)
    return Response(content=pdf, media_type="application/pdf")