# Graph Report - toronto-road-safety  (2026-12-17)

## Corpus Check
- 15 files · ~131,274 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 23 file(s) not represented in the graph (top: (none) 8, .exe 5, .geojson 4)
- WARNING: 23 of 43 files seen (53%) have no supported extractor and are missing from this graph entirely. It may look complete while representing only part of the codebase.

## Summary
- 206 nodes · 320 edges · 11 communities (10 shown, 1 thin omitted)
- Extraction: 90% EXTRACTED · 10% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.85)
- Token cost: 312,962 input · 0 output

## Graph Freshness
- Built from commit: `f3434e71`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Web Map UI Tabs
- Map Frontend (app.js)
- Clean and Before-After Steps
- Data Fetching
- Hotspot Statistics
- Monthly Update Workflow
- Hotspot Findings Concepts
- Data Sources and Methods
- Hotspot Categories Map
- Overall Hotspots Map

## God Nodes (most connected - your core abstractions)
1. `main()` - 10 edges
2. `main()` - 9 edges
3. `main()` - 9 edges
4. `Project Findings Notes` - 9 edges
5. `setupSearch()` - 8 edges
6. `Toronto Road Safety Hotspots Web Map Page` - 8 edges
7. `Python Dependencies` - 8 edges
8. `summary()` - 7 edges
9. `clean_collisions()` - 7 edges
10. `clean_ksi()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Pedestrian Hotspots Findings` --conceptually_related_to--> `Hotspots Tab (Trend/All years/Pedestrians/Severity)`  [INFERRED]
  notes.md → docs/index.html
- `Toronto Road Safety Hotspots Web Map Page` --implements--> `Mapbox GL JS Web Map`  [INFERRED]
  docs/index.html → README.md
- `Red Light Cameras Tab` --shares_data_with--> `Red Light Camera Before/After Analysis`  [INFERRED]
  docs/index.html → README.md
- `Crashes Tab (year/user filters)` --shares_data_with--> `Toronto Police KSI Dataset`  [INFERRED]
  docs/index.html → README.md
- `Data Tab (refresh dates, sources)` --references--> `City of Toronto Open Data (CKAN)`  [EXTRACTED]
  docs/index.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Hotspot Analysis Pipeline** — findings_toronto_police_service_data, findings_road_snapping, findings_h3_hexagons, findings_getis_ord_gi_star, findings_mann_kendall_test [EXTRACTED 1.00]
- **Priority Review Locations** — findings_richmond_corridor_review, findings_markham_steeles_cluster, findings_victoria_park_biscayne [EXTRACTED 1.00]
- **Hotspot Analysis Pipeline (snap, hex, Gi*, trend)** — readme_road_snapping, readme_h3_hexagon_grid, readme_getis_ord_gi_star, readme_mann_kendall_trend_test, readme_emerging_hotspot_categories [EXTRACTED 1.00]
- **Web Map Panel Tabs** — docs_index_hotspots_tab, docs_index_crashes_tab, docs_index_cameras_tab, docs_index_guide_tab, docs_index_data_tab [EXTRACTED 1.00]
- **Spatial Statistics Python Stack** — requirements_geopandas, requirements_libpysal, requirements_esda, requirements_h3, requirements_pymannkendall [INFERRED 0.85]

## Communities (11 total, 1 thin omitted)

### Community 0 - "Web Map UI Tabs"
Cohesion: 0.07
Nodes (32): Red Light Cameras Tab, Crashes Tab (year/user filters), Data Tab (refresh dates, sources), Guide Tab, Hotspots Tab (Trend/All years/Pedestrians/Severity), Layers Panel (hex, heat, pts, rlc, sat), Address/Intersection Search Box, Severity View (+24 more)

### Community 1 - "Map Frontend (app.js)"
Cohesion: 0.10
Nodes (30): applyHex(), BADGES, circle(), cleanQuery(), crashType(), drawLegend(), esc(), fill() (+22 more)

### Community 2 - "Clean and Before-After Steps"
Cohesion: 0.17
Nodes (14): main(), to_date(), add_hex(), build_hexes(), build_intersections(), clean_collisions(), clean_ksi(), in_toronto() (+6 more)

### Community 3 - "Data Fetching"
Cohesion: 0.15
Nodes (10): arcgis_count(), arcgis_last_updated(), ckan_last_updated(), fetch_arcgis(), fetch_ckan_geojson(), main(), write_sources(), check() (+2 more)

### Community 4 - "Hotspot Statistics"
Cohesion: 0.18
Nodes (6): classify(), cutoff(), gi_star(), levels(), main(), severity()

### Community 5 - "Monthly Update Workflow"
Cohesion: 0.11
Nodes (17): jobs, update, name, on, schedule, workflow_dispatch, permissions, contents (+9 more)

### Community 6 - "Hotspot Findings Concepts"
Cohesion: 0.15
Nodes (14): Consecutive Hotspots, Downtown Core Continuous Hotspot, H3 Hexagons, Statistically Significant Hotspot Hexagons, Hotspot Trend Categories (new, consecutive, intensifying), Markham Rd and Steeles Ave E Cluster, New Hotspots in 2023, Pedestrian Crash Hotspots (+6 more)

### Community 7 - "Data Sources and Methods"
Cohesion: 0.17
Nodes (10): ArcGIS REST API, City of Toronto Open Data, COVID Pandemic Traffic Confound, Interactive Map (godfreyma.github.io/toronto-road-safety), Killed or Seriously Injured Collisions (2015-2023), Red Light Camera Before/After Evaluation, Red Light Cameras, Road Centreline (+2 more)

### Community 8 - "Hotspot Categories Map"
Cohesion: 0.50
Nodes (5): Downtown Persistent Hotspot Cluster, Emerging Hot Spot Categories (Consecutive, Historical, New, Persistent, Sporadic), Esri Gray (dark) Basemap, Hexagonal Grid Binning, Toronto Collision Hotspot Categories Map

### Community 10 - "Overall Hotspots Map"
Cohesion: 0.67
Nodes (4): Toronto Overall Collision Hotspots Map, Dark Basemap (roads, rivers, Lake Ontario shoreline), Downtown Toronto Waterfront Hotspot Cluster, Hexbin Hotspot Layer (orange-to-dark-red severity)

## Ambiguous Edges - Review These
- `Intersection NAME1/NAME2 Location Inconsistency` → `Snap Crashes to Nearest Road (30 m)`  [AMBIGUOUS]
  notes.md · relation: rationale_for

## Knowledge Gaps
- **14 isolated node(s):** `H3 Hexagons`, `New Hotspots in 2023`, `Sheppard Ave W and Allen Rd`, `ArcGIS REST API`, `COVID Pandemic Traffic Confound` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 66 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **1 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What connects `H3 Hexagons`, `New Hotspots in 2023`, `Sheppard Ave W and Allen Rd` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Web Map UI Tabs` be split into smaller, more focused modules?**
  _Cohesion score 0.06968641114982578 - nodes in this community are weakly interconnected._
- **Should `Map Frontend (app.js)` be split into smaller, more focused modules?**
  _Cohesion score 0.0960960960960961 - nodes in this community are weakly interconnected._
- **Should `Monthly Update Workflow` be split into smaller, more focused modules?**
  _Cohesion score 0.1111111111111111 - nodes in this community are weakly interconnected._
- **Should `Hotspot Findings Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.14705882352941177 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Intersection NAME1/NAME2 Location Inconsistency` and `Snap Crashes to Nearest Road (30 m)`?**
  _Edge tagged AMBIGUOUS (relation: rationale_for) - confidence is low._