# Methodology

This document explains how Surakshit Assam's numbers are produced, and where they are weak.

## 1. Study area and boundaries

Assam's 33 districts come from one geoBoundaries (ADM2) snapshot, selected by keeping districts that lie more than 50% inside the Assam state polygon. Boundary changes after the snapshot are not reflected. All work uses EPSG:4326, with the processing box 89.5-96.2 E, 24.0-28.4 N.

## 2. Rainfall and terrain features

- **Rainfall:** CHIRPS v3.0 monthly GeoTIFFs for 2000-2023, clipped to the box and averaged per district (all pixels touching the district). Features: this month's mean, maximum and spread across the district's pixels; 3-month total; previous month; total for the 3 months before this one; rainfall since 1 June; and the anomaly against that district-month's average (computed excluding the test year during validation).
- **Terrain:** SRTM 90 m. Per district: mean, minimum and standard deviation of elevation, relief, mean slope, and the share of land below 100 m.
- **Upstream rainfall:** mean CHIRPS rainfall over pixels outside Assam in three regions: north (latitude 27.0 or more), east (longitude 94.5 or more) and south (latitude below 26.0 and longitude below 93.0), each as this month, previous month and since 1 June. These are coarse regions, not river catchments.

## 3. Flood labels

No free district-by-month flood record was available, so labels are derived from Sentinel-1 radar (RTC, VV band) obtained through Planetary Computer.

