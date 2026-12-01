import os, requests
from pathlib import Path

key = os.environ.get("OPENTOPO_KEY")
if not key:
    raise SystemExit("Set OPENTOPO_KEY first (see instructions)")

OUT = Path("../data/srtm")
OUT.mkdir(parents=True, exist_ok=True)

params = {
    "demtype": "SRTMGL3",          # SRTM 90 m
    "south": 24.0, "north": 28.4,
    "west": 89.5, "east": 96.2,
    "outputFormat": "GTiff",
    "API_Key": key,
}
r = requests.get("https://portal.opentopography.org/API/globaldem",
                 params=params, stream=True, timeout=(30, 600))
print("status:", r.status_code)
r.raise_for_status()

out = OUT / "assam_dem.tif"
with open(out, "wb") as f:
    for chunk in r.iter_content(1 << 20):
        f.write(chunk)
print("saved", out, out.stat().st_size // (1024 * 1024), "MB")