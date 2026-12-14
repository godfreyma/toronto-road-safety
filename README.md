# Toronto Road Safety Hotspot Tracker

A map of where fatal and serious-injury crashes cluster in Toronto, and whether those spots are new, sticking around, or getting better. It updates itself every month.

**Live map:** https://godfreyma.github.io/toronto-road-safety/

![Web map](images/hotspots_overall.png)

## What I found (2015-2023)

- 2,835 fatal or serious-injury collisions, with 577 hotspot hexagons (each about 0.1 km²).
- Downtown is one big hotspot, no surprise there. Richmond St W and University Ave stood out the most. Outside downtown, Markham Rd and Steeles in Scarborough was another big cluster.
- No areas came out as "intensifying" (hot almost every year and getting worse). But there are 129 "new" hotspots and 26 "consecutive" ones (hot the last few years in a row). Consecutive ones include Richmond St E and Jarvis, and Sheppard Ave W and Allen Rd. The new ones are spread out across the city, none downtown.
- Pedestrian hotspots look a lot like the overall ones, but more of them are at the highest confidence level, with more showing up along and north of the 401.
- Red light cameras: across 223 cameras, crashes nearby did about 7% better than the city overall in the 2 years after they went in. The cameras from 2017 (before COVID) did about 10% better. The ones from 2021-2023 show no real effect, but COVID traffic messes with those numbers.

## Using the map

- **Search box:** type an address or intersection to fly there and see a summary of serious crashes within 250 m.
- **Hotspots tab:** switch between the trend view, all years combined, pedestrians only, and severity (how likely a crash is to be serious compared with the rest of Toronto). Click a legend row to hide that category.
- **Crashes tab:** filter crash dots by year and by who was involved. Zoom in to see individual crashes, and click one for details.
- **Cameras tab:** what the red light camera comparison found. Turn on the cameras in the Layers box to see each one, coloured by whether it did better or worse than the city.
- **Guide tab:** a short explanation of what each layer and view shows.
- **Data tab:** when the data was last refreshed and where it comes from.
- **Layers box (top right):** turn each layer on or off.

## Data

- Toronto Police Service: Killed or Seriously Injured (KSI) and all Traffic Collisions, pulled through their ArcGIS REST API
- City of Toronto Open Data: road centreline, neighbourhoods and red light cameras, pulled through the CKAN API

## How it works

1. Pull the data through the APIs. KSI has one row per person (18,957 people across 4,956 collisions), so I group it into one row per collision and keep full years from 2015 on.
2. Snap each crash to the nearest road within 30 m, then drop it into an H3 hexagon (resolution 9, about 0.1 km² each).
3. Run Getis-Ord Gi* (6 nearest hexagons, 999 permutations) on all years together, then on each year by itself.
4. Sort each hexagon into a trend category (new, consecutive, persistent, etc.) using the yearly results and a Mann-Kendall trend test.
5. For red light cameras, compare all crashes within 50 m for 2 years before and after each camera went in, against how the whole city changed over the same years.
6. A GitHub Action reruns everything on the 3rd of every month, and the Mapbox GL JS map reads the new files.

Built with Python (geopandas, PySAL, h3, pymannkendall), QGIS for exploring, GitHub Actions and GitHub Pages, and Mapbox GL JS with a custom Mapbox Studio basemap.

## Limitations

- Police changed what counts as a reportable crash in 2014, so I started in 2015. The newest months also take a while to show up since police verify serious crashes first.
- These are crash counts, not rates. Busy roads will have more crashes partly just because more people drive on them.
- My emerging hotspot method is a simpler version of the ArcGIS tool. It looks at each year on its own.
- The red light camera results show a pattern, not proof. Cameras usually go where crashes were already high, so some drop would happen anyway. I also used all collisions instead of KSI since KSI counts per intersection are too small, and the data doesn't split out crash types.

## Project layout

```
src/                 Python pipeline (fetch, clean, hotspots, before_after, run_pipeline)
docs/                the web map (index.html, app.js, style.css)
docs/data/           GeoJSON and JSON files the map reads, rebuilt monthly
data/vz_sites.geojson  red light camera locations
.github/workflows/   the monthly update job
```
