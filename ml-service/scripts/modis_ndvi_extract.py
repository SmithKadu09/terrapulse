import sys, time
from datetime import date, timedelta
from pathlib import Path

import numpy as np, pandas as pd, geopandas as gpd
import rasterio
from rasterio import features
from rasterio.enums import Resampling
import planetary_computer as pc
import pystac_client

BBOX = [89.5, 24.0, 96.2, 28.4]
DECIM = 4                        # 500 m -> ~2 km, served from the file's built-in overviews
OUT = Path(f"../data/modis_ndvi_{sys.argv[1]}.csv")
LOG = Path(f"../data/modis_done_{sys.argv[1]}.txt")


def parse_years(arg):            # "2023" or "2000-2011"
    if "-" in arg:
        a, b = arg.split("-")
        return list(range(int(a), int(b) + 1))
    return [int(arg)]


districts = gpd.read_file("../data/assam_districts.geojson").to_crs("EPSG:4326").reset_index(drop=True)
names = districts["shapeName"].tolist()
labels_cache = {}

done = set(LOG.read_text().split()) if LOG.exists() else set()


def process(item):
    signed = pc.sign(item)
    tile = item.id.split(".")[2]
    a = item.id.split(".")[1]                        # e.g. A2023209
    start = date(int(a[1:5]), 1, 1) + timedelta(days=int(a[5:8]) - 1)

    def read(key):
            with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
                    GDAL_HTTP_MAX_RETRY="3", GDAL_HTTP_RETRY_DELAY="2",
                    GDAL_HTTP_TIMEOUT="60", GDAL_HTTP_CONNECTTIMEOUT="20"):
                with rasterio.open(signed.assets[key].href) as src:
                    oh, ow = src.height // DECIM, src.width // DECIM
                    arr = src.read(1, out_shape=(oh, ow), resampling=Resampling.nearest)
                    return arr, src.transform * src.transform.scale(src.width / ow, src.height / oh), src.crs

    ndvi, transform, crs = read("500m_16_days_NDVI")
    rel, _, _ = read("500m_16_days_pixel_reliability")

    if tile not in labels_cache:
        gdf = districts.to_crs(crs)
        labels_cache[tile] = features.rasterize(
            ((g, i + 1) for i, g in enumerate(gdf.geometry)),
            out_shape=ndvi.shape, transform=transform, fill=0, dtype="int16",
        )
    labels = labels_cache[tile]

    val = ndvi.astype("float32") * 0.0001
    good = (rel >= 0) & (rel <= 1) & (val >= 0.1)    # reliable pixels, vegetated land (drops water and bare ground)

    rows = []
    for i, name in enumerate(names, start=1):
        m = labels == i
        n_in = int(m.sum())
        if n_in == 0:
            continue
        g = good & m
        rows.append({
            "item_id": item.id, "tile": tile, "comp_start": start.isoformat(),
            "district": name, "n_in": n_in, "n_valid": int(g.sum()),
            "ndvi_sum": round(float(val[g].sum()), 3),
        })
    return rows


def retry(fn, tries=6, wait=20):
    for k in range(tries):
        try:
            return fn()
        except Exception as e:
            if k == tries - 1:
                raise
            delay = min(wait * 2 ** k, 120)
            print(f"   {type(e).__name__}: {str(e)[:150]} | retry {k+1}/{tries-1} in {delay}s", flush=True)
            time.sleep(delay)


if __name__ == "__main__":
    years = parse_years(sys.argv[1])
    catalog = retry(lambda: pystac_client.Client.open("https://planetarycomputer.microsoft.com/api/stac/v1"))
    failed = 0
    for y in years:
        try:
            items = retry(lambda: list(catalog.search(
                collections=["modis-13A1-061"], bbox=BBOX, datetime=f"{y}-01-01/{y}-12-31",
            ).items()))
        except Exception:
            print(f"{y}: SEARCH FAILED, rerun later", flush=True)
            failed += 1
            continue
        items = [it for it in items if it.id.startswith("MOD13A1")]    # Terra only
        todo = [it for it in items if it.id not in done]
        print(f"{y}: {len(items)} Terra items, {len(todo)} to do", flush=True)
        for it in todo:
            t0 = time.time()
            try:
                rows = retry(lambda: process(it))
            except Exception:
                print("  FAILED", it.id, flush=True)
                failed += 1
                continue
            if rows:
                pd.DataFrame(rows).to_csv(OUT, mode="a", header=not OUT.exists(), index=False)
            with open(LOG, "a") as f:
                f.write(it.id + "\n")
            done.add(it.id)
            print(f"  ok {it.id[:30]} {time.time()-t0:.0f}s", flush=True)
    print(f"\nFINISHED. Failures this run: {failed}", flush=True)
    if failed:
        print("Rerun the same command to retry them.")