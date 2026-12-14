"""Pipeline step 1: download raw data into data/raw/ and record source dates."""
import json
from datetime import datetime, timezone
from pathlib import Path
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
import geopandas as gpd

RAW = Path("data/raw")
RAW.mkdir(parents=True, exist_ok=True)
OUT = Path("docs/data")
OUT.mkdir(parents=True, exist_ok=True)

TPS = "https://services.arcgis.com/S9th0jAJ7bqgIRjw/ArcGIS/rest/services"
KSI_URL = f"{TPS}/TOTAL_KSI/FeatureServer/0"
COLLISIONS_URL = f"{TPS}/Traffic_Collisions_Open_Data/FeatureServer/0"
CKAN = "https://ckan0.cf.opendata.inter.prod-toronto.ca/api/3/action/package_show"

# Dataset IDs from the Toronto Open Data page URLs
CENTRELINE_ID = "toronto-centreline-tcl"
NEIGHBOURHOODS_ID = "neighbourhoods"
RED_LIGHT_CAMERAS_ID = "red-light-cameras"   # only used for its "last refreshed" date
RLC_DOWNLOADED = None   # the date you downloaded data/vz_sites.geojson by hand, e.g. "2026-12-10"

# One shared connection that retries a few times on network blips and server errors,
# so one bad request out of hundreds doesn't fail the whole monthly run.
HTTP = requests.Session()
HTTP.mount("https://", HTTPAdapter(max_retries=Retry(
    total=5, backoff_factor=2, status_forcelist=[429, 500, 502, 503, 504], allowed_methods=["GET"])))


def arcgis_count(url, where):
    params = {"where": where, "returnCountOnly": "true", "f": "json"}
    r = HTTP.get(f"{url}/query", params=params, timeout=60)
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
        r = HTTP.get(f"{url}/query", params=params, timeout=120)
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
    resp = HTTP.get(CKAN, params={"id": package_id}, timeout=60)
    resp.raise_for_status()
    pkg = resp.json()["result"]
    files = [r for r in pkg["resources"] if (r.get("format") or "").lower() == "geojson"]
    if not files:
        raise RuntimeError(f"No GeoJSON file found in the '{package_id}' dataset. Stopping.")
    files.sort(key=lambda r: "4326" not in r["name"])  # prefer the WGS84 file
    print(f"  downloading {files[0]['name']}")
    with HTTP.get(files[0]["url"], stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(out_path, "wb") as f:
            for chunk in r.iter_content(1 << 20):
                f.write(chunk)


# ---------- source dates for the map's Data tab ----------
def arcgis_last_updated(url):
    """Date the Toronto Police layer was last edited, or None."""
    try:
        info = HTTP.get(url, params={"f": "json"}, timeout=60).json()
        edit = info.get("editingInfo") or {}
        ms = edit.get("dataLastEditDate") or edit.get("lastEditDate")
        return datetime.fromtimestamp(ms / 1000, timezone.utc).date().isoformat() if ms else None
    except Exception:
        return None


def ckan_last_updated(package_id):
    """Date the Toronto Open Data dataset was last refreshed, or None."""
    try:
        pkg = HTTP.get(CKAN, params={"id": package_id}, timeout=60).json()["result"]
        value = pkg.get("last_refreshed") or pkg.get("metadata_modified") or ""
        return value[:10] or None
    except Exception:
        return None


def write_sources():
    pulled = datetime.now(timezone.utc).date().isoformat()
    sources = [
        {"name": "Killed or seriously injured collisions (Toronto Police)",
         "source_updated": arcgis_last_updated(KSI_URL), "pulled": pulled},
        {"name": "All reported collisions (Toronto Police)",
         "source_updated": arcgis_last_updated(COLLISIONS_URL), "pulled": pulled},
        {"name": "Road centreline (City of Toronto)",
         "source_updated": ckan_last_updated(CENTRELINE_ID), "pulled": pulled},
        {"name": "Neighbourhoods (City of Toronto)",
         "source_updated": ckan_last_updated(NEIGHBOURHOODS_ID), "pulled": pulled},
        {"name": "Red light cameras (City of Toronto)",
         "source_updated": ckan_last_updated(RED_LIGHT_CAMERAS_ID), "pulled": RLC_DOWNLOADED},
    ]
    (OUT / "sources.json").write_text(json.dumps(sources, indent=2))
    print("Wrote docs/data/sources.json")


def main(sources=True):
    """sources=False skips sources.json; run_pipeline writes it only after the safety checks pass."""
    print("KSI collisions")
    fetch_arcgis(KSI_URL).to_file(RAW / "ksi.gpkg")
    print("All collisions, 2015 onward (this one is big)")
    fetch_arcgis(COLLISIONS_URL, where="OCC_YEAR >= '2015'").to_file(RAW / "collisions.gpkg")
    print("Road centreline")
    fetch_ckan_geojson(CENTRELINE_ID, RAW / "centreline.geojson")
    print("Neighbourhoods")
    fetch_ckan_geojson(NEIGHBOURHOODS_ID, RAW / "neighbourhoods.geojson")
    if sources:
        write_sources()
    print("Done.")


if __name__ == "__main__":
    main()
 