"""Pipeline step 3: Gi* hotspots overall and over time; export map files."""
import json
from datetime import date
from pathlib import Path
import numpy as np
import geopandas as gpd
import pymannkendall as mk
from scipy.stats import binomtest
from libpysal.weights import KNN
from esda import fdr
from esda.getisord import G_Local

PROC, OUT = Path("data/processed"), Path("docs/data")
OUT.mkdir(parents=True, exist_ok=True)
CRS_M = 2952
HOT_P = 0.10      # "hot" = hot spot at 90% confidence or more
PERIOD = 2        # years per time step for the Trend view. Steps count back from the last year,
                  # and a leftover year at the start is left out of the trend (it still counts in All years).
FDR = True        # correct the All years and Pedestrians maps for testing thousands of hexagons at once
                  # (False Discovery Rate). Fewer, more trustworthy hotspots. The per-step hot/not-hot
                  # calls in the Trend view stay at plain 90%, since only overall hotspots get a trend.
SEVERITY_FDR = False  # the severity map keeps plain 95%: FDR on ~370 tested hexagons wiped out almost every rating
MIN_ALL = 20      # severity map: a hexagon needs this many reported crashes before it gets a rating
MUCH_MORE = 5     # severity map: "Much more severe" = serious crashes at least this many times the city share


def gi_star(hexes, counts, w):
    y = hexes["hex_id"].map(counts).fillna(0).to_numpy(dtype=float)
    if y.sum() == 0:
        return np.zeros(len(y)), np.ones(len(y))
    g = G_Local(y, w, star=True, permutations=999, seed=42)
    return g.Zs, g.p_sim


def cutoff(p, alpha):
    """p-value cut-off for a confidence level, with the FDR correction if it's on."""
    return fdr(p, alpha) if FDR else alpha


def levels(z, p):
    """Label every hexagon with its hot spot confidence level."""
    c99, c95, c90 = cutoff(p, 0.01), cutoff(p, 0.05), cutoff(p, 0.10)
    out = []
    for a, b in zip(z, p):
        if a > 0 and b < c99:
            out.append("Hot spot 99%")
        elif a > 0 and b < c95:
            out.append("Hot spot 95%")
        elif a > 0 and b < c90:
            out.append("Hot spot 90%")
        else:
            out.append("Not significant")
    return out


def classify(hot, trend, overall_hot):
    """Simplified version of Esri's emerging hot spot categories.
    Only hexagons that are hotspots over all years get a category, so the Trend view
    shows the same places as the headline count."""
    if not overall_hot:
        return "No pattern"
    n, k, last = len(hot), sum(hot), hot[-1]
    if k == 0 or not last:
        return "Historical" if k and sum(hot[:-1]) >= 0.9 * (n - 1) else "Quieter lately"
    if k >= 0.9 * n and last:
        if trend == "increasing":
            return "Intensifying"
        if trend == "decreasing":
            return "Diminishing"
        return "Persistent"
    if k == 1:
        return "New"
    run = 0
    for h in reversed(hot):
        if not h:
            break
        run += 1
    return "Consecutive" if run == k else "Sporadic"


