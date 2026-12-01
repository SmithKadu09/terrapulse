import re, gzip, shutil, sys, requests
from pathlib import Path
from urllib.parse import urljoin
import rasterio
from rasterio.windows import from_bounds

ROOT = "https://data.chc.ucsb.edu/products/CHIRPS/v3.0/monthly/global/tifs/"
OUT = Path("../data/chirps_assam")
OUT.mkdir(parents=True, exist_ok=True)
BOUNDS = (89.5, 24.0, 96.2, 28.4)   # Assam + margin
YEARS = range(2000, 2024)
TIMEOUT = (30, 300)                  # fail fast on connect, allow slow downloads

S = requests.Session()
S.headers["User-Agent"] = "terrapulse-project"

def links(url):
    html = S.get(url, timeout=TIMEOUT).text
    return [urljoin(url, h) for h in re.findall(r'href="([^"?#]+)"', html)]

def crawl(url, depth=3):
    files = []
    for u in links(url):
        if not u.startswith(url) or u == url:
            continue                  # skip parent dir / self
        if u.endswith("/"):
            if depth > 0:
                files += crawl(u, depth - 1)
        else:
            files.append(u)
    return files

print("Crawling", ROOT)
files = crawl(ROOT)
pat = re.compile(r"(\d{4})\.(\d{2})\.tif(\.gz)?$")
cands = {}
for u in files:
    m = pat.search(u)
    if m and int(m[1]) in YEARS:
        cands.setdefault((int(m[1]), int(m[2])), []).append(u)

folders = sorted({u.rsplit("/", 1)[0] for us in cands.values() for u in us})
print("Folders with monthly tifs:", *folders, sep="\n  ")
print("Months found:", len(cands), "(expected 288)")
print("Sample files:", *files[:5], sep="\n  ")

if len(folders) != 1 or any(len(v) != 1 for v in cands.values()):
    print("\nAmbiguous layout - paste this output to Claude, no download started.")
    sys.exit(1)

for (y, m), (url,) in sorted(cands.items()):
    out = OUT / f"chirps_{y}_{m:02d}.tif"
    if out.exists():
        continue
    tmp = OUT / "tmp_download"
    tmp_tif = OUT / "tmp_download.tif"
    try:
        r = S.get(url, stream=True, timeout=TIMEOUT)
        r.raise_for_status()
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)
        src_path = tmp
        if url.endswith(".gz"):
            with gzip.open(tmp, "rb") as fi, open(tmp_tif, "wb") as fo:
                shutil.copyfileobj(fi, fo)
            src_path = tmp_tif
        with rasterio.open(src_path) as src:
            win = from_bounds(*BOUNDS, transform=src.transform).round_offsets().round_lengths()
            data = src.read(1, window=win)
            profile = src.profile.copy()
            profile.update(height=data.shape[0], width=data.shape[1],
                           transform=src.window_transform(win), compress="lzw")
        with rasterio.open(out, "w", **profile) as dst:
            dst.write(data, 1)
        print("done", y, m)
    except Exception as e:
        print("FAILED", y, m, e)
    finally:
        tmp.unlink(missing_ok=True)
        tmp_tif.unlink(missing_ok=True)