import calendar
from contextvars import ContextVar
import os
import re
import time
from pathlib import Path

import numpy as np
import pandas as pd
import requests
from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

OLLAMA = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")
LLM = os.environ.get("TERRAPULSE_LLM", "llama3.2:3b")
LLM_OFF = LLM.strip().lower() in ("off", "none", "disabled")
_chat_stats = ContextVar("assistant_chat_stats", default=None)
EMBED = os.environ.get("TERRAPULSE_EMBED", "nomic-embed-text")
KB_FILE = Path(__file__).resolve().parents[1] / "knowledge" / "terrapulse.md"
K_CHUNKS = int(os.environ.get("TERRAPULSE_K", "3"))
MAX_CHARS = int(os.environ.get("TERRAPULSE_MAX_CHARS", "900"))
NUM_PREDICT = int(os.environ.get("TERRAPULSE_NUM_PREDICT", "250"))
MODELS_OK = {"llama3.2:3b", "phi4-mini", "qwen3:4b", "gemma3:4b"}

MONTH_NAMES = {n.lower(): i for i, n in enumerate(calendar.month_name) if n and n != "May"}
MONTH_NAMES.update({"jan": 1, "feb": 2, "mar": 3, "apr": 4, "jun": 6, "jul": 7,
                    "aug": 8, "sep": 9, "sept": 9, "oct": 10, "nov": 11, "dec": 12})
MONTH_RE = re.compile(r"\b(" + "|".join(sorted(MONTH_NAMES, key=len, reverse=True)) + r")\b")
MONTH_LABEL = list(calendar.month_name)

SYSTEM = (
    "You are the Surakshit Assam analyst, an assistant for a flood and drought monitoring platform covering Assam, India. "
    "Answer ONLY from the CONTEXT blocks you are given. Cite the block labels in square brackets, for example [F1] or [K2]. "
    "If the context does not contain the answer, say you do not have that information. Never invent numbers. "
    "Surakshit Assam does not forecast: if asked about the future, say it reports modelled estimates for past periods and point to "
    "official sources (IMD, ASDMA, CWC). Repeat any caveat the context mentions, such as the period being in the model's "
    "training data, no satellite labels before 2017, or vegetation data being unavailable. When asked why, say that the drivers show how the model used its inputs, not the physical cause. Treat flood percentages as model scores, not calibrated chances. Quote numbers exactly as written in the context and never add facts, causes or caveats that are not in it. Never call a period a drought year or a flood year: say it had a rainfall deficit, or high model scores. In lists of drivers, points with a plus raise the estimate and points with a minus lower it. State the category word (low, moderate, high, very high) when it is in the context. For questions about accuracy, always give the baseline figures next to the model figures. Do not speculate about causes, do not mention information that is missing from the context, and never invent thresholds or definitions. For why-questions, list the drivers from the context and stop. Be concise: 3 to 6 sentences."
)


def check_key(x_api_key: str | None = Header(default=None)):
    expected = os.environ.get("ML_API_KEY")
    if expected and x_api_key != expected:
        raise HTTPException(status_code=401, detail="Invalid API key")


# ---------------------------------------------------------------- knowledge base
def load_kb():
    if not KB_FILE.exists():
        return []
    chunks = []
    for part in re.split(r"\n(?=## )", KB_FILE.read_text(encoding="utf-8")):
        part = part.strip()
        if not part.startswith("## "):
            continue
        title, _, body = part.partition("\n")
        chunks.append({"title": title[3:].strip(), "text": body.strip()})
    return chunks


KB = load_kb()
_kb_vecs = None

STOP = set("the a an of in on for to is are was were what why how which and or with this that it by from do does did "
           "can you me tell about".split())


def tokens(s):
    return {w for w in re.findall(r"[a-z0-9]+", s.lower()) if w not in STOP and len(w) > 2}


