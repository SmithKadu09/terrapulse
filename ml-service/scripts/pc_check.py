import planetary_computer as pc
import pystac_client
import rasterio

catalog = pystac_client.Client.open(
    "https://planetarycomputer.microsoft.com/api/stac/v1",
    modifier=pc.sign_inplace,
)

search = catalog.search(
    collections=["sentinel-1-rtc"],
    bbox=[89.5, 24.0, 96.2, 28.4],
    datetime="2022-06-01/2022-06-30",
)
items = list(search.items())
print("Sentinel-1 RTC scenes over Assam, June 2022:", len(items))

if items:
    it = items[0]
    print("first scene:", it.id, it.datetime)
    print("assets:", list(it.assets.keys()))
    try:
        with rasterio.open(it.assets["vv"].href) as src:
            print("read OK:", src.shape, src.crs)
    except Exception as e:
        print("READ FAILED:", e)