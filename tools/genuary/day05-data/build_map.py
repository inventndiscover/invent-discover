"""Turns the OpenStreetMap export (data/mumbai.json) into the small MAP data used by the Map Room.

What it does, step by step:
 1. Picks the island-city box (Colaba to Mahim/Sion).
 2. Projects lon/lat to metres on a flat local grid (example: 0.01 deg east at 19 N = 1,052 m).
 3. Builds the land shape from the coastline lines (OSM rule: land is on the LEFT of a coastline way).
 4. Simplifies every line (Douglas-Peucker): drops points that bend the line by less than a few metres.
 5. Sorts tracks into Western / Central / Harbour using the line relations, and builds one
    continuous path per line for the train pulses.
 6. Takes station names from OSM and checks each one against the stops of the line relations.
Output: data/map_data.json  (all coordinates rounded to 5 decimals = about 1 m).
"""
import json, math, sys
from shapely.geometry import LineString, Polygon, Point, box, MultiLineString
from shapely.ops import linemerge, unary_union, polygonize, nearest_points

SRC = sys.argv[1] if len(sys.argv) > 1 else 'data/mumbai.json'
d = json.load(open(SRC))
EL = d['elements']

# 1. island-city box (lon/lat)
W, S, E, N = 72.795, 18.890, 72.885, 19.050
LAT0 = (S + N) / 2
KX = 111320 * math.cos(math.radians(LAT0))   # metres per degree east at this latitude
KY = 110574                                  # metres per degree north
def P(lon, lat): return ((lon - W) * KX, (lat - S) * KY)          # metres from SW corner, y = north
def L(x, y): return (round(W + x / KX, 5), round(S + y / KY, 5))  # back to lon/lat
BOX = box(*P(W, S), *P(E, N))
print('box size m:', round(P(E, N)[0]), 'x', round(P(E, N)[1]))

def geom(e): return [P(p['lon'], p['lat']) for p in e['geometry']]