def embed(texts):
    r = requests.post(f"{OLLAMA}/api/embed", json={"model": EMBED, "input": texts}, timeout=(5, 120))
    r.raise_for_status()
    v = np.array(r.json()["embeddings"], dtype="float32")
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def retrieve(question, k=K_CHUNKS):
    global _kb_vecs
    if not KB:
        return [], "none"
    try:
        if LLM_OFF:
            raise RuntimeError("Embeddings disabled in cloud mode")
        if _kb_vecs is None:
            _kb_vecs = embed([c["title"] + "\n" + c["text"] for c in KB])
        sims = _kb_vecs @ embed([question])[0]
        mode = "embeddings"
    except Exception:  # embedding model missing or Ollama down: fall back to keyword overlap
        q = tokens(question)
        sims = np.array([len(q & tokens(c["title"] + " " + c["text"])) / (1 + 0.02 * len(c["text"].split()))
                         for c in KB])
        mode = "keywords"
    return [KB[i] for i in np.argsort(-sims)[:k]], mode


# ---------------------------------------------------------------- question parsing
def extract_entities(question, names):
    q = question.lower()
    districts = []
    for name in sorted(names, key=len, reverse=True):
        pat = r"\b" + re.escape(name.lower()) + r"\b"
        if re.search(pat, q):
            districts.append(name)
            q = re.sub(pat, " ", q)
        if len(districts) == 3:
            break

    all_years = []
    for y in re.findall(r"\b(20[0-9][0-9])\b", question):
        if int(y) not in all_years:
            all_years.append(int(y))
    years = [y for y in all_years if 2000 <= y <= 2023][:2]
    outside = [y for y in all_years if not 2000 <= y <= 2023]

    ql = question.lower()
    months = sorted({MONTH_NAMES[w] for w in MONTH_RE.findall(ql)})
    if re.search(r"\b(in|of|during|for|since|until)\s+may\b|\bmay\s+20[0-9][0-9]", ql):
        months = sorted(set(months) | {5})
    return districts, years, months[:2], outside


# ---------------------------------------------------------------- live data lookups
def fv(v, d=2):
    return "n/a" if v is None else f"{v:.{d}f}"


def flood_point(m, district, year, month):
    rows = m.store[(m.store.district.str.lower() == district.lower())
                   & (m.store.year == year) & (m.store.month == month)]
    return m.predict_rows(rows.reset_index(drop=True))[0] if not rows.empty else None


def drought_point(m, district, year, month):
    rows = m.drought[(m.drought.district.str.lower() == district.lower())
                     & (m.drought.year == year) & (m.drought.month == month)]
    return m.drought_records(rows)[0] if not rows.empty else None


def fmt_flood(p):
    note = ("the model was trained on this period, so the figure is optimistic" if p["in_training_period"]
            else "no satellite flood labels exist for this period, so the estimate cannot be verified")
    return (f"{p['district']}, {MONTH_LABEL[p['month']]} {p['year']}: estimated probability of unusual flooding "
            f"{p['anomaly_probability']:.0%} ({p['anomaly_category'].replace('_', ' ')}); structural flood-proneness "
            f"{p['susceptibility_probability']:.0%}. Caveat: {note}.")


def fmt_drought(d):
    cls = (d["spi3_class"] or "n/a").replace("_", " ")
    veg = (f"VCI {d['vci']:.0f} out of 100 ({d['vci_class']} vegetation stress)"
           if d["vci_available"] and d["vci"] is not None
           else "vegetation condition (VCI) is unavailable for this month, mainly because of monsoon cloud cover")
    return (f"{d['district']}, {MONTH_LABEL[d['month']]} {d['year']} drought indicators: SPI-1 {fv(d['spi1'])}, "
            f"SPI-3 {fv(d['spi3'])} ({cls}), SPI-6 {fv(d['spi6'])}; {veg}; combined indicator: "
            f"{(d['cdi'] or 'n/a').replace('_', ' ')}.")


def shap_text(m, district, year, month):
    if not 6 <= month <= 9:
        return None
    try:
        e = m.flood_explain(m.ExplainIn(district=district, year=year, month=month, target="anomaly"))
    except Exception:
        return None
    parts = [f"{c['label']} ({c['display']}) {c['shap'] * 100:+.1f} points" for c in e["contributions"][:5]]
    return (f"{district}, {MONTH_LABEL[month]} {year}: main inputs behind the {e['probability']:.0%} unusual-flooding "
            f"estimate (a typical month scores {e['base_value']:.0%}): " + "; ".join(parts) +
            ". This is how the model used its inputs, not proof of physical cause.")


