# Graph Report - toronto-road-safety  (2026-12-17)

## Corpus Check
- 15 files · ~130,987 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 22 file(s) not represented in the graph (top: (none) 7, .exe 5, .geojson 4)
- WARNING: 22 of 42 files seen (52%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 135 nodes · 229 edges · 13 communities (10 shown, 3 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 4 edges (avg confidence: 0.76)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `35ad90cc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- fetch.py
- clean.py
- hotspots.py
- update.yml
- app.js
- Toronto Road Safety Hotspot Tracker
- setupSearch
- before_after.py
- applyHex
- summary
- esc

## God Nodes (most connected - your core abstractions)
1. `main()` - 11 edges
2. `main()` - 10 edges
3. `main()` - 9 edges
4. `setupSearch()` - 8 edges
5. `summary()` - 7 edges
6. `clean_ksi()` - 7 edges
7. `clean_collisions()` - 7 edges
8. `Toronto Road Safety Hotspot Tracker` - 7 edges
9. `esc()` - 6 edges
10. `write_sources()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `main()` --calls--> `main()`  [EXTRACTED]
  src/run_pipeline.py → src/before_after.py
- `main()` --calls--> `main()`  [EXTRACTED]
  src/run_pipeline.py → src/clean.py
- `main()` --calls--> `main()`  [EXTRACTED]
  src/run_pipeline.py → src/hotspots.py
- `main()` --calls--> `write_sources()`  [EXTRACTED]
  src/run_pipeline.py → src/fetch.py
- `main()` --calls--> `main()`  [EXTRACTED]
  src/run_pipeline.py → src/fetch.py

## Import Cycles
- None detected.

## Communities (13 total, 3 thin omitted)

### Community 0 - "fetch.py"
Cohesion: 0.16
Nodes (10): arcgis_count(), arcgis_last_updated(), ckan_last_updated(), fetch_arcgis(), fetch_ckan_geojson(), main(), write_sources(), check() (+2 more)

### Community 1 - "clean.py"
Cohesion: 0.22
Nodes (12): add_hex(), build_hexes(), build_intersections(), clean_collisions(), clean_ksi(), in_toronto(), last_full_year(), load_roads() (+4 more)

### Community 2 - "hotspots.py"
Cohesion: 0.17
Nodes (6): classify(), cutoff(), gi_star(), levels(), main(), severity()

### Community 3 - "update.yml"
Cohesion: 0.11
Nodes (17): jobs, update, name, on, schedule, workflow_dispatch, permissions, contents (+9 more)

### Community 4 - "app.js"
Cohesion: 0.14
Nodes (8): BADGES, crashType(), GROUPS, HEX, hidden, map, NOTES, ok()

### Community 5 - "Toronto Road Safety Hotspot Tracker"
Cohesion: 0.25
Nodes (7): Data, How it works, Limitations, Project layout, Toronto Road Safety Hotspot Tracker, Using the map, What I found (2015-2023)

### Community 6 - "setupSearch"
Cohesion: 0.48
Nodes (7): cleanQuery(), findCrossing(), geocode(), getJson(), loadCrossings(), norm(), setupSearch()

### Community 8 - "applyHex"
Cohesion: 0.40
Nodes (5): applyHex(), drawLegend(), fill(), hexColor(), hexFilter()

### Community 9 - "summary"
Cohesion: 0.40
Nodes (5): circle(), inPolygon(), metres(), pick(), summary()

### Community 10 - "esc"
Cohesion: 0.40
Nodes (5): esc(), fillDataTab(), fmtDate(), nextRefresh(), streetView()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Should `update.yml` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `app.js` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._