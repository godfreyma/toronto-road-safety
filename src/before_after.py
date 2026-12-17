"""Pipeline step 4: before/after collisions at red light camera intersections."""
from pathlib import Path
import pandas as pd
import geopandas as gpd

PROC, OUT = Path("data/processed"), Path("docs/data")
SITES_FILE = Path("data/vz_sites.geojson")
DATE_COL = "ACTIVATION_DATE"   # activation date column
ID_COL = "RLC"     # camera number or intersection name
# Intersection name for the map popup: the first of these columns the camera file has.
# If none match, the popup falls back to "Red light camera <number>".
NAME_COLS = ["NAME", "INTERSECTION", "LOCATION", "LOCATION_NAME"]
CRS_M = 2952
BUFFER_M = 50     # one intersection; a bigger circle pulls in nearby blocks
YEARS = 2
MIN_CRASHES = 10  # a camera needs this many crashes before + after to get a better/worse rating


def to_date(s):
    if pd.api.types.is_numeric_dtype(s):
        return pd.to_datetime(s, unit="ms", errors="coerce")
    return pd.to_datetime(s, errors="coerce", utc=True).dt.tz_localize(None)


def main():
    sites = gpd.read_file(SITES_FILE).to_crs(CRS_M)
    sites["start"] = to_date(sites[DATE_COL])
    sites = sites.dropna(subset=["start"]).drop_duplicates(subset=ID_COL)
    col = gpd.read_file(PROC / "collisions.gpkg").to_crs(CRS_M)
    col["date"] = to_date(col["date"])
    win = pd.DateOffset(years=YEARS)
    ok = (sites["start"] - win >= col["date"].min()) & (sites["start"] + win <= col["date"].max())
    sites = sites[ok]
    print(f"{len(sites)} sites have {YEARS} full years of data before and after")

    name_col = next((c for c in NAME_COLS if c in sites.columns), None)
    print(f"Intersection names from column: {name_col or 'none found'}")

    zones = sites[[ID_COL, "start", "geometry"]].copy()
    zones["geometry"] = zones.buffer(BUFFER_M)
    hits = gpd.sjoin(col[["date", "geometry"]], zones, predicate="within")
    # the citywide comparison leaves out crashes at camera intersections,
    # so the cameras aren't partly compared against themselves
    city = col.drop(index=hits.index.unique())["date"]

    rows = []
    for _, s in sites.iterrows():
        h = hits[hits[ID_COL] == s[ID_COL]]["date"]
        b0, a1 = s["start"] - win, s["start"] + win
        # the activation day itself is left out of both windows (the camera was only on for part of it)
        before = int(((h >= b0) & (h < s["start"])).sum())
        after = int(((h > s["start"]) & (h <= a1)).sum())
        cb = int(((city >= b0) & (city < s["start"])).sum())
        ca = int(((city > s["start"]) & (city <= a1)).sum())
        rel = (after / before) / (ca / cb) if before and cb and ca and before + after >= MIN_CRASHES else None
        rows.append({"site": s[ID_COL],
                     "name": str(s[name_col]).strip().title().replace(" And ", " & ") if name_col and pd.notna(s[name_col]) else None,
                     "start": s["start"].date(), "before": before,
                     "after": after, "city_before": cb, "city_after": ca,
                     "relative_effect": None if rel is None else round(rel, 2)})
    res = pd.DataFrame(rows)
    res.to_csv(OUT / "before_after.csv", index=False)

    pooled = (res["after"].sum() / res["before"].sum()) / (res["city_after"].sum() / res["city_before"].sum())
    print(f"Sites: {res['before'].sum()} collisions before, {res['after'].sum()} after")
    print(f"Pooled relative effect: {pooled:.2f} (below 1.0 = fell faster than the city)")

    pts = sites[[ID_COL, "geometry"]].copy()
    pts["geometry"] = pts.geometry.representative_point()
    pts = pts.merge(res, left_on=ID_COL, right_on="site").to_crs(4326)
    pts["start"] = pts["start"].astype(str)
    pts[["site", "name", "start", "before", "after", "city_before", "city_after", "relative_effect", "geometry"]] \
        .to_file(OUT / "vz_sites.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)


if __name__ == "__main__":
    main()
