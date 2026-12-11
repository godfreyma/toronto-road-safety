"""Pipeline step 1: download raw data into data/raw/."""
from pathlib import Path
import requests
import geopandas as gpd

RAW = Path("data/raw")
RAW.mkdir(parents=True, exist_ok=True)

TPS = "https://services.arcgis.com/S9th0jAJ7bqgIRjw/ArcGIS/rest/services"
KSI_URL = f"{TPS}/TOTAL_KSI/FeatureServer/0"
COLLISIONS_URL = f"{TPS}/Traffic_Collisions_Open_Data/FeatureServer/0"
CKAN = "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show"

# Dataset IDs from the Toronto Open Data page URLs (Phase 1, step 5)
CENTRELINE_ID = "toronto-centreline-tcl"
NEIGHBOURHOODS_ID = "neighbourhoods"


def arcgis_count(url, where):
    params = {"where": where, "returnCountOnly": "true", "f": "json"}
    r = requests.get(f"{url}/query", params=params, timeout=60)
    r.raise_for_status()
    return r.json()["count"]


def fetch_arcgis(url, where="1=1", page_size=2000):
    total = arcgis_count(url, where)
    print(f"  {total:,} records to download")
    features, offset = [], 0
    while offset < total:
        params = {"where": where, "outFields": "*", "f": "geojson",
                  "orderByFields": "OBJECTID",
                  "resultOffset": offset, "resultRecordCount": page_size}
        r = requests.get(f"{url}/query", params=params, timeout=120)
        r.raise_for_status()
        batch = r.json().get("features", [])
        if not batch:
            break
        features += batch
        offset += len(batch)
        print(f"  {offset:,} / {total:,}")
    if len(features) < total:
        raise RuntimeError(f"Only got {len(features)} of {total} records. Stopping.")
    return gpd.GeoDataFrame.from_features(features, crs="EPSG:4326")


def fetch_ckan_geojson(package_id, out_path):
    pkg = requests.get(CKAN, params={"id": package_id}, timeout=60).json()["result"]
    files = [r for r in pkg["resources"] if r.get("format", "").lower() == "geojson"]
    files.sort(key=lambda r: "4326" not in r["name"])  # prefer the WGS84 file
    print(f"  downloading {files[0]['name']}")
    with requests.get(files[0]["url"], stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)


def main():
    print("KSI collisions")
    fetch_arcgis(KSI_URL).to_file(RAW / "ksi.gpkg")
    print("All collisions, 2015 onward (this one is big)")
    fetch_arcgis(COLLISIONS_URL, where="OCC_YEAR >= '2015'").to_file(RAW / "collisions.gpkg")
    print("Road centreline")
    fetch_ckan_geojson(CENTRELINE_ID, RAW / "centreline.geojson")
    print("Neighbourhoods")
    fetch_ckan_geojson(NEIGHBOURHOODS_ID, RAW / "neighbourhoods.geojson")
    print("Done.")


if __name__ == "__main__":
    main()