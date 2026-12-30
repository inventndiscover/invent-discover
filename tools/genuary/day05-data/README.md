# Day 5 (Mumbai Map Room): map data scripts

These turn the OpenStreetMap downloads into the two files the page uses.
Map data © OpenStreetMap contributors, ODbL 1.0.

    python3 build_map.py mumbai.json                                 # -> data/map_data.json  (coast, roads, rail, stations)
    python3 build_buildings.py buildings-south.json buildings-north.json   # -> data/buildings.bin (20,977 buildings)

Copy the results into src/days/day-05/ as map-data.json and buildings.bin, then run build_genuary.py.
The raw .json downloads (Overpass, 23–30 Dec 2026) are not stored in the repo (17 MB).
