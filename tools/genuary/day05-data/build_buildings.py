"""OSM buildings -> buildings.bin (compact footprints + heights for the Map Room).

Height rule (real metres):
  1. `height` tag, if it is a plain number up to 330 m (Mumbai's tallest, Palais Royale, is about 320 m).
     Text like "450 meters above sea level" or a 500 m value on a 21-floor block is treated as a tagging error.
  2. otherwise `building:levels` x 3.2 m  (example: 21 floors -> 67 m)
  3. otherwise unknown -> shown as a low 3-floor block (9.6 m) and flagged, never a guessed tower.
Footprints: projected to floor metres (1 : 500), simplified by 1.5 m real, tiny sheds under 25 m2 dropped.
File layout (little-endian): 'MRB1', uint32 count, then per building:
  uint16 height in decimetres, uint8 flags (1 = height known), uint8 point count, then int16 x, int16 z in floor mm.
"""
import json, math, struct, re, sys
from shapely.geometry import Polygon, box
from shapely.validation import make_valid

W, S, E, N = 72.795, 18.890, 72.885, 19.050
LON0, LAT0 = (W + E) / 2, (S + N) / 2
KX = 111320 * math.cos(math.radians(LAT0)); KY = 110574
def real(lon, lat): return ((lon - LON0) * KX, -(lat - LAT0) * KY)   # real metres, x east, z south

els = {}
for f in sys.argv[1:]:
    for e in json.load(open(f))['elements']: els[(e['type'], e['id'])] = e

def height_of(t):
    h = t.get('height', '').strip()
    if re.fullmatch(r'\d+(\.\d+)?\s*m?', h) and 0 < float(h.rstrip('m ')) <= 330: return float(h.rstrip('m ')), True
    try:
        lv = float(t.get('building:levels', ''))
        if 0 < lv <= 100: return lv * 3.2, True
    except ValueError: pass
    return 9.6, False

rings = []
for (typ, _), e in els.items():
    t = e.get('tags', {})
    if t.get('building') in ('roof', 'construction') and 'height' not in t and 'building:levels' not in t: continue
    if typ == 'way' and 'geometry' in e: outers = [e['geometry']]
    elif typ == 'relation': outers = [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and 'geometry' in m]
    else: continue
    h, known = height_of(t)
    for g in outers:
        pts = [real(p['lon'], p['lat']) for p in g if p]
        if len(pts) < 4: continue
        poly = Polygon(pts)
        if not poly.is_valid: poly = make_valid(poly)
        if poly.geom_type == 'MultiPolygon': poly = max(poly.geoms, key=lambda p: p.area)
        if poly.geom_type != 'Polygon' or poly.area < 25: continue
        poly = poly.simplify(1.5)
        if poly.is_empty or poly.geom_type != 'Polygon' or poly.area < 25: continue
        c = list(poly.exterior.coords)[:-1]
        # counter-clockwise when seen from above (x east, z south -> use (x, -z) for the test)
        area2 = sum(c[i][0] * -c[(i + 1) % len(c)][1] - c[(i + 1) % len(c)][0] * -c[i][1] for i in range(len(c)))
        if area2 < 0: c = c[::-1]
        if len(c) > 255: c = c[:255]
        rings.append((h, known, c))

out = bytearray(b'MRB1') + struct.pack('<I', len(rings))
pts_total = 0
for h, known, c in rings:
    out += struct.pack('<HBB', min(65535, round(h * 10)), 1 if known else 0, len(c))
    for x, z in c: out += struct.pack('<hh', round(x / 500 * 1000), round(z / 500 * 1000)); pts_total += 1
open('data/buildings.bin', 'wb').write(out)
known = sum(1 for r in rings if r[1])
print(f'buildings {len(rings)} (height known {known}, {known * 100 // len(rings)}%) · points {pts_total} · {len(out) // 1024} KB')
tall = sorted(rings, key=lambda r: -r[0])[:5]; print('tallest m:', [round(r[0]) for r in tall])