# 3. land from coastline
coast = [LineString(geom(e)) for e in EL if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline']
coast_m = linemerge(MultiLineString(coast))
lines = list(coast_m.geoms) if hasattr(coast_m, 'geoms') else [coast_m]
faces = list(polygonize(unary_union(lines + [BOX.exterior])))
land = []
# Land test that cannot be fooled by a nearby but different coastline piece:
# find a coastline segment that is actually part of this face's border, step 2 m to its LEFT,
# and ask "is that point inside this face?" (OSM rule: land is on the left of a coastline way).
segs = []
for ln in lines:
    c = list(ln.coords)
    segs += [(c[i], c[i + 1]) for i in range(len(c) - 1) if math.dist(c[i], c[i + 1]) > 4]
for f in faces:
    f = f.intersection(BOX)
    if f.is_empty or f.area < 2000: continue
    vote = 0; bd = f.boundary
    for (x0, y0), (x1, y1) in segs:
        mx, my = (x0 + x1) / 2, (y0 + y1) / 2
        if bd.distance(Point(mx, my)) > 0.5: continue
        l = math.hypot(x1 - x0, y1 - y0); nx, ny = -(y1 - y0) / l, (x1 - x0) / l
        vote += 1 if f.contains(Point(mx + 2 * nx, my + 2 * ny)) else -1
        if abs(vote) >= 5: break
    if vote > 0: land.append(f)
land = unary_union(land)
land_polys = sorted(list(land.geoms) if hasattr(land, 'geoms') else [land], key=lambda p: -p.area)
land_polys = [p.simplify(6) for p in land_polys if p.area > 20000]   # drop tiny rocks/jetties, 6 m tolerance
print('land polygons:', len(land_polys), [round(p.area / 1e6, 2) for p in land_polys], 'km2')
def ring(r): return [L(x, y) for x, y in list(r.coords)[:-1]]
coast_out = [{'outer': ring(p.exterior), 'holes': [ring(h) for h in p.interiors if Polygon(h).area > 20000]} for p in land_polys]

# 4. roads (merged per class, clipped, simplified 8 m)
ROADCLASS = {'motorway': 'primary', 'trunk': 'primary', 'primary': 'primary', 'secondary': 'secondary'}
roads_out = []; named = {}
for cls in ('primary', 'secondary'):
    ls = [LineString(geom(e)) for e in EL if e['type'] == 'way' and ROADCLASS.get(e.get('tags', {}).get('highway')) == cls]
    for e in EL:
        if e['type'] == 'way' and e.get('tags', {}).get('name'):
            named.setdefault(e['tags']['name'], []).append(LineString(geom(e)))
    m = linemerge(unary_union(ls)).intersection(BOX)
    parts = list(m.geoms) if hasattr(m, 'geoms') else [m]
    for p in parts:
        if p.geom_type != 'LineString' or p.length < 2: continue   # keep short junction links (dropping them left gaps)
        p = p.simplify(8)
        roads_out.append({'type': cls, 'pts': [L(x, y) for x, y in p.coords]})
print('road pieces:', len(roads_out), 'points:', sum(len(r['pts']) for r in roads_out))

# 5. rail: which ways belong to which line
rels = [e for e in EL if e['type'] == 'relation']
way_line = {}; stops = {'Western': [], 'Central': [], 'Harbour': []}
for r in rels:
    line = r['tags']['name'].split(' ')[0]
    for m in r['members']:
        if m['type'] == 'way' and m['role'] in ('', 'route'): way_line.setdefault(m['ref'], set()).add(line)
        if m['type'] == 'node' and m['role'].startswith('stop'): stops[line].append(P(m['lon'], m['lat']))
rail_ways = {e['id']: e for e in EL if e['type'] == 'way' and e.get('tags', {}).get('railway') == 'rail'}
rail_out = []
for line in ('Western', 'Central', 'Harbour'):
    ls = [LineString(geom(rail_ways[w])) for w, s in way_line.items() if line in s and w in rail_ways]
    m = linemerge(unary_union(ls)).intersection(BOX)
    # all tracks of a line sit within ~20 m of each other; at 1:500 that is 4 cm, so one buffered centre is enough:
    # buffer 25 m, then keep the longest merged member lines for drawing
    parts = [p for p in (m.geoms if hasattr(m, 'geoms') else [m]) if p.geom_type == 'LineString' and p.length > 150]
    rail_out.append({'line': line, 'pts_all': [[L(x, y) for x, y in p.simplify(6).coords] for p in parts]})

# one continuous pulse path per line = chain of its stops, snapped to the real track between them
def path_through(line, stop_pts):
    ls = [LineString(geom(rail_ways[w])) for w, s in way_line.items() if line in s and w in rail_ways]
    tracks = unary_union(ls)
    pts = [p for p in stop_pts if BOX.buffer(300).contains(Point(p))]
    # order stops south->north along the line and dedupe
    uniq = []
    for p in pts:
        if all(math.dist(p, q) > 120 for q in uniq): uniq.append(p)
    return uniq, tracks

rail_paths = {}
for r in rail_out:
    line = r['line']
    # follow the densest track geometry between successive stops: sample the merged track every 40 m and walk
    m = linemerge(unary_union([LineString(geom(rail_ways[w])) for w, s in way_line.items() if line in s and w in rail_ways]))
    best = max((list(m.geoms) if hasattr(m, 'geoms') else [m]), key=lambda g: g.intersection(BOX).length)
    rail_paths[line] = best

def walk_path(line, order_stops):
    """Pulse path: from the first stop to the last, following the nearest track (sampled every 30 m)."""
    tracks = unary_union([LineString(geom(rail_ways[w])) for w, s in way_line.items() if line in s and w in rail_ways]).intersection(BOX.buffer(50))
    out = []
    for a, b in zip(order_stops, order_stops[1:]):
        seg = LineString([a, b]); n = max(2, int(seg.length / 30))
        for i in range(n):
            q = seg.interpolate(i / n, normalized=True)
            # snap to track if within 400 m (keeps the curve of the real line)
            sn = nearest_points(tracks, q)[0]
            out.append((sn.x, sn.y) if sn.distance(q) < 400 else (q.x, q.y))
    out.append(order_stops[-1])
    ls = LineString(out).simplify(5)
    return [L(x, y) for x, y in ls.coords]

# 6. stations: suburban/IR nodes only (no metro, no monorail), inside the box
STN = []
for e in EL:
    if e['type'] != 'node': continue
    t = e['tags']
    if t.get('station') in ('subway', 'monorail') or t.get('network', '').startswith('Mumbai Metro'): continue
    if not (W <= e['lon'] <= E and S <= e['lat'] <= N): continue
    STN.append({'name': t.get('name'), 'name_mr': t.get('name:mr'), 'osm': e['id'], 'lon': e['lon'], 'lat': e['lat']})
# a station belongs to every line that has a relation stop within 250 m of it
for s in STN:
    p = P(s['lon'], s['lat'])
    s['lines'] = [ln for ln in ('Western', 'Central', 'Harbour') if any(math.dist(p, q) < 250 for q in stops[ln])]
# duplicates: "Dadar" exists as two nodes (Western side and Central side) -> keep both, they are 250 m apart in reality
# Harbour stop between Sewri and King's Circle has no station node in this export: it is Wadala Road (stop node of relation 9623798)
wr = None
for q in stops['Harbour']:
    lon, lat = L(*q)
    if abs(lat - 19.0162) < 0.0006 and abs(lon - 72.8588) < 0.0006: wr = (lon, lat)
if wr and not any(abs(s['lat'] - wr[1]) < 0.002 and abs(s['lon'] - wr[0]) < 0.002 for s in STN):
    STN.append({'name': 'Wadala Road', 'name_mr': None, 'osm': None, 'lon': wr[0], 'lat': wr[1], 'lines': ['Harbour'],
                'note': 'position = OSM stop node of Harbour relation 9623798 (unnamed in export); name from stop order'})
STN = [s for s in STN if s['lines']]
# Dadar has two OSM nodes (Western side 19.0192 and Central side 19.0174, ~200 m apart, joined by bridges): show it once
dad = [s for s in STN if s['name'] == 'Dadar']
if len(dad) > 1:
    keep = dict(dad[0]); keep['lon'] = sum(s['lon'] for s in dad) / len(dad); keep['lat'] = sum(s['lat'] for s in dad) / len(dad)
    keep['lines'] = sorted({l for s in dad for l in s['lines']}, key=['Western', 'Central', 'Harbour'].index); keep['osm'] = [s['osm'] for s in dad]
    STN = [s for s in STN if s['name'] != 'Dadar'] + [keep]
for s in sorted(STN, key=lambda s: s['lat']): print(f"  {s['name']:<22} {'/'.join(s['lines']):<18} {s['lat']:.4f},{s['lon']:.4f}")

# ordered stops (south -> north) for each line's pulse path, using the stations we keep
def order(line):
    pts = [P(s['lon'], s['lat']) for s in STN if line in s['lines']]
    if line == 'Harbour':   # Harbour runs CSMT -> Masjid -> ... -> Wadala Rd -> King's Circle -> Mahim: order by the relation stop sequence
        seq = [q for q in stops['Harbour'] if BOX.contains(Point(q))]
        rel = []
        for q in seq:
            if all(math.dist(q, r) > 120 for r in rel): rel.append(q)
        return rel[:10]
    return sorted(pts, key=lambda p: p[1])
paths = {}
for line in ('Western', 'Central', 'Harbour'):
    o = order(line)
    # dedupe near points (two Dadar nodes)
    u = []
    for p in o:
        if all(math.dist(p, q) > 150 for q in u): u.append(p)
    paths[line] = walk_path(line, u)
    print(line, 'pulse path points', len(paths[line]))

# teleports (all from OSM): Colaba = southern end of the road named "Colaba Causeway" or nearest named road; stations otherwise
def station(name): return next(s for s in STN if s['name'] == name)
def road_point(name, which='south'):
    ls = named.get(name)
    if not ls: return None
    pts = [c for l in ls for c in l.coords]
    p = min(pts, key=lambda c: c[1]) if which == 'south' else max(pts, key=lambda c: c[1])
    return L(*p)
col = None
for nm in ('Nanabhai Moos Marg (Upper Colaba Road)', 'Colaba Causeway'):
    ls = named.get(nm)
    if ls:
        # Colaba = the point of this road closest to 18.9100 N (Colaba Causeway market stretch)
        pts = [c for l in ls for c in l.coords]
        c = min(pts, key=lambda c: abs(c[1] - P(W, 18.9100)[1]))
        col = L(*c); print('Colaba from road:', nm, col); break
TP = [{'name': 'Colaba', 'lon': col[0], 'lat': col[1]}]
for nm, lab in (('Churchgate', 'Churchgate'), ('Mumbai CSMT', 'CSMT'), ('Mahim Junction', 'Mahim')):
    s = station(nm); TP.append({'name': lab, 'lon': s['lon'], 'lat': s['lat']})
dad = [s for s in STN if s['name'] == 'Dadar']
TP.insert(3, {'name': 'Dadar', 'lon': sum(s['lon'] for s in dad) / len(dad), 'lat': sum(s['lat'] for s in dad) / len(dad)})

out = {'bounds': {'west': W, 'south': S, 'east': E, 'north': N}, 'coast': coast_out, 'roads': roads_out,
       'rail': [{'line': r['line'], 'pts': paths[r['line']], 'tracks': r['pts_all']} for r in rail_out],
       'stations': [{'name': s['name'], 'name_mr': s['name_mr'], 'lines': s['lines'], 'lon': round(s['lon'], 5), 'lat': round(s['lat'], 5), 'osm': s['osm']} for s in sorted(STN, key=lambda s: s['lat'])],
       'teleports': [{**t, 'lon': round(t['lon'], 5), 'lat': round(t['lat'], 5)} for t in TP],
       'source': 'OpenStreetMap via Overpass API, data as of ' + d['osm3s']['timestamp_osm_base']}
json.dump(out, open('data/map_data.json', 'w'), separators=(',', ':'), ensure_ascii=False)
import os; print('map_data.json', os.path.getsize('data/map_data.json') // 1024, 'KB')
