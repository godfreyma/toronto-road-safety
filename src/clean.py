"""Pipeline step 2: clean data, snap to roads, assign hexagons."""
from datetime import date
from pathlib import Path
import pandas as pd
import geopandas as gpd
import h3
import shapely
from shapely.geometry import Polygon

RAW, PROC = Path("data/raw"), Path("data/processed")
PROC.mkdir(parents=True, exist_ok=True)
CRS_M = 2952                       # NAD83(CSRS) / MTM zone 10, metres
FIRST_YEAR = 2015                  # reporting rules changed in 2014
LAST_YEAR = date.today().year - 1  # newest year that could be complete; trimmed further by last_full_year()
H3_RES = 9                         # ~0.1 km2 hexagons; 8 = ~0.7 km2
SNAP_M = 30
# Road types to keep from the centreline (check the printed list and edit)
ROAD_TYPES = ["Expressway", "Expressway Ramp", "Major Arterial", "Major Arterial Ramp",
              "Minor Arterial", "Minor Arterial Ramp", "Collector", "Collector Ramp", "Local"]
TORONTO_BOX = dict(xmin=-79.7, xmax=-79.1, ymin=43.55, ymax=43.9)


def to_date(s):
    if pd.api.types.is_numeric_dtype(s):
        return pd.to_datetime(s, unit="ms", errors="coerce")
    return pd.to_datetime(s, errors="coerce")


def yes(s):
    return s.fillna("").astype(str).str.strip().str.lower().eq("yes")


def last_full_year(dates, latest=LAST_YEAR):
    """Newest year (up to `latest`) that has records in December, so a year police
    have only partly published isn't treated as complete."""
    d = dates.dropna()
    dec_years = set(d[d.dt.month == 12].dt.year.astype(int))
    full = [y for y in dec_years if y <= latest]
    return max(full) if full else latest


def in_toronto(gdf):
    b = TORONTO_BOX
    return gdf[gdf.geometry.notna()].cx[b["xmin"]:b["xmax"], b["ymin"]:b["ymax"]]


def clean_ksi():
    k = gpd.read_file(RAW / "ksi.gpkg")
    k["date"] = to_date(k["DATE"])
    acc = k["ACCNUM"].astype(str).str.strip()
    fallback = (k["date"].astype(str) + "|" + k["TIME"].astype(str) + "|"
                + k["STREET1"].astype(str) + "|" + k["STREET2"].astype(str))
    k["key"] = acc.where(k["ACCNUM"].notna() & (acc != "") & (acc != "None"), fallback)
    k["fatal"] = k["ACCLASS"].fillna("").eq("Fatal")
    k["ped"], k["cyc"], k["moto"] = yes(k["PEDESTRIAN"]), yes(k["CYCLIST"]), yes(k["MOTORCYCLE"])
    agg = k.groupby("key").agg(
        date=("date", "first"), street1=("STREET1", "first"), street2=("STREET2", "first"),
        road_class=("ROAD_CLASS", "first"), light=("LIGHT", "first"), impact=("IMPACTYPE", "first"),
        fatal=("fatal", "max"), ped=("ped", "max"), cyc=("cyc", "max"), moto=("moto", "max"),
        people=("date", "size"), geometry=("geometry", "first")).reset_index()
    out = gpd.GeoDataFrame(agg, geometry="geometry", crs=k.crs)
    out["year"] = out["date"].dt.year
    last = last_full_year(out["date"])
    out = out[out["year"].between(FIRST_YEAR, last)]
    out = in_toronto(out)
    print(f"KSI: {len(k):,} people rows -> {len(out):,} collisions ({FIRST_YEAR}-{last})")
    return out


def clean_collisions():
    c = gpd.read_file(RAW / "collisions.gpkg")
    c["date"] = to_date(c["OCC_DATE"])
    c["year"] = c["date"].dt.year
    last = last_full_year(c["date"])
    c = c[c["year"].between(FIRST_YEAR, last)]
    c = in_toronto(c)
    c["injury"] = yes(c["INJURY_COLLISIONS"]) | (c["FATALITIES"].fillna(0) > 0)
    print(f"All collisions: {len(c):,} ({FIRST_YEAR}-{last})")
    return c[["EVENT_UNIQUE_ID", "date", "year", "injury", "geometry"]]


def load_roads():
    roads = gpd.read_file(RAW / "centreline.geojson").to_crs(CRS_M)
    if "FEATURE_CODE_DESC" in roads.columns:
        print("Road types in the centreline:", sorted(roads["FEATURE_CODE_DESC"].dropna().unique()))
        kept = roads[roads["FEATURE_CODE_DESC"].isin(ROAD_TYPES)]
        if len(kept) == 0:
            print("WARNING: no roads matched ROAD_TYPES - using all lines. Edit ROAD_TYPES.")
        else:
            roads = kept
    return roads


