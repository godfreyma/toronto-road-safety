"""Pipeline step 3: Gi* hotspots overall and over time; export map files."""
import json
from datetime import date
from pathlib import Path
import numpy as np
import geopandas as gpd
import pymannkendall as mk
from libpysal.weights import KNN
from esda.getisord import G_Local

PROC, OUT = Path("data/processed"), Path("docs/data")
OUT.mkdir(parents=True, exist_ok=True)
CRS_M = 2952
HOT_P = 0.10      # "hot" = hot spot at 90% confidence or more
PERIOD = 1        # years per time step; try 2 if yearly results are too sparse


def gi_star(hexes, counts, w):
    y = hexes["hex_id"].map(counts).fillna(0).to_numpy(dtype=float)
    if y.sum() == 0:
        return np.zeros(len(y)), np.ones(len(y))
    g = G_Local(y, w, star=True, permutations=999, seed=42)
    return g.Zs, g.p_sim


def confidence(z, p):
    if z > 0 and p < 0.01:
        return "Hot spot 99%"
    if z > 0 and p < 0.05:
        return "Hot spot 95%"
    if z > 0 and p < 0.10:
        return "Hot spot 90%"
    return "Not significant"


def classify(hot, trend):
    """Simplified version of Esri's emerging hot spot categories."""
    n, k, last = len(hot), sum(hot), hot[-1]
    if k == 0:
        return "No pattern"
    if k >= 0.9 * n and last:
        if trend == "increasing":
            return "Intensifying"
        if trend == "decreasing":
            return "Diminishing"
        return "Persistent"
    if not last:
        return "Historical" if sum(hot[:-1]) >= 0.9 * (n - 1) else "No pattern"
    if k == 1:
        return "New"
    run = 0
    for h in reversed(hot):
        if not h:
            break
        run += 1
    return "Consecutive" if run == k else "Sporadic"


def main():
    hexes = gpd.read_file(PROC / "hexes.gpkg")
    ksi = gpd.read_file(PROC / "ksi.gpkg")
    for c in ["fatal", "ped", "cyc", "moto"]:
        ksi[c] = ksi[c].astype(bool)
    pts = hexes.to_crs(CRS_M).centroid
    w = KNN.from_array(np.column_stack([pts.x, pts.y]), k=6)  # 6 touching hexagons

    # 1. Hotspots over all years
    counts = ksi.groupby("hex_id").size()
    hexes["ksi"] = hexes["hex_id"].map(counts).fillna(0).astype(int)
    z, p = gi_star(hexes, counts, w)
    hexes["gi_z"], hexes["gi_p"] = z, p
    hexes["hotspot"] = [confidence(a, b) for a, b in zip(z, p)]
    zp, pp = gi_star(hexes, ksi[ksi["ped"]].groupby("hex_id").size(), w)
    hexes["ped_hotspot"] = [confidence(a, b) for a, b in zip(zp, pp)]
    print(hexes["hotspot"].value_counts().to_string())

    # 2. Gi* for each time step
    first = int(ksi["year"].min())
    ksi["step"] = ksi["year"] - (ksi["year"] - first) % PERIOD
    steps = sorted(ksi["step"].unique())
    Z, H = [], []
    for s in steps:
        zs, ps = gi_star(hexes, ksi[ksi["step"] == s].groupby("hex_id").size(), w)
        Z.append(zs)
        H.append((zs > 0) & (ps < HOT_P))
        print(f"  {s}: {int(H[-1].sum())} hot hexagons")
    Z, H = np.column_stack(Z), np.column_stack(H)

    # 3. Trend + category for each hexagon
    cats, trends = [], []
    for i in range(len(hexes)):
        if not H[i].any():
            cats.append("No pattern")
            trends.append("no trend")
            continue
        t = mk.original_test(Z[i]).trend
        trends.append(t)
        cats.append(classify(list(H[i]), t))
    hexes["years_hot"] = H.sum(axis=1).astype(int)
    hexes["trend"], hexes["category"] = trends, cats
    print(hexes["category"].value_counts().to_string())

    # 4. Export for the map
    hexes.to_file(PROC / "hexes_results.gpkg")
    keep = hexes[(hexes["category"] != "No pattern") | (hexes["hotspot"] != "Not significant")
                 | (hexes["ped_hotspot"] != "Not significant")]
    keep[["hex_id", "ksi", "hotspot", "ped_hotspot", "category", "years_hot", "trend", "geometry"]] \
        .to_file(OUT / "hotspots.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
    p = ksi.to_crs(4326)
    for c in ["fatal", "ped", "cyc", "moto"]:
        p[c] = p[c].astype(int)
    p["year"] = p["year"].astype(int)
    p[["year", "fatal", "ped", "cyc", "moto", "people", "impact", "street1", "street2", "road_class", "geometry"]] \
        .to_file(OUT / "ksi_points.geojson", driver="GeoJSON", COORDINATE_PRECISION=5)
    meta = {"updated": date.today().isoformat(),
            "first_year": first, "last_year": int(ksi["year"].max()),
            "ksi_collisions": int(len(ksi)), "period_years": PERIOD,
            "categories": {k: int(v) for k, v in hexes["category"].value_counts().items()}}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2))
    print("Wrote docs/data/hotspots.geojson, ksi_points.geojson, meta.json")


if __name__ == "__main__":
    main()