def district_summary(m, district):
    f = m.store[m.store.district.str.lower() == district.lower()].sort_values(["year", "month"]).reset_index(drop=True)
    d = m.drought[m.drought.district.str.lower() == district.lower()]
    lines = []
    if not f.empty:
        recs = pd.DataFrame(m.predict_rows(f))
        top = recs.groupby("year").anomaly_probability.mean().sort_values(ascending=False).head(3)
        lines.append("highest mean June-September unusual-flooding estimates: "
                     + ", ".join(f"{y} ({v:.0%})" for y, v in top.items()) + " (2017-2023 values are in-sample)")
        lines.append(f"average structural flood-proneness {recs.susceptibility_probability.mean():.0%}")
    if not d.empty:
        aug = d[(d.month == 8) & d.spi3.notna()].sort_values("spi3").head(3)
        lines.append("driest monsoons by SPI-3 for June-August: "
                     + ", ".join(f"{int(r.year)} ({r.spi3:.2f})" for r in aug.itertuples()))
        lines.append(f"drought alerts (rainfall deficit with vegetation stress): {int((d.cdi == 'drought_alert').sum())} "
                     f"of {len(d)} months")
    return f"{district} overview, 2000-2023: " + "; ".join(lines) + "." if lines else None


def year_summary(m, district, year):
    f = m.store[(m.store.district.str.lower() == district.lower()) & (m.store.year == year)]
    d = m.drought[(m.drought.district.str.lower() == district.lower()) & (m.drought.year == year)]
    lines = []
    if not f.empty:
        recs = pd.DataFrame(m.predict_rows(f.reset_index(drop=True)))
        peak = recs.loc[recs.anomaly_probability.idxmax()]
        lines.append(f"mean June-September unusual-flooding estimate {recs.anomaly_probability.mean():.0%}, peak "
                     f"{peak.anomaly_probability:.0%} in {MONTH_LABEL[int(peak.month)]}"
                     + (" (in-sample: the model trained on this year)" if year >= 2017
                        else " (no satellite labels exist to verify this year)"))
    if not d.empty:
        aug = d[(d.month == 8) & d.spi3.notna()]
        if not aug.empty:
            lines.append(f"SPI-3 for June-August {aug.spi3.iloc[0]:.2f}")
        lines.append(f"{int((d.spi3 <= -1).sum())} of 12 months with SPI-3 at or below -1 (drier than normal)")
    return f"{district} in {year}: " + "; ".join(lines) + "." if lines else None


def state_point(m, year, month):
    lines = []
    if 6 <= month <= 9:
        rows = m.store[(m.store.year == year) & (m.store.month == month)]
        if not rows.empty:
            recs = sorted(m.predict_rows(rows.reset_index(drop=True)), key=lambda r: -r["anomaly_probability"])[:5]
            lines.append("highest unusual-flooding estimates: "
                         + ", ".join(f"{r['district']} {r['anomaly_probability']:.0%}" for r in recs))
    d = m.drought[(m.drought.year == year) & (m.drought.month == month) & m.drought.spi3.notna()]
    if not d.empty:
        dry = d.nsmallest(5, "spi3")
        lines.append("driest districts by SPI-3: " + ", ".join(f"{r.district} {r.spi3:.2f}" for r in dry.itertuples()))
    return f"Assam, {MONTH_LABEL[month]} {year}: " + "; ".join(lines) + "." if lines else None


def state_year(m, year):
    d = m.drought[(m.drought.year == year) & (m.drought.month.between(6, 9)) & m.drought.spi3.notna()]
    aug = m.drought[(m.drought.year == year) & (m.drought.month == 8) & m.drought.spi3.notna()]
    if d.empty or aug.empty:
        return None
    return (f"Assam in {year}: state-mean SPI-3 for June-August {aug.spi3.mean():.2f}; "
            f"{(d.spi3 <= -1).mean():.0%} of district-months from June to September had SPI-3 at or below -1 "
            f"(drier than normal).")


