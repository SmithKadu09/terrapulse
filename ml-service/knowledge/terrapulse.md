# Surakshit Assam knowledge base

## What Surakshit Assam is
Surakshit Assam is a decision-support platform that estimates flood and drought conditions for the 33 districts of Assam, India, using free satellite and rainfall data. It is not an official forecasting or warning system. It is an independent project, not affiliated with the Government of Assam, ASDMA or IMD. District boundaries come from one fixed geoBoundaries snapshot, so they may differ from the current administrative map. Data covers 2000 to 2023.

## Flood model
Two Random Forest models estimate flood conditions for each district and month from June to September. One estimates unusual flooding: the chance that this month is unusually flooded for this district. The other estimates structural flood-proneness: how flood-prone the district is in general. Inputs are district rainfall from CHIRPS (this month, 3-month totals, rainfall since 1 June, anomaly against normal), rainfall in the catchments north, east and south of Assam, terrain from SRTM (elevation, relief, slope, share of land below 100 m) and the month. The models were trained on 924 district-months: 33 districts, June to September, 2017 to 2023.

## How flood labels were made
There are no ready flood records by district and month, so labels were derived from Sentinel-1 radar images (VV band, read at about 200 m resolution) from Microsoft Planetary Computer. A pixel counts as water when backscatter is below -14 dB. The dry-season (February) water share for the same district and satellite track is subtracted, which removes rivers and lakes and leaves flood excess. The peak excess in a district-month is the label. A month is flagged as flood when the excess is at least 4.67 percent of the district area. A second label flags months that are at least 1.1 percentage points above the district's own median. These are relative flood indices, not exact flooded hectares, and absolute areas are roughly half of the national flood atlas figures.

## Flood model accuracy
Accuracy was measured by leave-one-year-out validation: train on six years, test on the seventh. For unusual flooding the ROC-AUC is 0.741, against 0.526 for a baseline that only knows each district's flood history. For structural flood-proneness the ROC-AUC is 0.866 against a 0.823 baseline. The unusual-flooding model beat the baseline in 5 of 7 held-out years. It did best in 2019, 2022 and 2023, and worst in 2017 and 2020, where most districts flooded and there was little contrast to rank. With only seven years of labels, differences of about 0.01 are within noise.

## Reading flood results
Flood probabilities are model estimates. For unusual flooding the categories are: low below 20 percent, moderate 20 to 40, high 40 to 60, very high 60 or more. These bands are indicative and not calibrated risk levels. For 2017 to 2023 the model was trained on these months, so the figures are optimistic reconstructions. For 2000 to 2016 there are no satellite flood labels, so the estimates cannot be verified and should be used to compare years, not as facts.

## Check on years before 2017
Applied to 2000 to 2016, the model rates 2002, 2004 and 2007, which the national flood atlas lists among Assam's flood years, above the years next to them, but it misses 2003. This is a plausibility check, not a validation, because no satellite labels exist for those years.

## SHAP explanations
The Why this result panel uses SHAP values to show how much each input pushed the estimate up or down compared with a typical month. It describes how the model used its inputs, not the physical cause of a flood. Related inputs such as this month's rain, 3-month rain and rain since June share credit, so the overall pattern matters more than any single bar.

## Rainfall data
Rainfall comes from CHIRPS version 3.0 monthly data at about 5 km resolution, clipped to Assam and averaged per district for 2000 to 2023. CHIRPS blends satellite estimates with rain gauge data and is free to use.

## Terrain data
Elevation comes from the SRTM 90 m digital elevation model, downloaded through OpenTopography. For each district Surakshit Assam computes mean, minimum and maximum elevation, relief, mean slope and the share of land below 100 m.

## Drought: SPI
The Standardized Precipitation Index (SPI) compares rainfall over the last 1, 3 or 6 months with what is normal for that calendar month in that district. A gamma distribution is fitted per district and calendar month on 2000 to 2023 data, which is 24 years; the WMO suggests 30 or more, so extreme classes are less stable. Classes: extremely dry at -2 or lower, severely dry -2 to -1.5, moderately dry -1.5 to -1, near normal -1 to 1, then moderately wet, very wet and extremely wet on the positive side. SPI-3 in August covers June to August.

