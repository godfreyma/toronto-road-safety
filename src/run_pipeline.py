"""Run the whole pipeline in order. Stops if the new data looks wrong."""
import json
from pathlib import Path
import geopandas as gpd
import fetch, clean, hotspots, before_after


def previous_count():
    try:
        return json.loads(Path("docs/data/meta.json").read_text())["ksi_collisions"]
    except Exception:
        return None


def main():
    prev = previous_count()
    fetch.main()
    clean.main()
    new = len(gpd.read_file("data/processed/ksi.gpkg"))
    if prev and new < 0.9 * prev:
        raise SystemExit(f"Only {new} KSI collisions vs {prev} last time. Not updating the map.")
    hotspots.main()
    if before_after.DATE_COL != "CHANGE_ME" and before_after.SITES_FILE.exists():
        before_after.main()
    print("Pipeline finished.")


if __name__ == "__main__":
    main()