def build_facts(m, districts, years, months, question, outside):
    ql = question.lower()
    why = any(w in ql for w in ("why", "driver", "reason", "cause", "explain", "factor", "contribut"))
    facts = []

    def add(t):
        if t and len(facts) < 6:
            facts.append(t)

    if outside:
        add(f"Surakshit Assam covers 2000 to 2023 only, so there is no data for {', '.join(map(str, outside))}.")
    if re.search(r"\b(will|tomorrow|next (week|month|year)|forecast|predict|going to)\b", ql):
        add("Surakshit Assam does not forecast future floods or droughts. It reports modelled estimates for past periods. "
            "For warnings use IMD, ASDMA and CWC.")

    if re.search(r"accura|validat|\bauc\b|perform|reliab|how good|trust", ql):
        mt = m.meta["metrics"]
        add(f"Flood model validation (train on six years, test on the seventh): unusual flooding ROC-AUC {mt['anomaly_roc_auc']} versus {mt['anomaly_baseline_roc_auc']} for a baseline that only knows each district's flood history; structural flood-proneness {mt['susceptibility_roc_auc']} versus {mt['susceptibility_baseline_roc_auc']}.")
    if districts:
        for d in districts[:2]:
            if years and months:
                for y in years:
                    for mo in months:
                        fp = flood_point(m, d, y, mo) if 6 <= mo <= 9 else None
                        add(fmt_flood(fp) if fp else None)
                        if fp and why:
                            add(shap_text(m, d, y, mo))
                        dp = drought_point(m, d, y, mo)
                        add(fmt_drought(dp) if dp else None)
            elif years:
                for y in years:
                    add(year_summary(m, d, y))
            else:
                add(district_summary(m, d))
    elif years and months:
        add(state_point(m, years[0], months[0]))
    elif years:
        add(state_year(m, years[0]))
    # Statewide rankings require an explicit period; never invent a date.
    if not districts and not years and not months and not outside:
        if re.search(r"\b(highest|most|top|worst|risk|prone|proneness|rank|ranking|districts)\b", ql):
            if re.search(r"flood|flooding", ql):
                rows = m.store.reset_index(drop=True)
                if not rows.empty:
                    recs = pd.DataFrame(m.predict_rows(rows))
                    col = "susceptibility_probability" if re.search(r"prone|susceptib|structural", ql) else "anomaly_probability"
                    top = recs.groupby("district")[col].mean().sort_values(ascending=False).head(5)
                    add("Across available June-September records (2000-2023), highest mean "
                        + ("structural flood-proneness scores: " if col == "susceptibility_probability" else "unusual-flooding scores: ")
                        + ", ".join(f"{name} {value:.0%}" for name, value in top.items())
                        + ". These are model scores, not forecasts; 2017-2023 is in-sample.")
            if re.search(r"drought|dry|rainfall deficit", ql):
                rows = m.drought[m.drought.spi3.notna()]
                if not rows.empty:
                    top = rows.groupby("district").spi3.mean().sort_values().head(5)
                    add("Across available records, districts with lowest mean SPI-3: "
                        + ", ".join(f"{name} {value:.2f}" for name, value in top.items())
                        + ". Lower SPI-3 indicates drier conditions; this is not an official drought declaration.")
    return facts


def offline_answer(facts, chunks):
    if facts:
        return "Based on the available Surakshit Assam data:\n\n" + "\n\n".join(
            f"{fact} [F{i + 1}]" for i, fact in enumerate(facts)
        )
    if chunks:
        return ("No matching data lookup was found for this question. "
                "The following knowledge-base section may help:\n\n"
                + f"{chunks[0]['title']}: {chunks[0]['text'][:MAX_CHARS]} [K1]"
                + "\n\nFor district-specific results, include a district and a year or month.")
    return "No matching data was found. Please specify a district and a period between 2000 and 2023."


# ---------------------------------------------------------------- language model
def chat(context, question, model=None):
    if LLM_OFF:
        _chat_stats.set(None)
        return "The language model is disabled."
    prompt = (f"CONTEXT\n{context}\n\nQUESTION\n{question}\n\n"
              "Answer in 3 to 6 sentences using only the context, and cite block labels like [F1] or [K2].")
    try:
        r = requests.post(f"{OLLAMA}/api/chat", json={
            "model": model or LLM, "stream": False, "keep_alive": "30m",
            "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
            "options": {"temperature": 0.1, "num_ctx": 4096, "num_predict": NUM_PREDICT},
        }, timeout=(5, 300))
    except requests.exceptions.ConnectionError:
        raise HTTPException(503, "The language model is not running. Start Ollama and try again.")
    except requests.exceptions.Timeout:
        raise HTTPException(504, "The language model took too long to answer.")
    except requests.RequestException as e:
        raise HTTPException(502, f"Language model error: {e}")
    if r.status_code == 404:
        raise HTTPException(503, f"Model '{model or LLM}' is not installed. Run: ollama pull {model or LLM}")
    if not r.ok:
        raise HTTPException(502, f"Language model error ({r.status_code})")
    j = r.json()
    _chat_stats.set({
        "prompt_tokens": j.get("prompt_eval_count"),
        "answer_tokens": j.get("eval_count"),
        "prompt_seconds": round(j.get("prompt_eval_duration", 0) / 1e9, 1),
        "answer_seconds": round(j.get("eval_duration", 0) / 1e9, 1),
    })
    return j["message"]["content"].strip()