## SPI check against reports
2021 is the driest monsoon in the data: the state-mean SPI-3 for June to August is -1.47, and 67 percent of district-months from June to September were at or below -1. IMD figures reported in the press put Assam's 2021 monsoon rainfall 22 percent below normal, and March to May rainfall 40 percent below normal. The wettest monsoons in the data are 2012 and 2017.

## Drought: VCI
The Vegetation Condition Index (VCI) shows how green a district is compared with its own history for the same month. It uses MODIS Terra 500 m NDVI from 16-day composites, keeping only reliable pixels with NDVI of at least 0.1, averaged per district and month. VCI = 100 x (NDVI - lowest) / (highest - lowest) across 2000 to 2023. 0 is the worst that month has looked, 100 the best. Below 10 is extreme vegetation stress, 10 to 20 severe, 20 to 30 moderate, 30 to 40 mild. These class cut-offs are conventional, not calibrated to Assam. Only Terra is used, because Aqua starts in 2002 and mixing sensors would add a break.

## VCI limits
VCI is not available for June to August, because monsoon cloud leaves too few clear pixels (about 17 percent of pixels in July). It agrees only weakly with SPI: a correlation of about 0.17 in the dry season, and slightly negative in the monsoon, for reasons that are not yet understood. Treat VCI as supporting context, with SPI as the main drought signal.

## Combined drought indicator
The combined indicator has four states. Drought alert means SPI-3 is at or below -1 and VCI is below 30 at the same time. Rainfall deficit means SPI-3 is at or below -1 only. Vegetation stress means VCI is below 30 only, which can have causes other than drought. Normal means neither. There were 265 drought alerts in 9,504 district-months (2.8 percent). No drought records were available for validation, so the alert shows two independent satellite signals agreeing, not a confirmed drought.

## Limits to keep in mind
Only seven years of flood labels exist. Resolution is coarse (about 5 km for rain, 200 m for radar), so small floods are missed. River-island districts such as South Salmara-Mankachar and Majuli are hard to measure. Floods in Assam depend heavily on upstream rain, embankments and river behaviour that the model only partly sees. Surakshit Assam does not forecast future floods or droughts. For warnings use official sources: the India Meteorological Department (IMD), the Assam State Disaster Management Authority (ASDMA) and the Central Water Commission (CWC).

## Data sources
CHIRPS v3.0 rainfall (UCSB Climate Hazards Center), SRTM elevation via OpenTopography, Sentinel-1 radar (RTC) and MODIS vegetation data via Microsoft Planetary Computer, and district boundaries from geoBoundaries. All are free and openly available.
## Score calibration
The flood models were trained with class balancing, so their outputs are relative risk scores, not calibrated probabilities. A typical district-month scores about 50 percent even though only about 25 percent of district-months are flagged as flood. Use the scores to compare districts and months with each other, not as the literal chance of a flood.

## How to read the accuracy figures
Validation was leave-one-year-out: in each round one year is held out as the test year and the models are trained only on the other six years. The test year is never part of its own training data, so the accuracy figures are not inflated by seeing the answer. The key comparison is with the baseline, which only knows each district's flood history: unusual flooding scores 0.741 against 0.526, and structural flood-proneness scores 0.866 against 0.823. Accuracy is moderate, not high, and rests on seven years of labels.

## What drought means in Surakshit Assam
In Surakshit Assam a dry or drought-like month means rainfall well below normal for that district and month (SPI-3 at or below -1), optionally together with poor vegetation (VCI below 30). No official drought declarations or crop-loss records were used, so a drought alert is a satellite signal and not a confirmed drought. The 2021 monsoon stands out as the driest in the data, and its rainfall deficit agrees with figures reported from IMD data.
