import pytest
from fastapi.testclient import TestClient

from app.assistant import check_answer, extract_entities
from app.main import app, store

client = TestClient(app)
NAMES = sorted(store["district"].unique().tolist())


@pytest.fixture(autouse=True)
def no_api_key(monkeypatch):
    monkeypatch.delenv("ML_API_KEY", raising=False)


# ---------------------------------------------------------------- service basics
def test_health():
    j = client.get("/health").json()
    assert j["status"] == "ok"
    assert j["flood_rows"] == 3168 and j["drought_rows"] == 9504


def test_api_key_is_enforced_when_configured(monkeypatch):
    monkeypatch.setenv("ML_API_KEY", "secret")
    assert client.get("/ml/districts").status_code == 401
    assert client.get("/ml/districts", headers={"X-API-Key": "wrong"}).status_code == 401
    assert client.get("/ml/districts", headers={"X-API-Key": "secret"}).status_code == 200
    assert client.get("/health").status_code == 200  # health stays open


def test_33_districts():
    assert len(client.get("/ml/districts").json()) == 33


# ---------------------------------------------------------------- flood
def test_flood_known_case():
    r = client.post("/ml/flood/predict", json={"district": "Dibrugarh", "year": 2020, "month": 7})
    assert r.status_code == 200
    j = r.json()
    assert j["anomaly_category"] == "very_high"
    assert 0 <= j["anomaly_probability"] <= 1 and 0 <= j["susceptibility_probability"] <= 1
    assert j["in_training_period"] is True
    assert client.post("/ml/flood/predict", json={"district": "Dibrugarh", "year": 2005, "month": 7}
                       ).json()["in_training_period"] is False


def test_flood_rejects_bad_input():
    assert client.post("/ml/flood/predict", json={"district": "Nowhere", "year": 2020, "month": 7}).status_code == 404
    assert client.post("/ml/flood/predict", json={"district": "Dibrugarh", "year": 2020, "month": 12}).status_code == 404
    assert client.get("/ml/flood/map?year=2020&month=12").status_code == 422


def test_flood_map_covers_every_district():
    rows = client.get("/ml/flood/map?year=2020&month=7").json()
    assert len(rows) == 33
    assert all(0 <= r["anomaly_probability"] <= 1 for r in rows)


def test_hill_district_scores_lower_than_valley_district():
    hill = client.post("/ml/flood/predict", json={"district": "Dima Hasao", "year": 2020, "month": 7}).json()
    valley = client.post("/ml/flood/predict", json={"district": "Dibrugarh", "year": 2020, "month": 7}).json()
    assert hill["susceptibility_probability"] < valley["susceptibility_probability"]


@pytest.mark.parametrize("target", ["anomaly", "susceptibility"])
def test_shap_values_add_up_to_the_prediction(target):
    j = client.post("/ml/flood/explain", json={"district": "Dibrugarh", "year": 2020, "month": 7, "target": target}).json()
    total = j["base_value"] + sum(c["shap"] for c in j["contributions"]) + j["other_shap"]
    assert abs(total - j["probability"]) < 0.002


# ---------------------------------------------------------------- drought
def test_drought_2021_is_dry_and_vci_is_unavailable_in_july():
    j = client.post("/ml/drought/indicators", json={"district": "Dibrugarh", "year": 2021, "month": 7}).json()
    assert j["spi3"] < -1
    assert j["vci_available"] is False and j["vci"] is None


def test_drought_rejects_bad_input():
    assert client.post("/ml/drought/indicators", json={"district": "Dibrugarh", "year": 2021, "month": 13}).status_code == 422
    assert client.post("/ml/drought/indicators", json={"district": "Nowhere", "year": 2021, "month": 7}).status_code == 404


def test_drought_map_and_history():
    assert len(client.get("/ml/drought/map?year=2021&month=7").json()) == 33
    h = client.get("/ml/history?district=Dibrugarh").json()
    assert len(h["flood"]) == 96 and len(h["drought"]) == 288
    assert client.get("/ml/history?district=Nowhere").status_code == 404


# ---------------------------------------------------------------- assistant
def test_entity_extraction():
    d, y, m, out = extract_entities("Why was the flood risk high in Dibrugarh in July 2020?", NAMES)
    assert (d, y, m, out) == (["Dibrugarh"], [2020], [7], [])
    d, y, m, _ = extract_entities("Compare Dhemaji and Jorhat in August 2017", NAMES)
    assert set(d) == {"Dhemaji", "Jorhat"} and y == [2017] and m == [8]
    assert extract_entities("what happened in May 2019 in Jorhat", NAMES)[2] == [5]
    assert extract_entities("It may rain more in 2030", NAMES)[3] == [2030]


def ask(question):
    return client.post("/ml/assistant/query", json={"question": question, "generate": False}).json()


def test_assistant_facts_are_grounded_in_the_data():
    r = ask("Why was the flood risk high in Dibrugarh in July 2020?")
    facts = [s["text"] for s in r["sources"] if s["label"].startswith("F")]
    assert any("81%" in f for f in facts)
    assert any("optimistic" in f for f in facts)
    assert r["retrieval"] in ("embeddings", "keywords")
    assert any("Flood percentages" in c for c in r["caveats"])


def test_assistant_refuses_to_forecast_and_ignores_off_topic_questions():
    r = ask("Will Dibrugarh flood next month?")
    assert any("does not forecast" in s["text"] for s in r["sources"] if s["label"].startswith("F"))
    assert not [s for s in ask("What is the capital of France?")["sources"] if s["label"].startswith("F")]


def test_assistant_adds_validation_figures_for_accuracy_questions():
    r = ask("How accurate is the flood model?")
    text = " ".join(s["text"] for s in r["sources"] if s["label"].startswith("F"))
    assert "0.741" in text and "0.526" in text


def test_answer_check_flags_numbers_missing_from_the_sources():
    res = check_answer("The score was 81% and 99%.", "The score was 81%.", [])
    assert "99" in res["grounding"]["unsupported_numbers"]
    assert "81" not in res["grounding"]["unsupported_numbers"]


# ---------------------------------------------------------------- report
def test_report_is_a_real_pdf():
    r = client.post("/ml/report/district", json={"district": "Dibrugarh", "from_year": 2015, "to_year": 2023})
    assert r.status_code == 200
    assert r.headers["content-type"] == "application/pdf"
    assert r.content.startswith(b"%PDF") and len(r.content) > 20_000
    bad = client.post("/ml/report/district", json={"district": "Dibrugarh", "from_year": 2020, "to_year": 2010})
    assert bad.status_code == 400