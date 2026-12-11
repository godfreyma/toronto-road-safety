Here below will be all the findings that I will note down during the process of this project.

List Unique Values Tool

This tool was used to find the number of collisions/accidents in this dataset, and number of people
• Ran on ACCNUM (Collision Number)
    o Several rows can share one number (ie Can be a pedestrian, driver, car owner)
• 18957 People involved
• 4956 Collisions (Unique Values)

Statistics by Categories

This tool was used to sort accidents by year.
•2006 had 1483 accidents
•2023 (most recent) had 695 accidents
Looks like the later years have a common trend of having less accidents. This is a good thing.

Obviously from the heatmap, Downtown Toronto had the biggest clustering, specifically Richmond St W and University Ave. Also another clustering at Markham Road and Steeles, in Scarborough.

Locations of the data are generally pretty accurate, except with some cases where same intersections (NAME 1 and NAME 2) have different positions in terms of actual geospatial location. Would be staggered, and is a bit inconsistent. Also interested in learning how they choose the NAME 1 and NAME 2, as both variables can be switched around and be still the same intersection. This also creates inconsistencies.

Centreline taken from https://open.toronto.ca/dataset/toronto-centreline-tcl/
Neighbourhoods taken from https://open.toronto.ca/dataset/neighbourhoods

Upon looking at pedestrian hotspots: Not much difference from regular hotspots and pedestrian hotspots, but there are more cells coloured under "Hot spot 99%". More hotspots located alongside south of the 401, and more cases north of 401 as well. Downtown is pretty much the same, just all of it is a hotspot, nothing new under the sun.

Sticking with H3_Res = 9, want more precise hexagons.

When filtered for emerging hotspots, we categorized for 3 things: New, Consecutive, and Intensifying. Intensifying indicating hot in at least 90% of years including the last, and trend is going up. New meaning hot in the final year only. There are zero intensifying tiles, but plenty of New and Consecutive tiles. 
Consecutive includes areas in Downtown such as Richmond St E and Jarvis, Sheppard Ave W and Allen Rd (Downsview Airport)
New areas are spread throughout the GTA, but none in Downtown. As always nothing new under the sun.

Looking at the sattelite imagery, interesting to note down. New hotspot came up where near a school and baseball diamonds/facilities? Latest data is in 2023, I would think speed cameras would still be around at this time. But when looking at the KSI, it would be at main intersections. 

Another Case: Victoria Park Ave & Biscayne Blvd, seems like another mix of residential merging into large roads. No traffic lights, looks like stop signs for the small roads and big roads has right of way. Pedestrian and vehicle collisions are common here.


## Red light cameras before/after

### Summary
Across 223 red light camera intersections, collisions within 50 m rose 11.8% in the 2 years
after activation, while collisions citywide rose 20.1% over the same windows. The pooled
relative effect is **0.93**: camera intersections did about 7% better than the citywide trend.

That headline comes almost entirely from the **65 cameras activated in 2017**, the only group
whose before and after windows both fall before COVID. For them the relative effect is **0.90**
(collisions fell 3.2% at the cameras while rising 7.2% citywide). Cameras activated in
2021–2023 show **no clear effect** (0.996 and 1.04), and their comparison is distorted by
low pandemic-era traffic in the "before" windows.

### Data
- City of Toronto Open Data: Red Light Cameras (activation date per camera)
- Toronto Police Service: Traffic Collisions (all reported collisions), 2015 onward

### Method
- All collisions within 50 m of each camera, 2 years before vs 2 years after activation.
- Compared with the citywide change over the same two windows.
- Relative effect = (site after / site before) ÷ (city after / city before).
  Below 1.0 = the intersection did better than the city.
- Cameras qualified only if both full 2-year windows fall inside the data (223 of all cameras).

### Results by activation year

| Activated | Cameras | Before | After | Change at cameras | Change citywide | Relative effect |
|---|---:|---:|---:|---:|---:|---:|
| 2017 | 65 | 7,601 | 7,360 | −3.2% | +7.2% | 0.90 |
| 2018–2019 | 10 | 1,025 | 896 | −12.6% | −21.5% | 1.11 |
| 2020 | 2 | 269 | 165 | −38.7% | −29.9% | 0.88 |
| 2021 | 63 | 2,923 | 3,589 | +22.8% | +23.2% | 1.00 |
| 2022–2023 | 83 | 3,221 | 4,811 | +49.4% | +43.1% | 1.04 |
| **All** | **223** | **15,039** | **16,821** | **+11.8%** | **+20.1%** | **0.93** |

Why the groups differ:
- **2017:** both windows (2015–2019) are pre-COVID. This is the cleanest comparison.
- **2018–2020:** the "after" windows include the 2020 traffic drop. Only 12 cameras, too few to read much into.
- **2021–2023:** the "before" windows include 2020–2021, when traffic was unusually low,
  so collisions rose sharply afterwards both at cameras and citywide. Comparing with the city
  corrects for some of this, but not reliably.

### Site-level spread
- Results vary a lot between intersections (relative effects from 0.17 to 6.39), mostly
  because many sites have small counts.
- Among the 170 cameras with at least 20 collisions in the before window, the median relative
  effect is 0.96, and 55% did better than the city.
- In the 2017 group, 63% of cameras did better than the city (median 0.93).
- 8 cameras had zero collisions in both windows and give no information.

### Interpretation
The best evidence (the pre-COVID 2017 group) is consistent with a modest benefit: roughly
10% fewer collisions than the citywide trend would predict. More recent cameras show no
measurable effect, but those comparisons are unreliable because of the pandemic. Overall,
the result is suggestive, not proof that red light cameras reduce collisions.

### Limitations
- **Regression to the mean:** cameras are usually installed where collisions were recently
  high, so some decline would happen anyway. This would make the 0.90 look better than the
  true effect.
- **COVID:** 148 of the 223 cameras (2018–2023) have at least one window affected by
  2020–2021 traffic.
- **Crash types mixed:** cameras target right-angle crashes and can increase rear-end crashes.
  The all-collisions data doesn't record crash type, so the effect on the crashes cameras
  are meant to prevent may be larger than shown.
- **All collisions, not KSI:** Vision Zero focuses on killed or seriously injured collisions,
  but KSI counts within 50 m of one intersection are too small to compare.
- **Small counts per site:** only the pooled and grouped results are reliable.
- **Association, not cause:** other changes at these intersections (signal timing,
  road work, development) aren't accounted for.

### Possible next steps
- Rerun with `YEARS = 1` to check whether the 2017 result holds over a shorter window.
- Use KSI's `IMPACTYPE` field to look at right-angle crashes specifically, pooled across
  all cameras, to test the cameras' intended effect.
