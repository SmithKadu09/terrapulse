import sys, time, calendar
from pathlib import Path
import numpy as np, pandas as pd, geopandas as gpd
import rasterio
from rasterio import features
from rasterio.enums import Resampling
import planetary_computer as pc
import pystac_client

BBOX = [89.5, 24.0, 96.2, 28.4]
DECIM = 20                      # read at ~200 m instead of 10 m
OUT = Path(f"../data/s1_stats_{sys.argv[1]}.csv")
LOG = Path(f"../data/s1_done_{sys.argv[1]}.txt")
THRESHOLDS = (-12, -14, -15, -16, -17, -18, -20, -22)


def parse(arg):                 # "2022" | "2017-2023" | "6,7,8,9" | "6-9"
    if "-" in arg:
        a, b = arg.split("-")
        return list(range(int(a), int(b) + 1))
    return [int(x) for x in arg.split(",")]


districts = gpd.read_file("../data/assam_districts.geojson").to_crs("EPSG:4326").reset_index(drop=True)
names = districts["shapeName"].tolist()
area_km2 = (districts.to_crs("EPSG:6933").geometry.area / 1e6).values
crs_cache = {}

done = set()
if OUT.exists():
    done |= set(pd.read_csv(OUT, usecols=["item_id"])["item_id"])
if LOG.exists():
    done |= set(LOG.read_text().split())


def process(item):
    href = pc.sign(item).assets["vv"].href
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
                      GDAL_HTTP_MAX_RETRY="3", GDAL_HTTP_RETRY_DELAY="2"):
        with rasterio.open(href) as src:
            oh, ow = src.height // DECIM, src.width // DECIM
            vv = src.read(1, out_shape=(oh, ow), resampling=Resampling.average)
            transform = src.transform * src.transform.scale(src.width / ow, src.height / oh)
            crs = src.crs

    valid = vv > 0                                  # nodata (-32768) averages out negative
    db = np.full(vv.shape, np.nan, dtype="float32")
    db[valid] = 10 * np.log10(vv[valid])

    key = str(crs)
    if key not in crs_cache:
        crs_cache[key] = districts.to_crs(crs)
    gdf = crs_cache[key]
    labels = features.rasterize(
        ((g, i + 1) for i, g in enumerate(gdf.geometry)),
        out_shape=vv.shape, transform=transform, fill=0, dtype="int16",
    )
    pix_km2 = abs(transform.a * transform.e) / 1e6

    rows = []
    for i, name in enumerate(names):
        m = (labels == i + 1) & valid
        n = int(m.sum())
        if n == 0:
            continue
        d = db[m]
        rows.append({
            "item_id": item.id,
            "date": item.datetime.date().isoformat(),
            "orbit": item.properties.get("sat:orbit_state"),
            "rel_orbit": item.properties.get("sat:relative_orbit"),
            "district": name,
            "district_km2": round(float(area_km2[i]), 1),
            "valid_km2": round(n * pix_km2, 2),
            **{f"water{-t}_km2": round(float((d < t).sum()) * pix_km2, 2) for t in THRESHOLDS},
            "db_median": round(float(np.median(d)), 2),
        })
    return rows


def retry(fn, tries=4, wait=15):
    for k in range(tries):
        try:
            return fn()
        except Exception as e:
            if k == tries - 1:
                raise
            print(f"   network issue ({type(e).__name__}), retry {k+1}/{tries-1} in {wait}s", flush=True)
            time.sleep(wait)


if __name__ == "__main__":
    years, months = parse(sys.argv[1]), parse(sys.argv[2])
    catalog = retry(lambda: pystac_client.Client.open("https://planetarycomputer.microsoft.com/api/stac/v1"))
    failed = 0
    for y in years:
        for mth in months:
            last = calendar.monthrange(y, mth)[1]
            try:
                items = retry(lambda: list(catalog.search(
                    collections=["sentinel-1-rtc"], bbox=BBOX,
                    datetime=f"{y}-{mth:02d}-01/{y}-{mth:02d}-{last}T23:59:59Z",
                ).items()))
            except Exception as e:
                print(f"{y}-{mth:02d}: SEARCH FAILED, rerun later", flush=True)
                failed += 1
                continue
            todo = [it for it in items if it.id not in done]
            print(f"{y}-{mth:02d}: {len(items)} scenes, {len(todo)} to do", flush=True)
            for it in todo:
                t0 = time.time()
                try:
                    rows = retry(lambda: process(it))
                except Exception as e:
                    print("  FAILED", it.id, flush=True)
                    failed += 1
                    continue
                if rows:
                    pd.DataFrame(rows).to_csv(OUT, mode="a", header=not OUT.exists(), index=False)
                with open(LOG, "a") as f:
                    f.write(it.id + "\n")
                done.add(it.id)
                print(f"  ok {it.id[:38]} {time.time()-t0:.0f}s, {len(rows)} districts", flush=True)
    print(f"\nFINISHED. Failures this run: {failed}", flush=True)
    if failed:
        print("Rerun the same command to retry them.")