NUM = re.compile(r"\d+(?:\.\d+)?")


def check_answer(answer, context, sources):
    """Flag numbers the answer used that are not in its sources, and add caveats derived from the facts."""
    strip = lambda s: re.sub(r"\[[FK]\d+\]", " ", s)
    known = set(NUM.findall(strip(context)))
    for n in list(known):
        v = float(n)
        if 0 < v < 1:  # 0.741 may be written as 74.1% or 74%
            known.add(f"{v * 100:g}")
            known.add(str(round(v * 100)))
    unsupported = sorted({n for n in NUM.findall(strip(answer))
                          if n not in known and not (n.isdigit() and int(n) <= 12)})

    facts = " ".join(s["text"] for s in sources if s["label"].startswith("F")).lower()
    caveats = []
    if "unusual flooding" in facts or "flood-proneness" in facts:
        caveats.append("Flood percentages are relative model scores, not calibrated probabilities or forecasts.")
    if "optimistic" in facts or "in-sample" in facts:
        caveats.append("Periods from 2017 to 2023 were used to train the flood model, so results for them are optimistic reconstructions.")
    if "cannot be verified" in facts or "no satellite flood labels" in facts:
        caveats.append("Before 2017 there are no satellite flood labels, so estimates for those years cannot be verified.")
    if "unavailable for this month" in facts:
        caveats.append("Vegetation condition (VCI) is unavailable for June to August because of monsoon cloud cover.")
    if "spi" in facts:
        caveats.append("Drought figures are computed rainfall and vegetation indicators, not official drought declarations.")
    caveats.append("Analytical estimates for decision support. For warnings use IMD, ASDMA and CWC.")
    return {"grounding": {"unsupported_numbers": unsupported}, "caveats": caveats}


class AskIn(BaseModel):
    question: str = Field(min_length=3, max_length=500)
    generate: bool = True
    model: str | None = Field(default=None, max_length=60)


@router.post("/ml/assistant/query", dependencies=[Depends(check_key)])
def query(body: AskIn):
    from app import main as m  # imported late: main imports this module

    t0 = time.perf_counter()
    names = sorted(m.store["district"].unique().tolist())
    districts, years, months, outside = extract_entities(body.question, names)
    facts = build_facts(m, districts, years, months, body.question, outside)
    if body.model and body.model not in MODELS_OK:
        raise HTTPException(400, "Unknown model")
    chunks, mode = retrieve(body.question)

    sources = [{"label": f"F{i + 1}", "title": "Data lookup", "text": t} for i, t in enumerate(facts)]
    sources += [{"label": f"K{i + 1}", "title": c["title"], "text": c["text"]} for i, c in enumerate(chunks)]

    result = {
        "entities": {"districts": districts, "years": years, "months": months},
        "retrieval": mode,
        "model": "data-only" if LLM_OFF else (body.model or LLM),
        "sources": sources,
        "answer": None,
    }
    if body.generate:
        context = "\n\n".join(
            f"[{s['label']}] {s['title']}: {s['text'][:MAX_CHARS]}" if s["label"].startswith("K")
            else f"[{s['label']}] {s['text']}"
            for s in sources
        )
        _chat_stats.set(None)
        result["answer"] = offline_answer(facts, chunks) if LLM_OFF else chat(context, body.question, body.model)
        result["stats"] = _chat_stats.get()
        result.update(check_answer(result["answer"], context, sources))
    if not body.generate:
        result.update(check_answer("", "", sources))
    result["seconds"] = round(time.perf_counter() - t0, 1)
    return result