def severity(hexes, col, first, last):
    """Share of all reported crashes in each hexagon that killed or seriously hurt someone,
    tested against the share across Toronto with a binomial test."""
    c = col[col["year"].between(first, last)]
    n = hexes["hex_id"].map(c.groupby("hex_id").size()).fillna(0).astype(int).to_numpy()
    k = np.minimum(hexes["ksi"].to_numpy(), n)   # the two datasets geocode a little differently
    city = k.sum() / n.sum()
    p_hi, p_lo = np.ones(len(n)), np.ones(len(n))
    for i in np.flatnonzero(n >= MIN_ALL):
        p_hi[i] = binomtest(int(k[i]), int(n[i]), city, alternative="greater").pvalue
        p_lo[i] = binomtest(int(k[i]), int(n[i]), city, alternative="less").pvalue
    tested = n >= MIN_ALL
    hi_cut = fdr(p_hi[tested], 0.05) if SEVERITY_FDR and tested.any() else 0.05
    lo_cut = fdr(p_lo[tested], 0.05) if SEVERITY_FDR and tested.any() else 0.05
    share = np.where(n > 0, k / np.maximum(n, 1), 0)
    out = []
    for i in range(len(n)):
        if not tested[i]:
            out.append("Too few crashes")
        elif p_hi[i] < hi_cut:
            out.append("Much more severe" if share[i] >= MUCH_MORE * city else "More severe")
        elif p_lo[i] < lo_cut:
            out.append("Less severe")
        else:
            out.append("Typical")
    print(f"Severity: {city:.1%} of reported crashes are KSI citywide")
    return n, np.round(share, 3), out, city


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
    hexes["hotspot"] = levels(z, p)
    zp, pp = gi_star(hexes, ksi[ksi["ped"]].groupby("hex_id").size(), w)
    hexes["ped_hotspot"] = levels(zp, pp)
    print(hexes["hotspot"].value_counts().to_string())

    # 2. Gi* for each time step. Steps count back from the last year so the latest step is
    #    always complete; a leftover year at the start is dropped from the trend.
    first, last = int(ksi["year"].min()), int(ksi["year"].max())
    ksi["step"] = last - (last - ksi["year"]) // PERIOD * PERIOD   # step = the last year in it
    steps = [int(s) for s in sorted(ksi["step"].unique()) if s - PERIOD + 1 >= first]
    H = []
    for s in steps:
        zs, ps = gi_star(hexes, ksi[ksi["step"] == s].groupby("hex_id").size(), w)
        H.append((zs > 0) & (ps < HOT_P))
        print(f"  {s - PERIOD + 1}-{s}: {int(H[-1].sum())} hot hexagons")
    H = np.column_stack(H)
    trend_first = steps[0] - PERIOD + 1
    # the trend test uses yearly z-scores: a handful of 2-year steps is too few for Mann-Kendall
    years = list(range(trend_first, last + 1))
    Z = np.column_stack([gi_star(hexes, ksi[ksi["year"] == y].groupby("hex_id").size(), w)[0] for y in years])

    # 3. Trend + category for each hexagon
    overall = (hexes["hotspot"] != "Not significant").to_numpy()
    cats, trends = [], []
    for i in range(len(hexes)):
        if not overall[i]:
            cats.append("No pattern")
            trends.append("no trend")
            continue
        t = mk.original_test(Z[i]).trend
        trends.append(t)
        cats.append(classify(list(H[i]), t, True))
    hexes["years_hot"] = H.sum(axis=1).astype(int)
    hexes["trend"], hexes["category"] = trends, cats
    print(hexes["category"].value_counts().to_string())

    # 4. Severity: how often a crash here is serious, compared with the whole city
    col = gpd.read_file(PROC / "collisions.gpkg")
    hexes["all_crashes"], hexes["ksi_share"], hexes["severity"], city_share = severity(hexes, col, first, last)
    print(hexes["severity"].value_counts().to_string())

    # 5. Export for the map
    hexes.to_file(PROC / "hexes_results.gpkg")
    keep = hexes[(hexes["category"] != "No pattern") | (hexes["hotspot"] != "Not significant")
                 | (hexes["ped_hotspot"] != "Not significant")
                 | hexes["severity"].isin(["Much more severe", "More severe", "Less severe"])]
    keep[["hex_id", "ksi", "all_crashes", "ksi_share", "hotspot", "ped_hotspot", "category", "severity",
          "years_hot", "trend", "geometry"]] \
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
            "trend_first_year": trend_first, "trend_steps": len(steps),
            "last_step": f"{last - PERIOD + 1}\u2013{last}" if PERIOD > 1 else str(last),
            "ksi_share_city": round(float(city_share), 4),
            "categories": {k: int(v) for k, v in hexes["category"].value_counts().items()}}
    (OUT / "meta.json").write_text(json.dumps(meta, indent=2, default=lambda o: o.item() if hasattr(o, "item") else str(o)))
    print("Wrote docs/data/hotspots.geojson, ksi_points.geojson, meta.json")


if __name__ == "__main__":
    main()