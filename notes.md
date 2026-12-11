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


Red Light Cameras Before/After

Compared all collisions within 50 m of each red light camera, 2 years before vs 2 years after it was activated, and checked that against how the whole city changed over the same years. 223 cameras had enough data. Overall, collisions near the cameras went up 11.8%, but the city went up 20.1%, so the camera intersections did about 7% better than the city (relative effect 0.93).

Most of that comes from the 65 cameras activated in 2017, which is the only group fully before COVID. Those did about 10% better than the city (collisions dropped 3.2% at the cameras while the city went up 7.2%). The cameras from 2021-2023 basically show no effect, but their "before" years fall during COVID when traffic was way lower, so I don't really trust those numbers. Individual intersections are all over the place (some way better, some way worse) since a lot of them only have a handful of crashes.

So it points to a small benefit, but it's not proof. Cameras usually get put where crashes were already high, so some drop would happen anyway. The data also doesn't split crash types, and red light cameras are supposed to cut T-bone crashes but can cause more rear-ends. Used all collisions instead of KSI since KSI counts per intersection are too small. Might be worth trying a 1-year window, or looking at right-angle crashes using IMPACTYPE in the KSI data.