1. Each scene is read at about 200 m (20x coarser than native) and converted to decibels. Pixels below **-14 dB** count as water. Several thresholds from -12 to -22 dB were stored and compared.
2. Scenes from the same satellite pass (same date, track and direction) are merged per district. Only passes covering at least 40% of a district are used.
3. The **February (dry season) water share for the same district and track** is subtracted, which removes permanent rivers, lakes and some radar-shadow false positives. What remains is the flood excess.
4. The peak excess among the 5-6 usable passes in a district-month is its value (June-September, 2017-2023: 924 district-months, from 1,383 scenes).
5. Two binary labels: **flood** (excess of at least 4.67% of the district area, the top quartile) is used for *structural flood-proneness*, and **flood anomaly** (excess at least 1.1 percentage points above the district's own median) is used for *unusual flooding this month*. Both cutoffs were fixed as constants after being inspected once.

**Checks.** The share of flagged district-months is highest in 2017 and 2020 and lowest in 2021 and 2023, peaks in July, and is highest in the Brahmaputra valley (Dibrugarh, Dhemaji, Barpeta, Morigaon). Summed over Assam, flooded area ranks 2017 > 2020 > 2022 > 2019, which are all years in the national flood atlas's top two bands (2019 is slightly below 2018 on one measure, a known discrepancy). Absolute areas are about half of atlas figures, so labels are a relative index. Many hill districts and Kokrajhar have no flagged months despite 4-7 passes per month, so this reflects the terrain, not missing data.

## 4. Flood models and validation

- Random Forest, 300 trees, minimum 5 samples per leaf, balanced class weights. XGBoost was compared and performed within noise.
- **Leave-one-year-out cross-validation**: for each of the 7 years, train on the other 6 and predict it.
- **Baseline:** each district's flood frequency in the other years. It scores 0.823 on the structural label, which shows how much of that target is simply "which district". For the anomaly label, built to remove district identity, it scores 0.526.

| Held-out year | 2017 | 2018 | 2019 | 2020 | 2021 | 2022 | 2023 |
|---|---|---|---|---|---|---|---|
| Anomaly AUC, model | 0.59 | 0.65 | 0.93 | 0.69 | 0.71 | 0.90 | 0.86 |
| Anomaly AUC, baseline | 0.52 | 0.71 | 0.64 | 0.65 | 0.73 | 0.68 | 0.62 |

Overall ROC-AUC: **0.741** (anomaly) and **0.866** (structural). Upstream rainfall features added about +0.01, within noise given seven test years.

**Pre-2017 plausibility check.** Applying the final models to 2000-2016 rates 2002, 2004 and 2007 above neighbouring years and misses 2003. No labels exist for verification.

**Calibration.** Because of class balancing, outputs are relative scores (a typical month is about 50%, whereas about 25% of months are flood). Bands (low under 20%, moderate 20-40%, high 40-60%, very high 60%+) are visual aids.

**Explanations.** SHAP values from the Random Forests (TreeExplainer) are shown as points added to or removed from a typical month's score. The additivity of SHAP values plus the base value to the predicted score is tested automatically. Correlated rainfall features share credit, and the largest drivers can be rainfall in distant regions, so explanations describe the model's behaviour and not physical causes.

## 5. Drought indicators

Drought is computed, not learned, because no drought labels were available.

- **SPI (1, 3, 6 months):** rolling rainfall totals, a gamma distribution fitted per district and calendar month on 2000-2023, then transformed to a standard normal. Zeros are handled as a mixed distribution. Output has mean 0 and standard deviation 1 with about 16% of values on each side of 1. The record is 24 years, below the 30 or more usually recommended. WMO classes: extremely dry at -2 or lower, severely dry to -1.5, moderately dry to -1, near normal to +1, then moderately wet, very wet, extremely wet.
- **Check against reports:** 2021 is the driest monsoon in the data (state-mean SPI-3 for June-August of -1.47, with 67% of district-months from June to September at or below -1). IMD figures reported in the press give Assam a 22% monsoon deficit in 2021 and a 40% March-May deficit. Four of the six districts with the lowest July 2021 SPI-3 are on a published list of rainfall-deficient districts. The 2012 and 2017 monsoons are the wettest.
- **VCI:** MODIS Terra MOD13A1 500 m NDVI (16-day composites, read at about 2 km). Pixels need a reliability flag of 0 or 1 and NDVI of at least 0.1, which removes water and bare ground. Composites are assigned to the month of their midpoint, months with under 20% usable pixels are dropped, and VCI = 100 x (NDVI - minimum) / (maximum - minimum) over 2000-2023 for the same district and calendar month. Classes below 10, 20, 30 and 40 mean extreme, severe, moderate and mild stress (conventional cutoffs). Only Terra is used because Aqua starts in 2002.
- **Limits:** monsoon cloud leaves about 17% usable pixels in July, so VCI is treated as unavailable for June-August (and in 28% of Septembers). VCI correlates only weakly with SPI (about 0.17 in the dry season, slightly negative in the monsoon). The cause of the negative correlation is not established.
- **Combined indicator:** *drought alert* means SPI-3 at or below -1 and VCI below 30 in the same month; *rainfall deficit* means SPI-3 at or below -1 only; *vegetation stress* means VCI below 30 only; otherwise *normal*. There are 265 alerts in 9,504 district-months (2.8%). Nothing validates the alert against actual drought records.

## 6. AI analyst

A question is parsed for districts, years and months. Code looks up the matching figures (flood scores, SHAP drivers, drought indicators, validation metrics) and retrieves the 3 most relevant sections of a written knowledge base using embeddings (`nomic-embed-text`, with a keyword fallback). A local model (`llama3.2:3b` through Ollama) writes an explanation from those sources only. The system adds guard rails that do not depend on the model:

- Facts and caveats are produced by code and shown separately from the model's text.
- Every number in the answer is checked against the numbers in its sources, and unmatched ones are flagged.
- Forecast questions get a fixed statement that Surakshit Assam does not forecast and a pointer to IMD, ASDMA and CWC. Off-topic questions find no data and say so.

A small model still sometimes reasons badly around correct numbers, so the facts come first and the generated text is labelled. On a CPU-only 16 GB laptop, an answer takes about 30-50 seconds, so the request runs as a background job.

## 7. Reports

PDFs are built with ReportLab and matplotlib: key figures, yearly flood chart, SPI-3 and VCI charts, tables, how to read the numbers, validation, limitations and sources.

## Reproducing the pipeline

Environment: `conda env create -f ml-service/environment.yml`. Run from `ml-service/scripts` unless noted. Timings are from a 16 GB laptop.

| Step | Command or notebook | Time |
|---|---|---|
| 1. Boundaries | notebook `01_boundaries` (needs geoBoundaries ADM1 and ADM2 GeoJSON in `ml-service/data/`) | minutes |
| 2. Rainfall | `python download_chirps.py` | 20-40 min |
| 3. Terrain | `python download_dem.py` (needs an OpenTopography API key in `OPENTOPO_KEY`) | minutes |
| 4. Radar | `python s1_flood_extent.py 2017-2018 2,6,7,8,9`, then `2019-2020` and `2021-2023` (resumable) | 2-3 h |
| 5. Vegetation | `python modis_ndvi_extract.py 2000-2011`, `2012-2022` and `2023` (resumable) | 1-2 h |
| 6. Features | notebooks `03_rain_features`, `04_elevation_features` | minutes |
| 7. Labels | notebooks `05_s1_check`, `06_flood_labels` | minutes |
| 8. Models | notebook `07_model_v1` (writes `ml-service/models/`) | minutes |
| 9. Drought | notebooks `08_drought_spi`, `09_drought_vci` | minutes |

## Known gaps and next steps

- Per-district upstream catchments instead of three large regions.
- Probability calibration, with more years of labels from earlier Sentinel-1 or optical sources.
- Deforestation and land-degradation modules (planned in the original scope, not implemented).
- Streaming answers from the analyst, and a larger model if GPU hardware is available.