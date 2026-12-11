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