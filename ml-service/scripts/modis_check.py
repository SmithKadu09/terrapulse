import planetary_computer as pc
import pystac_client
import rasterio

catalog = pystac_client.Client.open(
    "https://planetarycomputer.microsoft.com/api/stac/v1",
    modifier=pc.sign_inplace,
)
bbox = [89.5, 24.0, 96.2, 28.4]

items = []
for period in ("2001-07-01/2001-07-31", "2015-07-01/2015-07-31", "2023-07-01/2023-07-31"):
    items = list(catalog.search(collections=["modis-13A1-061"], bbox=bbox, datetime=period).items())
    print(period, "->", len(items), "items")

if not items:
    raise SystemExit("No items found")

print("sample ids:", [i.id for i in items[:6]])
it = items[0]
print("first item:", it.id, it.datetime)
print("assets:", list(it.assets.keys()))

ndvi_key = next(k for k in it.assets if "NDVI" in k.upper())
with rasterio.open(it.assets[ndvi_key].href) as src:
    print(ndvi_key, "->", src.shape, src.crs.to_string()[:60], "overviews:", src.overviews(1), "nodata:", src.nodata)