def snap_to_roads(pts, roads):
    id_col = "CENTRELINE_ID" if "CENTRELINE_ID" in roads.columns else roads.columns[0]
    p = pts.to_crs(CRS_M)
    s = gpd.sjoin_nearest(p, roads[[id_col, "geometry"]], how="left",
                          max_distance=SNAP_M, distance_col="snap_m")
    s = s[~s.index.duplicated()]
    # move each matched crash onto the nearest point of its road; crashes with no road
    # within SNAP_M stay where police put them
    hit = s["index_right"].notna().to_numpy()
    lines = roads.geometry.loc[s.loc[hit, "index_right"].astype(int)].to_numpy()
    pts_hit = s.geometry.to_numpy()[hit]
    moved = shapely.line_interpolate_point(lines, shapely.line_locate_point(lines, pts_hit))
    geom = s.geometry.to_numpy().copy()
    geom[hit] = moved
    s = s.set_geometry(gpd.GeoSeries(geom, index=s.index, crs=s.crs))
    s = s.drop(columns="index_right").rename(columns={id_col: "segment_id"})
    print(f"  snapped {hit.sum():,} crashes to a road; {(~hit).sum():,} had no road within {SNAP_M} m and stay put")
    return s.to_crs(4326)


def build_intersections(roads, out_path=Path("docs/data/intersections.json")):
    """Every place two named streets meet, for the map's search box (Mapbox's search
    can't find intersections in Toronto). Uses the centreline's own intersection IDs."""
    import json
    r = roads.to_crs(4326)
    r = r[r["LINEAR_NAME"].notna() & (r["LINEAR_NAME"].astype(str) != "None")]
    ends = []
    for name, base, kind, node_a, node_b, geom in zip(
            r["LINEAR_NAME_FULL"], r["LINEAR_NAME"], r["FEATURE_CODE_DESC"],
            r["FROM_INTERSECTION_ID"], r["TO_INTERSECTION_ID"], r.geometry):
        if geom is None or geom.is_empty:
            continue
        lines = list(geom.geoms) if geom.geom_type == "MultiLineString" else [geom]
        ends.append((node_a, name, base, kind, lines[0].coords[0]))
        ends.append((node_b, name, base, kind, lines[-1].coords[-1]))
    nodes = {}
    for node, name, base, kind, xy in ends:
        n = nodes.setdefault(node, {"xy": xy, "streets": {}})
        n["streets"].setdefault(str(base).lower(), (name, kind))
    major = {"Expressway", "Major Arterial", "Minor Arterial", "Collector"}
    seen, rows = set(), []
    for n in nodes.values():
        st = sorted(n["streets"].items())
        for i in range(len(st)):
            for j in range(i + 1, len(st)):
                (ka, (na, ta)), (kb, (nb, tb)) = st[i], st[j]
                lng, lat = round(n["xy"][0], 5), round(n["xy"][1], 5)
                key = (ka, kb, round(lng, 2), round(lat, 2))   # one entry per pair per ~1 km
                if key in seen:
                    continue
                seen.add(key)
                rank = (ta in major) + (tb in major)   # 2 = two big roads, listed first
                rows.append([f"{na} & {nb}", ka, kb, lng, lat, rank])
    out_path.write_text(json.dumps(rows, separators=(",", ":")))
    print(f"Wrote {len(rows):,} intersections to {out_path}")


def add_hex(gdf):
    gdf["hex_id"] = [h3.latlng_to_cell(pt.y, pt.x, H3_RES) for pt in gdf.geometry]
    return gdf


def build_hexes(extra_ids):
    city = gpd.read_file(RAW / "neighbourhoods.geojson").to_crs(4326).union_all()
    cells = set(h3.geo_to_cells(city, H3_RES)) | set(extra_ids)
    polys = [Polygon([(lng, lat) for lat, lng in h3.cell_to_boundary(c)]) for c in cells]
    return gpd.GeoDataFrame({"hex_id": list(cells)}, geometry=polys, crs=4326)


def main():
    roads = load_roads()
    build_intersections(roads)
    ksi = add_hex(snap_to_roads(clean_ksi(), roads))
    # all collisions are snapped the same way, so the severity map compares like with like
    col = add_hex(snap_to_roads(clean_collisions(), roads))
    hexes = build_hexes(ksi["hex_id"])
    ksi.to_file(PROC / "ksi.gpkg")
    col.to_file(PROC / "collisions.gpkg")
    hexes.to_file(PROC / "hexes.gpkg")
    print(f"Hexagons covering Toronto: {len(hexes):,}")
    print("KSI collisions per year:")
    print(ksi.groupby("year").size().to_string())
    return len(ksi), len(col)


if __name__ == "__main__":
    main()