"""Run the whole pipeline in order. Stops if the new data looks wrong."""
import json
from pathlib import Path
import geopandas as gpd
import fetch, clean, hotspots, before_after


META = Path("docs/data/meta.json")


def previous(key):
    try:
        return json.loads(META.read_text())[key]
    except Exception:
        return None


def check(name, new, prev):
    if prev and new < 0.9 * prev:
        raise SystemExit(f"Only {new:,} {name} vs {prev:,} last time. Not updating the map.")


def main():
    prev_ksi, prev_all = previous("ksi_collisions"), previous("all_collisions")
    fetch.main(sources=False)
    clean.main()
    n_ksi = len(gpd.read_file("data/processed/ksi.gpkg"))
    n_all = len(gpd.read_file("data/processed/collisions.gpkg"))
    check("KSI collisions", n_ksi, prev_ksi)
    check("collisions (all)", n_all, prev_all)
    # checks passed: now it's safe to change the files the map reads
    hotspots.main()
    if before_after.SITES_FILE.exists():
        before_after.main()
    meta = json.loads(META.read_text())
    meta["all_collisions"] = n_all   # kept for next month's check
    META.write_text(json.dumps(meta, indent=2))
    fetch.write_sources()
    print("Pipeline finished.")


if __name__ == "__main__":
    main()
