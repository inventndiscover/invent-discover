/* =============================================================================
   MUMBAI MAP ROOM — Genuary 2027 Day 5 ("City map", prompt by Jos Vromans)
   A dark room whose floor is the island city of Mumbai (Colaba to Mahim and Sion)
   at 1 : 500. Walk on it, point at stations, lift the whole city onto a table.

   Pipeline: layout and data format drafted with Gemini; real OpenStreetMap data,
   glow, room light, sound, hands, comfort and speed work finished with Claude.
   Map data © OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright).
   ============================================================================= */
import * as THREE from 'three';
import { XRControllerModelFactory } from 'three/addons/webxr/XRControllerModelFactory.js';
import { XRHandModelFactory } from 'three/addons/webxr/XRHandModelFactory.js';

const BUILD = document.body.dataset.build || 'Build 30 Dec 2026 a';
const stage = document.getElementById('stage');
const hudReadout = document.getElementById('readout');

/* -----------------------------------------------------------------------------
   SECTION 1: MAP DATA (real, from OpenStreetMap)
   map-data.json was made by build_map.py from an Overpass export (29 Dec 2026):
   - coast:    land polygons (land is on the LEFT of an OSM coastline way)
   - roads:    motorway/trunk/primary  -> 'primary',  secondary -> 'secondary'
   - rail:     Western / Central / Harbour; 'tracks' = every track piece to draw,
               'pts' = one continuous path the train pulses run along
   - stations: names straight from OSM (name, name:mr), lines from the route relations
   - teleports: Colaba (Upper Colaba Road), Churchgate, CSMT, Dadar, Mahim
   ----------------------------------------------------------------------------- */
const MAP = await (await fetch(new URL('map-data.json', import.meta.url))).json();

/* -----------------------------------------------------------------------------
   SECTION 2: lonLatToFloor(lon, lat) -> { x, z } in floor metres
   1 m of floor = 500 m of Mumbai. The centre of the box (72.840 E, 18.970 N) is the
   centre of the room. X = east (+), Z = south (+), so walking "forward" (-Z) is north.
   Why the cos()? Lines of longitude squeeze together away from the equator:
   at 18.97 N one degree east is 111,320 x cos(18.97 deg) = 105,274 m, while one
   degree north is 110,574 m. Without this, Mumbai would come out 5 % too wide.

   WORKED EXAMPLE — Dadar station (72.8429 E, 19.0183 N):
     1. East of centre:  (72.8429 - 72.8400) x 105,274 m = 305 m  -> 305 / 500 = +0.61 m
     2. North of centre: (19.0183 - 18.9700) x 110,574 m = 5,341 m -> 5,341 / 500 = 10.68 m
     3. North is -Z, so Dadar sits at x = +0.61 m, z = -10.68 m on the floor.
   ----------------------------------------------------------------------------- */
const SCALE = 500;
const B = MAP.bounds;
const LON0 = (B.west + B.east) / 2, LAT0 = (B.south + B.north) / 2;
const KX = 111320 * Math.cos(LAT0 * Math.PI / 180), KY = 110574;
function lonLatToFloor(lon, lat) {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return { x: 0, z: 0 };
  return { x: (lon - LON0) * KX / SCALE, z: -(lat - LAT0) * KY / SCALE };
}
const FLOOR_W = (B.east - B.west) * KX / SCALE;   // about 19.0 m
const FLOOR_L = (B.north - B.south) * KY / SCALE; // about 35.4 m
const ROOM_HW = FLOOR_W / 2 + 4, ROOM_HL = FLOOR_L / 2 + 4.5, ROOM_H = 7.5;
const LIFT_SCALE = 0.075, LIFT_Y = 0.86;          // table model: 1.42 m x 2.65 m at hip height
const LINE_COL = { Western: 0x38bdf8, Central: 0xff8a2a, Harbour: 0x4ade80 };
const LINE_CSS = { Western: '#38bdf8', Central: '#ff8a2a', Harbour: '#4ade80' };

/* -----------------------------------------------------------------------------
   SECTION 3: RENDERER, CAMERA, PLAYER RIG
   ----------------------------------------------------------------------------- */
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
stage.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060a);
scene.fog = new THREE.Fog(0x05060a, 28, 70);

const rig = new THREE.Group();            // moving the rig = walking/teleporting
scene.add(rig);
const EYE = 1.6;
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 120);
camera.position.set(0, EYE, 0);
rig.add(camera);
// Start out over the water off Marine Drive (Back Bay), looking north-east across the Queen's Necklace,
// Churchgate and all three lines. yaw -0.55 rad = turned about 32 degrees right of north.
const START = { x: -4.6, z: 9.8, yaw: -0.55 };
rig.position.set(START.x, 0, START.z);

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage); resize();

/* -----------------------------------------------------------------------------
   SECTION 4: SOFT ROOM LIGHT
   One sky/ground light for the whole room + 4 soft coloured pools along the walls.
   The map itself is self-lit (it glows), so lights only shape the room around it.
   ----------------------------------------------------------------------------- */
scene.add(new THREE.HemisphereLight(0x8a8cff, 0x0a0a14, 0.4));
for (const [x, z, c] of [[-ROOM_HW + 1, -9, 0x6a5cff], [ROOM_HW - 1, 6, 0x3fa9ff], [-ROOM_HW + 1, 12, 0xff4fd8], [ROOM_HW - 1, -14, 0x2ee6c8]]) {
  const p = new THREE.PointLight(c, 14, 14, 1.8); p.position.set(x, 4.2, z); scene.add(p);
}

/* Small helper: soft radial gradient texture (used for glows, light pools, the floor sheen) */
function radialTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const GLOW_TEX = radialTex();

/* -----------------------------------------------------------------------------
   SECTION 5: THE ROOM (floor, walls with neon trim, ceiling, credits plaque)
   ----------------------------------------------------------------------------- */
const roomMat = new THREE.MeshLambertMaterial({ color: 0x0b0d16 });
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HW * 2, ROOM_HL * 2), new THREE.MeshLambertMaterial({ color: 0x07080e }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -0.03; scene.add(floor);
  // faint violet light pool under the city, so the map seems to light the floor around it
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W * 1.7, FLOOR_L * 1.35),
    new THREE.MeshBasicMaterial({ map: radialTex('rgba(106,92,255,0.35)', 'rgba(106,92,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = -0.02; scene.add(pool);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_HW * 2, ROOM_HL * 2), roomMat);
  ceil.rotation.x = Math.PI / 2; ceil.position.y = ROOM_H; scene.add(ceil);
  const walls = [[0, -ROOM_HL, 0, ROOM_HW * 2], [0, ROOM_HL, Math.PI, ROOM_HW * 2], [-ROOM_HW, 0, Math.PI / 2, ROOM_HL * 2], [ROOM_HW, 0, -Math.PI / 2, ROOM_HL * 2]];
  const trimMat = new THREE.MeshBasicMaterial({ color: 0x6a5cff });
  for (const [x, z, ry, len] of walls) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(len, ROOM_H), roomMat);
    w.position.set(x, ROOM_H / 2, z); w.rotation.y = ry; scene.add(w);
    for (const y of [0.06, ROOM_H - 0.06]) {   // thin neon strip at floor and ceiling
      const t = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.03), trimMat);
      t.position.set(x * 0.999, y, z * 0.999); t.rotation.y = ry; scene.add(t);
    }
  }
}

/* -----------------------------------------------------------------------------
   SECTION 6: TEXT ON CANVAS (station cards, labels, panels)
   All text is drawn at 34 px or more on canvases 1024 px wide, so it stays sharp
   in the headset. Example: a 64 px title on a 1024 px card shown 0.84 m wide is
   about 5 cm tall at arm's length.
   ----------------------------------------------------------------------------- */
const FONT = 'Geist, "Noto Sans Devanagari", system-ui, sans-serif';
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function makeCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function fitFont(g, text, weight, size, maxW, min = 34) {
  do { g.font = `${weight} ${size}px ${FONT}`; if (g.measureText(text).width <= maxW) break; size -= 2; } while (size > min);
  return size;
}
function texFrom(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* -----------------------------------------------------------------------------
   SECTION 7: FLAT RIBBONS WITH GLOW (merged into one mesh per layer)
   A ribbon is a strip of triangles along a line. Each point gets a left and a right
   corner; 2 triangles join each pair of points. The "v" texture coordinate runs
   0 (left edge) -> 1 (right edge). The glow shader uses it: brightness = (1 - |2v - 1|)^k,
   so the middle is bright and the edges fade to nothing — a neon halo without any
   blur pass (blur would cost the headset a whole extra screen per eye).
   Merging: 546 road pieces go into 2 meshes instead of 546, so the headset makes
   2 draw calls instead of 546.
   ----------------------------------------------------------------------------- */
// cap = true: stretch both ends by half the width (a "square cap"), so two pieces that meet
// at a junction overlap instead of leaving a notch. Example: a 5 cm road gets 2.5 cm extra at each end.
function ribbonInto(acc, pts, width, y, cap = false) {
  const clean = [];
  for (const p of pts) if (Number.isFinite(p.x) && (!clean.length || Math.hypot(p.x - clean.at(-1).x, p.z - clean.at(-1).z) > 1e-4)) clean.push({ x: p.x, z: p.z });
  if (clean.length < 2) return;
  if (cap) {
    for (const [e, n] of [[0, 1], [clean.length - 1, clean.length - 2]]) {
      const dx = clean[e].x - clean[n].x, dz = clean[e].z - clean[n].z, l = Math.hypot(dx, dz) || 1;
      clean[e].x += dx / l * width / 2; clean[e].z += dz / l * width / 2;
    }
  }
  const base = acc.pos.length / 3, hw = width / 2;
  let along = 0;
  for (let i = 0; i < clean.length; i++) {
    const a = clean[Math.max(0, i - 1)], b = clean[Math.min(clean.length - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    let m = 1;
    if (i > 0 && i < clean.length - 1) {            // mitre: keep width even through bends, capped at 1.6x
      const d1x = clean[i].x - clean[i - 1].x, d1z = clean[i].z - clean[i - 1].z, l1 = Math.hypot(d1x, d1z) || 1;
      m = Math.min(1.6, 1 / Math.max(0.4, (d1x / l1) * dx + (d1z / l1) * dz));
    }
    if (i > 0) along += Math.hypot(clean[i].x - clean[i - 1].x, clean[i].z - clean[i - 1].z);
    const nx = -dz * hw * m, nz = dx * hw * m;
    acc.pos.push(clean[i].x + nx, y, clean[i].z + nz, clean[i].x - nx, y, clean[i].z - nz);
    acc.uv.push(along, 0, along, 1);
  }
  for (let i = 0; i < clean.length - 1; i++) { const a = base + 2 * i; acc.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
}
function accMesh(acc, mat) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
  g.setIndex(acc.idx); g.computeBoundingSphere();
  return new THREE.Mesh(g, mat);
}
const newAcc = () => ({ pos: [], uv: [], idx: [] });
const glowUniforms = { uGlow: { value: 1 } };   // the quality ladder can dim halos on slow headsets
function glowMat(color, strength, sharp = 2.2) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStr: { value: strength }, uK: { value: sharp }, uGlow: glowUniforms.uGlow },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStr, uK, uGlow; varying vec2 vUv;
      void main(){ float a = pow(1. - abs(2.*vUv.y - 1.), uK) * uStr * uGlow; gl_FragColor = vec4(uColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
// STREETLIGHTS: the road strip is dim orange, with a bright lamp every `gap` metres of floor.
// uv.x = distance along the road, so fract(uv.x / gap) runs 0 -> 1 between two lamps.
// Example: gap 0.05 m of floor = a lamp every 25 m of real road.
function streetMat(color, gap, bright) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uGap: { value: gap }, uB: { value: bright } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uGap, uB; varying vec2 vUv;
      void main(){
        // two rows of lamps, one on each side of the road (like the Queen's Necklace on Marine Drive)
        float a = vUv.x / uGap, px = fwidth(a);
        float along = exp(-pow(fract(a) - 0.5, 2.) / 0.012);
        float sides = exp(-pow(vUv.y - 0.2, 2.) / 0.008) + exp(-pow(vUv.y - 0.8, 2.) / 0.008);
        float lamp = mix(along * sides, 0.45, smoothstep(0.35, 0.9, px));
        float across = 1. - abs(2. * vUv.y - 1.);
        vec3 c = uC * (0.18 * (0.5 + 0.5 * across) + 1.5 * lamp) * uB;
        gl_FragColor = vec4(c, 1.);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  m.extensions = { derivatives: true };
  return m;
}
function coreMat(color) { return new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }); }

/* -----------------------------------------------------------------------------
   SECTION 8: BUILD THE CITY FLOOR (inside mapGroup so Lift can shrink it in one go)
   Layer heights (cm above the floor) keep layers from flickering into each other:
   sea 0, land 0.3, roads 0.6, coast glow 0.8, rail glow 1.0, rail core 1.2, trains 1.6
   ----------------------------------------------------------------------------- */
const mapGroup = new THREE.Group();
scene.add(mapGroup);
let order = 0; const ro = (m) => { m.renderOrder = ++order; return m; };

// Sea: dark water with slow moving light ripples (one small shader, no textures)
const seaU = { uTime: { value: 0 } };
const sea = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR_W, FLOOR_L), new THREE.ShaderMaterial({
  uniforms: seaU,
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uTime; varying vec2 vP;
    // two slow, large swells crossing each other; only their crests get a faint blue sheen
    void main(){
      float a = sin(vP.x*0.9 + vP.y*0.35 + uTime*0.35) + sin(vP.y*0.7 - vP.x*0.25 - uTime*0.27);
      float crest = smoothstep(1.2, 2.0, a) * 0.35;
      vec3 c = vec3(0.006,0.018,0.042) + vec3(0.03,0.08,0.14)*crest;
      gl_FragColor = vec4(c, 1.);
    }`,
}));
sea.rotation.x = -Math.PI / 2; mapGroup.add(ro(sea));
// Map edge: a thin glowing frame so you can see where the city box ends
{
  const a = newAcc(), hw = FLOOR_W / 2, hl = FLOOR_L / 2;
  ribbonInto(a, [{ x: -hw, z: -hl }, { x: hw, z: -hl }, { x: hw, z: hl }, { x: -hw, z: hl }, { x: -hw, z: -hl }], 0.04, 0.001);
  mapGroup.add(ro(accMesh(a, coreMat(0x3a3480))));
}

// Land: polygons with holes. A Shape lives in X/Y; rotating it flat maps (x, y) -> (x, 0, -y),
// so we hand it (x, -z) to land exactly at (x, z).
// NIGHT GROUND: near-black land sprinkled with tiny warm lights (street lamps, shop fronts).
// The land is cut into an invisible grid of 1.4 cm cells (= 7 m real). Each cell rolls a dice (hash):
// about 1 in 4 gets a small dot, coloured sodium-orange or warm white. Example: cell (120, -33) -> 0.81 -> lit.
// Far away, where one cell is smaller than a pixel, the dots blend into their average glow,
// so the carpet of light never flickers between the two eyes.
const landMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `varying vec2 vP;
    float hash2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
    void main(){
      vec2 g = vP / 0.018; vec2 id = floor(g), f = fract(g) - 0.5;
      float h = hash2(id);
      float dotA = smoothstep(0.32, 0.12, length(f - (vec2(hash2(id + 7.), hash2(id + 3.)) - 0.5) * 0.4));
      vec3 lampC = mix(vec3(1.0,0.55,0.18), vec3(1.0,0.86,0.62), step(0.6, hash2(id + 11.)));
      float on = step(0.68, h);
      float px = fwidth(g.x);
      vec3 sharp = lampC * dotA * on * (0.8 + 0.7 * hash2(id + 5.));
      vec3 avg = vec3(1.0,0.68,0.35) * 0.32 * 0.12 * 2.2;
      vec3 c = vec3(0.012,0.011,0.015) + mix(sharp, avg, smoothstep(0.5, 1.2, px));
      gl_FragColor = vec4(c, 1.);
    }`,
});
landMat.extensions = { derivatives: true };
for (const poly of MAP.coast) {
  const toV = ([lon, lat]) => { const p = lonLatToFloor(lon, lat); return new THREE.Vector2(p.x, -p.z); };
  const shape = new THREE.Shape(poly.outer.map(toV));
  for (const h of poly.holes) shape.holes.push(new THREE.Path(h.map(toV)));
  const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, 0.003, 0);
  mapGroup.add(ro(new THREE.Mesh(g, landMat)));
}
// Coastline: thin cyan core + soft halo, out over the water
{
  const core = newAcc(), halo = newAcc();
  for (const poly of MAP.coast) for (const r of [poly.outer, ...poly.holes]) {
    const pts = [...r, r[0]].map(([lo, la]) => lonLatToFloor(lo, la));
    ribbonInto(core, pts, 0.022, 0.008); ribbonInto(halo, pts, 0.32, 0.007);
  }
  mapGroup.add(ro(accMesh(halo, glowMat(0x5ec2e8, 0.8))), ro(accMesh(core, coreMat(0x7fd6f5))));
}
// Roads: amber main roads, dimmer secondary roads, each with a faint glow
{
  const L = { primary: [newAcc(), newAcc(), 0.04, 0.34, 0xffc45a, 0.5], secondary: [newAcc(), newAcc(), 0.022, 0.16, 0xffd890, 0.26] };
  for (const r of MAP.roads) {
    const [core, halo, w, hw] = L[r.type] || L.secondary;
    const pts = r.pts.map(([lo, la]) => lonLatToFloor(lo, la));
    ribbonInto(core, pts, w, 0.006, true); ribbonInto(halo, pts, hw, 0.0055);
  }
  for (const k of ['secondary', 'primary']) {
    const [core, halo, , , col, s] = L[k];
    mapGroup.add(ro(accMesh(halo, glowMat(col, s))), ro(accMesh(core, streetMat(col, k === 'primary' ? 0.05 : 0.07, k === 'primary' ? 1 : 0.7))));
  }
}
// Rail: every track of each line, bright core + wide halo in the line colour
for (const r of MAP.rail) {
  const core = newAcc(), halo = newAcc();
  for (const t of r.tracks) { const pts = t.map(([lo, la]) => lonLatToFloor(lo, la)); ribbonInto(core, pts, 0.07, 0.012, true); ribbonInto(halo, pts, 0.62, 0.010); }
  mapGroup.add(ro(accMesh(halo, glowMat(LINE_COL[r.line], 1.25, 1.6))), ro(accMesh(core, coreMat(LINE_COL[r.line]))));
}

/* -----------------------------------------------------------------------------
   SECTION 8b: 3D BUILDINGS (20,977 OpenStreetMap footprints, real heights)
   buildings.bin holds each footprint as small whole numbers (floor millimetres) plus a
   height. Example record: height 2800 dm = 280 m (World One), 12 corners.
   On the floor everything is 1 : 500, so World One stands 280 / 500 = 0.56 m (knee high)
   and a 3-floor block stands 9.6 / 500 = 1.9 cm.
   Building: each wall edge becomes a rectangle (2 triangles); the roof is cut into triangles
   ("triangulated") by three.js. The city is split into a 4 x 7 grid of cells, one mesh per cell,
   so the headset skips cells behind you (frustum culling).
   Look: dark glass, lit a little from the north-west, a violet glow line along every roofline,
   and warm lit windows on buildings taller than 15 m. Windows are 1.5 m wide, 3.2 m per floor.
   Far away, where a window would be smaller than a pixel, the pattern fades to its average
   glow (fwidth test), so towers don't sparkle or flicker between the two eyes.
   ----------------------------------------------------------------------------- */
const BLD_GRID_X = 4, BLD_GRID_Z = 7;
const bldMat = new THREE.ShaderMaterial({
  uniforms: { uGlow: glowUniforms.uGlow },
  vertexShader: `attribute vec2 aUV; attribute float aH; attribute float aSeed; attribute float aKnown;
    varying vec2 vUV; varying float vH; varying float vSeed; varying float vKnown; varying vec3 vN; varying vec2 vXZ;
    void main(){ vUV = aUV; vH = aH; vSeed = aSeed; vKnown = aKnown; vN = normal; vXZ = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uGlow; varying vec2 vUV; varying float vH; varying float vSeed; varying float vKnown; varying vec3 vN; varying vec2 vXZ;
    float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
    // each building picks a lighting mood; each window picks a shade inside it
    vec3 lightColour(float r, float r2){
      vec3 sodium = vec3(1.0,0.66,0.28), warm = vec3(1.0,0.84,0.58), cool = vec3(0.78,0.88,1.0), tube = vec3(0.92,1.0,0.95);
      vec3 c = r < 0.45 ? warm : r < 0.7 ? sodium : r < 0.9 ? cool : tube;
      return mix(c, warm, step(0.75, r2));
    }
    void main(){
      bool roof = vN.y > 0.5;
      vec3 col = vec3(0.012,0.012,0.018);                          // night: walls and roofs almost black
      if (!roof) {
        col *= 0.6 + 0.4 * max(dot(normalize(vN), normalize(vec3(-0.5,0.,-0.45))), 0.);
        vec2 w = vec2(vUV.x / 3.0, vUV.y / 3.2);                    // windows: 3 m wide, 3.2 m per floor
        vec2 f = fract(w), id = floor(w);
        float win = step(0.22, f.x) * step(f.x, 0.78) * step(0.28, f.y) * step(f.y, 0.8) * step(vUV.y, vH - 0.8);
        float on = step(0.45, hash(vec3(id, vSeed)));                // a little over half the windows are lit
        float dim = 0.55 + 0.45 * hash(vec3(id.yx, vSeed + 3.));
        vec3 wc = lightColour(vSeed, hash(vec3(id, vSeed + 9.))) * dim;
        float px = max(fwidth(w.x), fwidth(w.y));
        vec3 avg = lightColour(vSeed, 0.) * 0.56 * 0.31 * 0.78 * 0.55;
        col += mix(wc * win * on * 1.4, avg, smoothstep(0.45, 1.1, px)) * 1.25;
      } else {
        // rooftops seen from above: a few lit spots (stair-cabin lamps, terraces) on a 6 m grid
        vec2 g = vXZ / 0.012; vec2 id = floor(g), f = fract(g) - 0.5;
        float on = step(0.86, hash(vec3(id, vSeed)));
        float spot = smoothstep(0.35, 0.1, length(f));
        float px = fwidth(g.x);
        col += mix(lightColour(vSeed, hash(vec3(id, 2.))) * spot * on, lightColour(vSeed, 0.) * 0.14 * 0.2, smoothstep(0.35, 1., px)) * 0.9;
        col += lightColour(vSeed, 0.) * 0.03;                       // faint spill on the roof
      }
      gl_FragColor = vec4(col, 1.);
    }`,
  side: THREE.FrontSide,
});
bldMat.extensions = { derivatives: true };
const buildingCells = [];
const aviation = []; let aviationLights = null;
{
  const buf = await (await fetch(new URL('buildings.bin', import.meta.url))).arrayBuffer();
  const dv = new DataView(buf); let o = 8; const n = dv.getUint32(4, true);
  const cells = Array.from({ length: BLD_GRID_X * BLD_GRID_Z }, () => ({ pos: [], nor: [], uv: [], h: [], seed: [], known: [], idx: [] }));
  const cellOf = (x, z) => {
    const cx = Math.min(BLD_GRID_X - 1, Math.max(0, Math.floor((x / FLOOR_W + 0.5) * BLD_GRID_X)));
    const cz = Math.min(BLD_GRID_Z - 1, Math.max(0, Math.floor((z / FLOOR_L + 0.5) * BLD_GRID_Z)));
    return cells[cz * BLD_GRID_X + cx];
  };
  for (let b = 0; b < n; b++) {
    const hReal = dv.getUint16(o, true) / 10, known = dv.getUint8(o + 2), np = dv.getUint8(o + 3); o += 4;
    const P = []; let sx = 0, sz = 0;
    for (let k = 0; k < np; k++) { const x = dv.getInt16(o, true) / 1000, z = dv.getInt16(o + 2, true) / 1000; o += 4; P.push([x, z]); sx += x; sz += z; }
    const C = cellOf(sx / np, sz / np), top = 0.003 + hReal / SCALE, seed = (b * 0.618) % 1;
    if (known && hReal >= 150) aviation.push(sx / np, top + 0.006, sz / np);   // red warning light on towers 150 m+
    const add = (x, y, z, nx, ny, nz, u, v) => { C.pos.push(x, y, z); C.nor.push(nx, ny, nz); C.uv.push(u, v); C.h.push(hReal); C.seed.push(seed); C.known.push(known); return C.pos.length / 3 - 1; };
    // walls: footprint is counter-clockwise seen from above, so the outward normal of edge a->b is (dz, -dx)
    let along = 0;
    for (let k = 0; k < np; k++) {
      const [ax, az] = P[k], [bx, bz] = P[(k + 1) % np]; const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1e-6;
      const nx = dz / l, nz = -dx / l, uA = along * SCALE, uB = (along + l) * SCALE; along += l;
      const i0 = add(ax, 0.003, az, nx, 0, nz, uA, 0), i1 = add(bx, 0.003, bz, nx, 0, nz, uB, 0);
      const i2 = add(bx, top, bz, nx, 0, nz, uB, hReal), i3 = add(ax, top, az, nx, 0, nz, uA, hReal);
      C.idx.push(i0, i1, i2, i0, i2, i3);
    }
    // roof: triangulate the outline (three.js wants it in 2D; we pass (x, -z) so "counter-clockwise" stays true)
    const tris = THREE.ShapeUtils.triangulateShape(P.map(([x, z]) => new THREE.Vector2(x, -z)), []);
    const r0 = C.pos.length / 3;
    for (const [x, z] of P) add(x, top, z, 0, 1, 0, 0, hReal);
    for (const t of tris) C.idx.push(r0 + t[0], r0 + t[2], r0 + t[1]);
  }
  let tri = 0;
  for (const c of cells) {
    if (!c.idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
    g.setAttribute('aUV', new THREE.Float32BufferAttribute(c.uv, 2));
    g.setAttribute('aH', new THREE.Float32BufferAttribute(c.h, 1));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(c.seed, 1));
    g.setAttribute('aKnown', new THREE.Float32BufferAttribute(c.known, 1));
    g.setIndex(c.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
    g.computeBoundingSphere(); tri += c.idx.length / 3;
    const m = new THREE.Mesh(g, bldMat); m.renderOrder = 500; mapGroup.add(m); buildingCells.push(m);
  }
  // Aviation lights: one red point on top of every tower of 150 m or more, blinking about once a second
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(aviation, 3));
  aviationLights = new THREE.Points(ag, new THREE.PointsMaterial({ map: GLOW_TEX, color: 0xff2a1a, size: 0.07, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  mapGroup.add(aviationLights);
  console.log(`[Map Room] aviation lights ${aviation.length / 3}`);
  console.log(`[Map Room] buildings ${n} · triangles ${tri} · cells ${buildingCells.length}`);
}

// Stations: white pin in a ring of each line's colour + a flat name label on the floor.
// Speed trick: all 27 pins are ONE InstancedMesh (one draw call, 27 copies at different spots),
// same for the rings and the glows; all 27 labels share ONE picture (a texture atlas) and ONE mesh.
// Example: before, 27 stations x 5 parts = 135 draw calls; now 4.
const stations = [];
const ringList = [];               // one entry per (station, line): Dadar has two rings
const atlas = makeCanvas(2048, 2048), atl = atlas.getContext('2d');
const labelAcc = { pos: [], uv: [], idx: [] };
const M4 = new THREE.Matrix4(), Q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), S3 = new THREE.Vector3(), P3 = new THREE.Vector3();
MAP.stations.forEach((st, i) => {
  const p = lonLatToFloor(st.lon, st.lat);
  st.lines.forEach((ln, k) => ringList.push({ i, ln, k, p }));
  // draw this station's label into its own 512 x 112 cell of the atlas (4 cells across)
  const cx = (i % 4) * 512, cy = Math.floor(i / 4) * 112, css = LINE_CSS[st.lines[0]];
  atl.save(); atl.translate(cx, cy);
  fitFont(atl, st.name, 700, 60, 470, 36);
  const tw = atl.measureText(st.name).width;
  atl.fillStyle = 'rgba(5,6,10,0.74)'; roundRect(atl, 4, 8, tw + 44, 96, 18); atl.fill();
  atl.fillStyle = css; atl.fillRect(4, 8, 10, 96);
  atl.fillStyle = '#e8e9ff'; atl.textBaseline = 'middle'; atl.fillText(st.name, 28, 58); atl.restore();
  const w = (tw + 48) / 512 * 1.15, h = 1.15 * 112 / 512;
  const west = st.lines.includes('Western') && !st.lines.includes('Central');   // west-side labels go west, so they don't cover the tracks
  const x0 = west ? p.x - 0.25 - w : p.x + 0.25, z0 = p.z - h / 2, u0 = cx / 2048, u1 = (cx + tw + 48) / 2048, v0 = 1 - cy / 2048, v1 = 1 - (cy + 112) / 2048;
  const base = labelAcc.pos.length / 3;
  labelAcc.pos.push(x0, 0.018, z0, x0 + w, 0.018, z0, x0, 0.018, z0 + h, x0 + w, 0.018, z0 + h);
  labelAcc.uv.push(u0, v0, u1, v0, u0, v1, u1, v1);
  labelAcc.idx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.5, 10), new THREE.MeshBasicMaterial());
  hit.position.set(p.x, 0.25, p.z); hit.visible = false; hit.userData.station = i; mapGroup.add(hit);
  const anchor = new THREE.Object3D(); anchor.position.set(p.x, 0, p.z); mapGroup.add(anchor);
  stations.push({ ...st, p, group: anchor, hit, flash: 0 });
});
const atlasTex = texFrom(atlas);
const labels = accMesh(labelAcc, new THREE.MeshBasicMaterial({ map: atlasTex, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), stations.length);
const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.11, 0.17, 28), new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, depthWrite: false, side: THREE.DoubleSide }), ringList.length);
const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: GLOW_TEX, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), stations.length);
stations.forEach((st, i) => {
  pins.setMatrixAt(i, M4.makeTranslation(st.p.x, 0.017, st.p.z));
  glows.setMatrixAt(i, M4.compose(P3.set(st.p.x, 0.02, st.p.z), Q0, S3.set(1, 1, 1)));
  glows.setColorAt(i, new THREE.Color(LINE_COL[st.lines[0]]).multiplyScalar(0.18));
});
ringList.forEach((r, j) => {
  rings.setMatrixAt(j, M4.compose(P3.set(r.p.x, 0.016 + r.k * 0.001, r.p.z), Q0, S3.setScalar(1 + r.k * 0.45)));
  rings.setColorAt(j, new THREE.Color(LINE_COL[r.ln]));
});
for (const m of [pins, rings, glows]) { m.computeBoundingSphere(); }
mapGroup.add(ro(rings), pins, ro(glows), ro(labels));

// Teleport spots: pink rings with a soft halo (Colaba, Churchgate, CSMT, Dadar, Mahim) — 2 instanced meshes
const tpRings = new THREE.InstancedMesh(new THREE.RingGeometry(0.3, 0.36, 40), coreMat(0xff4fd8), MAP.teleports.length);
const tpHalos = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0xff4fd8, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), MAP.teleports.length);
const teleports = MAP.teleports.map((tp, i) => {
  const p = lonLatToFloor(tp.lon, tp.lat);
  tpRings.setMatrixAt(i, M4.compose(P3.set(p.x, 0.021, p.z), Q0, S3.set(1, 1, 1)));
  tpHalos.setMatrixAt(i, M4.compose(P3.set(p.x, 0.019, p.z), Q0, S3.set(1, 1, 1)));
  const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 12), new THREE.MeshBasicMaterial());
  hit.position.set(p.x, 0.1, p.z); hit.visible = false; hit.userData.teleport = i; mapGroup.add(hit);
  return { ...tp, p, hit };
});
tpRings.computeBoundingSphere(); tpHalos.computeBoundingSphere();
mapGroup.add(ro(tpHalos), ro(tpRings));

// North arrow + scale bar near the start (outside the city box, on the room floor)
{
  const c = makeCanvas(1024, 256), g = c.getContext('2d');
  g.fillStyle = '#e8e9ff'; g.font = `700 64px ${FONT}`; g.textBaseline = 'middle';
  g.fillText('N ↑   MUMBAI · ISLAND CITY', 24, 64);
  g.fillStyle = '#9a9cc0'; g.font = `500 40px ${FONT}`; g.fillText('1 m of floor = 500 m of city', 24, 140);
  g.fillStyle = '#ff4fd8'; g.fillRect(24, 196, 409, 14); g.fillStyle = '#9a9cc0'; g.font = `500 36px ${FONT}`; g.fillText('2 m = 1 km', 450, 204);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.625), new THREE.MeshBasicMaterial({ map: texFrom(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(-FLOOR_W / 2 + 1.5, 0.004, FLOOR_L / 2 + 0.75); mapGroup.add(ro(m));
}

/* Credits plaque on the north wall + the build stamp */
function plaque() {
  const c = makeCanvas(1024, 512), g = c.getContext('2d');
  g.fillStyle = '#0b0d16'; roundRect(g, 0, 0, 1024, 512, 28); g.fill();
  g.strokeStyle = '#6a5cff'; g.lineWidth = 6; roundRect(g, 3, 3, 1018, 506, 26); g.stroke();
  g.fillStyle = '#e8e9ff'; g.font = `700 72px ${FONT}`; g.fillText('Mumbai Map Room', 48, 110);
  g.fillStyle = '#9a9cc0'; g.font = `500 40px ${FONT}`;
  ['Genuary 2027 · Day 5 · "City map" (prompt: Jos Vromans)', 'Colaba to Mahim and Sion at 1 : 500',
   'Map data © OpenStreetMap contributors (ODbL)', 'Educational project, not for commercial use', BUILD]
    .forEach((t, i) => g.fillText(t, 48, 190 + i * 62));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshBasicMaterial({ map: texFrom(c), toneMapped: false }));
  m.position.set(0, 3.2, -ROOM_HL + 0.02); scene.add(m);
}
plaque();

/* -----------------------------------------------------------------------------
   SECTION 9: TRAIN PULSES — 4 per line, glowing comets with a fading tail
   Each line's path is measured once (cumulative length per point). A train is just
   a distance along that path. Example: the Western path is about 24.4 m of floor;
   a train at d = 12.2 m is half way, near Mahalaxmi. Trains run to the end of the
   line and come back (like real termini), 2 northbound and 2 southbound at a time,
   each on its own side of the track. Speed 1.1 m/s = a 60x time-lapse of a
   40 km/h local (11 m/s real / 500 x 60 = 1.3 m/s).
   ----------------------------------------------------------------------------- */
function preparePath(pts) {
  const P = pts.map(([lo, la]) => lonLatToFloor(lo, la)); const cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
  return { P, cum, len: cum.at(-1) };
}
function sampleAt(path, d) {     // binary search for the segment that holds distance d
  d = Math.max(0, Math.min(path.len, d));
  let lo = 0, hi = path.cum.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (path.cum[mid] <= d) lo = mid; else hi = mid; }
  const a = path.P[lo], b = path.P[hi], s = (d - path.cum[lo]) / ((path.cum[hi] - path.cum[lo]) || 1);
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * s, z: a.z + dz * s, tx: dx / l, tz: dz / l };
}
let trainSpeed = 1.1;
const TAIL_N = 14, TAIL_LEN = 1.1;
const trains = [];
// All 12 comet tails live in ONE geometry (12 x 14 points x 2 sides), rewritten every frame,
// and all 12 heads are one InstancedMesh: 2 draw calls for every train in the city.
const NTR = MAP.rail.length * 4;
const tailGeo = new THREE.BufferGeometry();
tailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NTR * TAIL_N * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
tailGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(NTR * TAIL_N * 2 * 2), 2));
tailGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NTR * TAIL_N * 2 * 3), 3));
{ const idx = []; for (let t = 0; t < NTR; t++) for (let k = 0; k < TAIL_N - 1; k++) { const a = (t * TAIL_N + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } tailGeo.setIndex(idx); }
const tails = new THREE.Mesh(tailGeo, new THREE.ShaderMaterial({
  uniforms: { uGlow: glowUniforms.uGlow },
  vertexShader: `attribute vec3 color; varying vec2 vUv; varying vec3 vC; void main(){ vUv = uv; vC = color; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uGlow; varying vec2 vUv; varying vec3 vC;
    void main(){ float across = pow(1.-abs(2.*vUv.y-1.), 1.6); float a = across * pow(vUv.x, 1.8) * (0.6+0.6*uGlow); gl_FragColor = vec4(vC*a*1.6, a); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
}));
tails.frustumCulled = false;
const heads = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: GLOW_TEX, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }), NTR);
heads.frustumCulled = false;
mapGroup.add(ro(tails), ro(heads));
for (const r of MAP.rail) {
  const path = preparePath(r.pts), col = new THREE.Color(LINE_COL[r.line]).lerp(new THREE.Color(0xffffff), 0.35);
  for (let i = 0; i < 4; i++) {
    const n = trains.length, ca = tailGeo.attributes.color.array, ua = tailGeo.attributes.uv.array;
    for (let k = 0; k < TAIL_N * 2; k++) { ca.set([col.r, col.g, col.b], (n * TAIL_N * 2 + k) * 3); }
    for (let k = 0; k < TAIL_N; k++) ua.set([k / (TAIL_N - 1), 0, k / (TAIL_N - 1), 1], (n * TAIL_N + k) * 4);
    // phase along a there-and-back loop of length 2 x len; 4 trains spread evenly
    trains.push({ n, line: r.line, path, phase: (i / 4) * 2 * path.len + (r.line === 'Central' ? 1.7 : r.line === 'Harbour' ? 3.1 : 0), headPos: new THREE.Vector3() });
  }
}
const TMPC = new THREE.Color();
function updateTrains(dt) {
  const pos = tailGeo.attributes.position.array;
  for (const t of trains) {
    t.phase = (t.phase + trainSpeed * dt) % (2 * t.path.len);
    const north = t.phase < t.path.len, dir = north ? 1 : -1;
    const d = north ? t.phase : 2 * t.path.len - t.phase;
    for (let k = 0; k < TAIL_N; k++) {
      const s = sampleAt(t.path, d - dir * TAIL_LEN * (1 - k / (TAIL_N - 1)));
      const side = 0.05 * dir;           // northbound on one side, southbound on the other
      const nx = -s.tz, nz = s.tx, w = 0.05 + 0.07 * (k / (TAIL_N - 1));
      const cx = s.x + nx * side, cz = s.z + nz * side;
      pos.set([cx + nx * w, 0.016, cz + nz * w, cx - nx * w, 0.016, cz - nz * w], (t.n * TAIL_N + k) * 6);
      if (k === TAIL_N - 1) { t.headPos.set(cx, 0.017, cz); heads.setMatrixAt(t.n, M4.compose(t.headPos, Q0, S3.set(1, 1, 1))); }
    }
  }
  tailGeo.attributes.position.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  // A station flashes when a train of one of its lines passes within 18 cm (= 90 m real)
  for (const st of stations) {
    for (const t of trains) if (st.lines.includes(t.line) && Math.hypot(t.headPos.x - st.p.x, t.headPos.z - st.p.z) < 0.18) st.flash = 1;
    st.flash = Math.max(0, st.flash - dt * 1.4);
  }
  // glow brightness per station (additive blending: a darker colour = a fainter glow)
  stations.forEach((st, i) => glows.setColorAt(i, TMPC.set(LINE_COL[st.lines[0]]).multiplyScalar(0.18 + st.flash * 0.5)));
  glows.instanceColor.needsUpdate = true;
}

/* -----------------------------------------------------------------------------
   SECTION 10: LIFT TABLE (the whole city shrinks onto a table)
   ----------------------------------------------------------------------------- */
const table = new THREE.Group(); table.visible = false; scene.add(table);
{
  const top = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W * LIFT_SCALE + 0.12, 0.04, FLOOR_L * LIFT_SCALE + 0.12), new THREE.MeshLambertMaterial({ color: 0x141826 }));
  top.position.y = LIFT_Y - 0.025; table.add(top);
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, LIFT_Y - 0.05, 1.2), new THREE.MeshLambertMaterial({ color: 0x0c0e18 }));
  leg.position.y = (LIFT_Y - 0.05) / 2; table.add(leg);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(FLOOR_W * LIFT_SCALE + 0.13, 0.008, FLOOR_L * LIFT_SCALE + 0.13), new THREE.MeshBasicMaterial({ color: 0x6a5cff }));
  edge.position.y = LIFT_Y - 0.045; table.add(edge);
}
let lifted = false, liftT = 0, savedFloor = { x: START.x, z: START.z };
const TABLE_SPOT = { x: 0, z: FLOOR_L * LIFT_SCALE / 2 + 0.55 };

/* -----------------------------------------------------------------------------
   SECTION 11: SOUND (starts only after a tap; all made in code, no files)
   - Room tone: brown noise (random steps that drift, like distant traffic) through a
     low-pass filter at 260 Hz, plus two soft low notes (55 Hz and 82.5 Hz, a fifth apart)
     that breathe slowly.
   - Chime when a station card opens; whoosh on teleport; rising tone on Lift.
   ----------------------------------------------------------------------------- */
const sound = { ctx: null, master: null, on: true };
function startSound() {
  if (sound.ctx) { sound.ctx.resume(); return; }
  const ctx = new (window.AudioContext || window.webkitAudioContext)(); sound.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = sound.on ? 0.9 : 0; master.connect(ctx.destination); sound.master = master;
  const len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), ch = buf.getChannelData(0);
  let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = last * 3.5; }
  const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
  const ng = ctx.createGain(); ng.gain.value = 0.16; noise.connect(lp).connect(ng).connect(master); noise.start();
  for (const [f, v] of [[55, 0.05], [82.5, 0.035], [110.2, 0.012]]) {
    const o = ctx.createOscillator(); o.frequency.value = f; const g = ctx.createGain(); g.gain.value = v;
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.05 + f / 4000; const lg = ctx.createGain(); lg.gain.value = v * 0.6;
    lfo.connect(lg).connect(g.gain); o.connect(g).connect(master); o.start(); lfo.start();
  }
  sound.noiseBuf = buf;
}
function chime(freq = 880) {
  if (!sound.ctx || !sound.on) return; const ctx = sound.ctx, t = ctx.currentTime;
  for (const [m, v] of [[1, 0.09], [2.01, 0.035], [3.0, 0.018]]) {
    const o = ctx.createOscillator(); o.frequency.value = freq * m; const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(sound.master); o.start(t); o.stop(t + 1);
  }
}
function whoosh(up = false) {
  if (!sound.ctx || !sound.on) return; const ctx = sound.ctx, t = ctx.currentTime;
  const s = ctx.createBufferSource(); s.buffer = sound.noiseBuf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.5;
  bp.frequency.setValueAtTime(up ? 200 : 900, t); bp.frequency.exponentialRampToValueAtTime(up ? 1400 : 180, t + 0.45);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.06); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  s.connect(bp).connect(g).connect(sound.master); s.start(t, Math.random() * 2); s.stop(t + 0.55);
}
function setSound(on) {
  sound.on = on; if (sound.master) sound.master.gain.setTargetAtTime(on ? 0.9 : 0, sound.ctx.currentTime, 0.1);
  document.querySelectorAll('[data-act="sound"]').forEach((b) => (b.textContent = on ? 'Sound: on' : 'Sound: off'));
  drawPanel();
}

/* -----------------------------------------------------------------------------
   SECTION 12: COMFORT — fade for teleports and snap turns, speed vignette
   Both are attached to the camera, so they sit in front of each eye in VR.
   ----------------------------------------------------------------------------- */
const fade = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
fade.renderOrder = 9999; camera.add(fade);
let fadeT = 0, fadeAction = null;
function withFade(action) { fadeT = 0.0001; fadeAction = action; }
function updateFade(dt) {
  if (!fadeT) return;
  fadeT += dt;
  const t = fadeT / 0.32;                       // 0.16 s to black, act, 0.16 s back
  if (fadeAction && t >= 0.5) { fadeAction(); fadeAction = null; }
  fade.material.opacity = t < 0.5 ? t * 2 : Math.max(0, 2 - t * 2);
  if (t >= 1) { fadeT = 0; fade.material.opacity = 0; }
}
// Vignette: a ring in front of the eyes that closes in while you glide with the stick
const vig = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.6, 48), new THREE.ShaderMaterial({
  uniforms: { uA: { value: 0 } },
  vertexShader: `varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform float uA; varying float r; void main(){ gl_FragColor = vec4(0.,0.,0., smoothstep(0.11, 0.2, r) * uA); }`,
  transparent: true, depthTest: false, depthWrite: false,
}));
vig.position.z = -0.12; vig.renderOrder = 9998; vig.visible = false; camera.add(vig);

/* -----------------------------------------------------------------------------
   SECTION 13: MOVING THE VISITOR (teleport, lift, snap turn)
   In VR your real head can be anywhere above the rig. To put YOU on a spot, we move
   the rig by (target - where your head is now). Example: head at x 0.4, target x 3.0
   -> rig moves +2.6 m, and your real crouch/lean still works because the rig height
   never changes.
   ----------------------------------------------------------------------------- */
const tmpV = new THREE.Vector3();
// In VR three.js copies the head pose into `camera` (a child of the rig) every frame, so the camera's
// WORLD position includes the rig. (The XR camera itself has no parent: its position is only relative
// to the tracking space, which is why we never ask it for a world position.)
function headWorld() { camera.getWorldPosition(tmpV); return tmpV; }
function placeHeadAt(x, z) { const h = headWorld(); rig.position.x += x - h.x; rig.position.z += z - h.z; }
let lookYaw = START.yaw, lookPitch = -0.42;
function faceNorth() { if (!renderer.xr.isPresenting) { lookYaw = 0; } }
function teleportTo(x, z, label) {
  if (lifted) setLift(false, true);
  withFade(() => { placeHeadAt(x, z); savedFloor = { x, z }; });
  whoosh(); if (label) message(label, 'Teleported · Point at a station to read its name', 2.5);
  activeTp = teleports.findIndex((t) => t.name === label); syncHud();
}
function teleportIdx(i) { const t = teleports[i]; teleportTo(t.p.x, t.p.z + 0.9, t.name); }
let activeTp = -1;
function setLift(on, quiet) {
  if (on === lifted) return;
  lifted = on;
  if (on) {
    const h = headWorld(); savedFloor = { x: h.x, z: h.z };
    table.visible = true;
    withFade(() => { placeHeadAt(TABLE_SPOT.x, TABLE_SPOT.z); lookPitch = -0.55; faceNorth(); });
    whoosh(true);
    if (!quiet) message('Table view', 'The city is now 1 : 6,700 · Point at a spot and pinch to stand there', 3.5);
  } else if (!quiet) {
    withFade(() => { placeHeadAt(savedFloor.x, savedFloor.z); lookPitch = -0.32; });
    whoosh();
  }
  syncHud();
}
function snapTurn(dir) {
  withFade(() => {
    const h = headWorld().clone();
    rig.rotation.y += dir * Math.PI / 6;           // 30 degrees
    rig.updateMatrixWorld(true);
    const h2 = headWorld(); rig.position.x += h.x - h2.x; rig.position.z += h.z - h2.z;
  });
}

/* -----------------------------------------------------------------------------
   SECTION 14: STATION CARD (one shared card, redrawn when you point at a new station)
   ----------------------------------------------------------------------------- */
const cardCanvas = makeCanvas(1024, 384), cardTex = texFrom(cardCanvas);
const card = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.315), new THREE.MeshBasicMaterial({ map: cardTex, transparent: true, depthTest: false, toneMapped: false }));
card.renderOrder = 9000; card.visible = false; scene.add(card);
let cardFor = -1;
function drawCard(st) {
  const g = cardCanvas.getContext('2d'); g.clearRect(0, 0, 1024, 384);
  g.fillStyle = 'rgba(11,13,22,0.94)'; roundRect(g, 6, 6, 1012, 372, 30); g.fill();
  g.strokeStyle = LINE_CSS[st.lines[0]]; g.lineWidth = 6; roundRect(g, 6, 6, 1012, 372, 30); g.stroke();
  g.fillStyle = '#e8e9ff'; g.textBaseline = 'alphabetic';
  fitFont(g, st.name, 700, 84, 940, 44); g.fillText(st.name, 44, 118);
  if (st.name_mr) { g.fillStyle = '#c9caf0'; g.font = `500 54px ${FONT}`; g.fillText(st.name_mr, 44, 196); }
  let x = 44; g.font = `600 40px ${FONT}`;
  for (const ln of st.lines) {
    const t = ln + ' line', w = g.measureText(t).width + 44;
    g.fillStyle = LINE_CSS[ln]; roundRect(g, x, 250, w, 72, 36); g.fill();
    g.fillStyle = '#05060a'; g.fillText(t, x + 22, 300); x += w + 16;
  }
  g.fillStyle = '#9a9cc0'; g.font = `500 34px ${FONT}`; g.textAlign = 'right'; g.fillText('OpenStreetMap', 984, 300); g.textAlign = 'left';
  cardTex.needsUpdate = true;
}
function showCard(i) {
  if (i === cardFor) return;
  cardFor = i; card.visible = i >= 0;
  if (i >= 0) { drawCard(stations[i]); chime(660 + (i % 5) * 110); }
  hudReadout.innerHTML = i >= 0 ? `<b>${stations[i].name}</b>${stations[i].name_mr ? ' · ' + stations[i].name_mr : ''}<br><span>${stations[i].lines.join(' + ')} line</span>` : 'Point at a station to read its name';
}
function updateCard() {
  if (cardFor < 0) return;
  const st = stations[cardFor]; st.group.getWorldPosition(tmpV);
  card.position.set(tmpV.x, tmpV.y + (lifted ? 0.2 : 0.95), tmpV.z);
  const h = headWorld(); card.lookAt(h.x, card.position.y, h.z);
  const dist = Math.hypot(h.x - card.position.x, h.z - card.position.z);
  card.scale.setScalar(THREE.MathUtils.clamp(dist / 2.2, lifted ? 0.45 : 0.8, 3));   // farther away -> bigger card
}

/* -----------------------------------------------------------------------------
   SECTION 15: IN-HEADSET MESSAGE PANEL (0.84 m wide, 1.6 m ahead, a little below eye level)
   Title shrinks to fit; text after ' · ' goes on its own line; longer messages stay up longer.
   ----------------------------------------------------------------------------- */
const msgCanvas = makeCanvas(1024, 384), msgTex = texFrom(msgCanvas);
const msg = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.315), new THREE.MeshBasicMaterial({ map: msgTex, transparent: true, depthTest: false, toneMapped: false, opacity: 0 }));
msg.renderOrder = 9100; scene.add(msg);
let msgLeft = 0;
function message(title, body = '', secs) {
  const g = msgCanvas.getContext('2d'); g.clearRect(0, 0, 1024, 384);
  const lines = body ? body.split(' · ').map((s) => s[0].toUpperCase() + s.slice(1)) : [];
  const wrapped = [];
  g.font = `500 38px ${FONT}`;
  for (const l of lines) { let cur = ''; for (const w of l.split(' ')) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > 900 && cur) { wrapped.push(cur); cur = w; } else cur = t; } wrapped.push(cur); }
  const h = Math.min(384, 112 + wrapped.length * 50), y0 = (384 - h) / 2;
  g.fillStyle = 'rgba(11,13,22,0.92)'; roundRect(g, 6, y0, 1012, h, 28); g.fill();
  g.strokeStyle = '#6a5cff'; g.lineWidth = 5; roundRect(g, 6, y0, 1012, h, 28); g.stroke();
  g.textAlign = 'center'; g.fillStyle = '#e8e9ff'; fitFont(g, title, 700, 60, 940, 40); g.fillText(title, 512, y0 + 72);
  g.fillStyle = '#c9caf0'; g.font = `500 38px ${FONT}`; wrapped.forEach((l, i) => g.fillText(l, 512, y0 + 128 + i * 50));
  g.textAlign = 'left'; msgTex.needsUpdate = true;
  // place it 1.6 m ahead of the head, about 12 cm below eye level, facing you
  const cam = camera; const h3 = headWorld().clone();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())); fwd.y = 0; fwd.normalize();
  msg.position.set(h3.x + fwd.x * 1.6, h3.y - 0.12, h3.z + fwd.z * 1.6); msg.lookAt(h3.x, h3.y - 0.12, h3.z);
  msgLeft = secs || 3 + wrapped.length * 1.2;
}

/* -----------------------------------------------------------------------------
   SECTION 16: SETTINGS PANEL (palm up on the left hand, Y/menu on a controller,
   the Settings button on a laptop or phone)
   Each button is a rectangle on the canvas; a ray hit gives a uv (0..1), and
   uv x 1024 tells us which rectangle was pressed. Example: uv (0.30, 0.62) ->
   pixel (307, 238) -> inside the "Churchgate" button.
   ----------------------------------------------------------------------------- */
const panelCanvas = makeCanvas(1024, 768), panelTex = texFrom(panelCanvas);
const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.27), new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, toneMapped: false, depthTest: false }));
panel.renderOrder = 9200; panel.visible = false; scene.add(panel);
const BTN = [];
function drawPanel() {
  const g = panelCanvas.getContext('2d'); g.clearRect(0, 0, 1024, 768); BTN.length = 0;
  g.fillStyle = 'rgba(11,13,22,0.95)'; roundRect(g, 4, 4, 1016, 760, 36); g.fill();
  g.strokeStyle = '#6a5cff'; g.lineWidth = 6; roundRect(g, 4, 4, 1016, 760, 36); g.stroke();
  g.fillStyle = '#e8e9ff'; g.font = `700 52px ${FONT}`; g.fillText('Map Room', 40, 78);
  g.fillStyle = '#9a9cc0'; g.font = `500 34px ${FONT}`; g.fillText('Pinch a button', 640, 78);
  const b = (id, label, x, y, w, on) => {
    g.fillStyle = on ? '#6a5cff' : '#151a2c'; roundRect(g, x, y, w, 104, 22); g.fill();
    g.strokeStyle = on ? '#b9b2ff' : '#3a3480'; g.lineWidth = 4; roundRect(g, x, y, w, 104, 22); g.stroke();
    g.fillStyle = '#e8e9ff'; fitFont(g, label, 600, 44, w - 30, 34); g.textAlign = 'center'; g.fillText(label, x + w / 2, y + 68); g.textAlign = 'left';
    BTN.push({ id, x, y, w, h: 104 });
  };
  b('lift', lifted ? 'Put city back on floor' : 'Lift city onto table', 40, 120, 944, lifted);
  teleports.forEach((t, i) => b('tp' + i, t.name, 40 + (i % 3) * 320, 260 + Math.floor(i / 3) * 128, 304, activeTp === i && !lifted));
  b('sound', sound.on ? 'Sound: on' : 'Sound: off', 680, 388, 304, sound.on);
  b('speed', 'Trains: ' + ({ 0.55: 'slow', 1.1: 'normal', 2.2: 'fast' })[trainSpeed], 40, 516, 464, false);
  b('labels', labelsOn ? 'Labels: on' : 'Labels: off', 520, 516, 464, labelsOn);
  g.fillStyle = '#9a9cc0'; g.font = `500 34px ${FONT}`; g.fillText('© OpenStreetMap contributors · ' + BUILD, 40, 700);
  panelTex.needsUpdate = true;
}
let labelsOn = true;
function act(id) {
  if (id === 'lift') setLift(!lifted);
  else if (id?.startsWith('tp')) teleportIdx(+id.slice(2));
  else if (id === 'sound') setSound(!sound.on);
  else if (id === 'speed') { trainSpeed = trainSpeed === 1.1 ? 2.2 : trainSpeed === 2.2 ? 0.55 : 1.1; }
  else if (id === 'labels') { labelsOn = !labelsOn; labels.visible = labelsOn; }
  else if (id === 'settings') { deskPanel = !deskPanel; }
  drawPanel(); syncHud();
}
function panelHit(uv) {
  const px = uv.x * 1024, py = (1 - uv.y) * 768;
  return BTN.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h)?.id;
}

/* -----------------------------------------------------------------------------
   SECTION 17: HANDS FIRST, CONTROLLERS AS BACKUP
   Both give a "target ray" (where you point) and a "select" (pinch or trigger).
   - Point + pinch at the floor or the table: a pink ring shows where you'll land;
     let go to teleport there.
   - Point at a station: its card opens.  Pinch a pink teleport ring: jump there.
   - Left palm up (palm facing the ceiling): the settings panel floats above it.
   - Controllers: left stick glides where the LEFT controller points, right stick
     snaps 30 degrees, B/Y lifts or drops the city, A opens settings, X shows speed.
   ----------------------------------------------------------------------------- */
const raycaster = new THREE.Raycaster(); raycaster.far = 60;
const ctrlFactory = new XRControllerModelFactory(), handFactory = new XRHandModelFactory();
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const aimRing = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 40), new THREE.MeshBasicMaterial({ color: 0xff4fd8, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }));
aimRing.rotation.x = -Math.PI / 2; aimRing.visible = false; aimRing.renderOrder = 8000; scene.add(aimRing);
const inputs = [];
for (let i = 0; i < 2; i++) {
  const ray = renderer.xr.getController(i), grip = renderer.xr.getControllerGrip(i), hand = renderer.xr.getHand(i);
  rig.add(ray, grip, hand);
  // dark handle (the controller model) + short fading beam
  grip.add(ctrlFactory.createControllerModel(grip));
  hand.add(handFactory.createHandModel(hand, 'mesh'));
  const beamGeo = new THREE.PlaneGeometry(0.008, 1); beamGeo.translate(0, 0.5, 0); beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(0xb9b2ff) } },
    vertexShader: `varying float t; void main(){ t = -position.z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `uniform vec3 uC; varying float t; void main(){ gl_FragColor = vec4(uC, (1.-t)*0.8); }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  beam.scale.z = 1.2; ray.add(beam);
  const io = { ray, grip, hand, beam, src: null, isHand: false, aiming: false, aim: null, prevBtn: [], hover: null };
  ray.addEventListener('connected', (e) => { io.src = e.data; io.isHand = !!e.data.hand; io.handedness = e.data.handedness; beam.scale.z = io.isHand ? 0.7 : 1.2; });
  ray.addEventListener('disconnected', () => { io.src = null; });
  ray.addEventListener('selectstart', () => { io.aiming = true; onSelectStart(io); });
  ray.addEventListener('selectend', () => { onSelectEnd(io); io.aiming = false; });
  inputs.push(io);
}
const hitTargets = () => [...stations.map((s) => s.hit), ...teleports.map((t) => t.hit)];
function castFrom(io) {
  io.ray.updateMatrixWorld();
  raycaster.ray.origin.setFromMatrixPosition(io.ray.matrixWorld);
  raycaster.ray.direction.set(0, 0, -1).transformDirection(io.ray.matrixWorld);
  return pick();
}
// What does a ray point at? Panel buttons first, then teleport rings, stations, then the floor/table.
function pick() {
  if (panel.visible) { const h = raycaster.intersectObject(panel)[0]; if (h) return { type: 'panel', id: panelHit(h.uv), point: h.point }; }
  const objs = hitTargets(); objs.forEach((o) => (o.visible = true));   // hidden from drawing, visible to the ray
  const hits = raycaster.intersectObjects(objs, false); objs.forEach((o) => (o.visible = false));
  if (hits[0]) { const u = hits[0].object.userData; return u.teleport !== undefined ? { type: 'tp', i: u.teleport, point: hits[0].point } : { type: 'station', i: u.station, point: hits[0].point }; }
  // floor (floor mode) or table top (lift mode)
  floorPlane.constant = lifted ? -(LIFT_Y + 0.02) : 0;
  const p = raycaster.ray.intersectPlane(floorPlane, new THREE.Vector3());
  if (!p) return null;
  if (lifted) {          // a point on the table = a real spot in the city -> stand there at full size
    const lx = p.x / LIFT_SCALE, lz = p.z / LIFT_SCALE;
    if (Math.abs(lx) > FLOOR_W / 2 || Math.abs(lz) > FLOOR_L / 2) return null;
    return { type: 'floor', point: p, target: { x: lx, z: lz } };
  }
  if (Math.abs(p.x) > ROOM_HW - 0.6 || Math.abs(p.z) > ROOM_HL - 0.6) return null;
  return { type: 'floor', point: p, target: { x: p.x, z: p.z } };
}
function onSelectStart(io) { startSound(); const h = castFrom(io); io.aim = h; if (h?.type === 'panel' && h.id) { act(h.id); io.aiming = false; } }
function onSelectEnd(io) {
  if (!io.aiming) return;
  const h = castFrom(io); aimRing.visible = false;
  if (!h) return;
  if (h.type === 'tp') teleportIdx(h.i);
  else if (h.type === 'station') { const s = stations[h.i]; teleportTo(s.p.x, s.p.z + 0.8, s.name); }
  else if (h.type === 'floor') teleportTo(h.target.x, h.target.z);
}
// Palm-up test: the wrist joint's -Y axis points out of the palm. If that axis points
// up (y > 0.6), the palm faces the ceiling. Example: hand flat, palm down -> -Y = (0,-1,0) -> no panel.
const wristQ = new THREE.Quaternion(), palmN = new THREE.Vector3();
let padPanel = false, deskPanel = false, menuToggled = false;
function leftPalmUp() {
  const io = inputs.find((x) => x.isHand && x.handedness === 'left'); if (!io) return null;
  const wrist = io.hand.joints?.['wrist']; const mid = io.hand.joints?.['middle-finger-metacarpal'];
  if (!wrist || !wrist.visible) return null;
  wrist.getWorldQuaternion(wristQ); palmN.set(0, -1, 0).applyQuaternion(wristQ);
  if (palmN.y < 0.6) return null;
  const p = new THREE.Vector3(); (mid || wrist).getWorldPosition(p); return p;
}

/* -----------------------------------------------------------------------------
   SECTION 18: SPEED — 72 Hz target, quality ladder, X-button readout
   Ladder levels change foveation (sharp centre, softer edges) and the glow strength.
   We measure real frame time in 1.2 s windows: 2 slow windows -> one level down,
   4 good windows -> one level up (never above the last level that was too slow).
   ----------------------------------------------------------------------------- */
const HEADSET = (navigator.userAgent.match(/Quest\s?(3S|3|2|Pro)/) || [])[1] || '';
const LEVELS = [{ fov: 0.0, glow: 1 }, { fov: 0.3, glow: 1 }, { fov: 0.6, glow: 0.9 }, { fov: 1.0, glow: 0.75 }];
let qLevel = HEADSET === '2' ? 2 : 1, qCeil = LEVELS.length - 1, targetHz = 72;
let fWin = 0, fN = 0, slow = 0, good = 0, pauseQ = 1.5, fpsShown = 0;
function applyQuality() { renderer.xr.setFoveation(LEVELS[qLevel].fov); glowUniforms.uGlow.value = LEVELS[qLevel].glow; }
function measure(dt) {
  if (!renderer.xr.isPresenting) return;
  if (pauseQ > 0) { pauseQ -= dt; return; }
  fWin += dt; fN++;
  if (fWin < 1.2) return;
  const fps = fN / fWin; fpsShown = fps; fWin = 0; fN = 0;
  if (fps < targetHz * 0.9) { slow++; good = 0; if (slow >= 2 && qLevel < LEVELS.length - 1) { qCeil = qLevel; qLevel++; slow = 0; applyQuality(); pauseQ = 1.5; } }
  else { good++; slow = 0; if (good >= 4 && qLevel > 0 && qLevel - 1 >= 0 && qLevel - 1 < qCeil) { qLevel--; good = 0; applyQuality(); pauseQ = 1.5; } }
  if (perfOn) message('Speed', `Quest ${HEADSET || '?'} · ${fps.toFixed(0)} of ${targetHz} fps · Quality level ${qLevel} · ${BUILD}`, 1.3);
}
let perfOn = false;

/* -----------------------------------------------------------------------------
   SECTION 19: ENTER VR
   ----------------------------------------------------------------------------- */
async function enterVR() {
  startSound();
  if (!navigator.xr) return;
  renderer.xr.setFramebufferScaleFactor(HEADSET === '2' ? 0.8 : 0.9);
  const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] });
  session.addEventListener('end', () => { document.body.classList.remove('in-vr'); camera.position.set(0, EYE, 0); });
  await renderer.xr.setSession(session);
  document.body.classList.add('in-vr');
  try { if (session.supportedFrameRates?.includes(72)) { await session.updateTargetFrameRate(72); } } catch (e) { /* not supported */ }
  targetHz = session.frameRate || 72;
  applyQuality();
  camera.position.set(0, 0, 0);
  if (!lifted) { rig.rotation.y = START.yaw; }
  renderer.xr.getReferenceSpace()?.addEventListener?.('reset', () => { /* recentre: keep standing where you are */ placeHeadAt(rig.position.x, rig.position.z); });
  setTimeout(() => message('Mumbai Map Room', 'Point and pinch to walk anywhere · Point at a station to read its name · Turn your left palm up for settings · Controllers: left stick glides, right stick turns', 9), 400);
}
const vrBtn = document.getElementById('vrBtn');
if (navigator.xr) navigator.xr.isSessionSupported('immersive-vr').then((ok) => { if (ok) { vrBtn.hidden = false; } });
vrBtn.onclick = enterVR;

/* -----------------------------------------------------------------------------
   SECTION 20: LAPTOP + PHONE CONTROLS (from Gemini's draft: drag to look, WASD / walk pad,
   tap a station or a pink ring; plus tap the floor to walk there)
   ----------------------------------------------------------------------------- */
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.target.closest?.('input,textarea')) return;
  keys.add(e.code);
  if (e.code === 'KeyL') setLift(!lifted);
  if (/^Digit[1-5]$/.test(e.code)) teleportIdx(+e.code.slice(5) - 1);
});
addEventListener('keyup', (e) => keys.delete(e.code));
const cv = renderer.domElement; let dragId = null, lx = 0, ly = 0, moved = 0;
const ndc = new THREE.Vector2(); let mouseHover = false;
cv.addEventListener('pointerdown', (e) => { startSound(); if (dragId !== null) return; dragId = e.pointerId; lx = e.clientX; ly = e.clientY; moved = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', (e) => {
  const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  if (e.pointerType === 'mouse') mouseHover = true;
  if (e.pointerId !== dragId) return;
  const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; moved += Math.hypot(dx, dy);
  const k = e.pointerType === 'touch' ? 0.005 : 0.0032;
  lookYaw -= dx * k; lookPitch = THREE.MathUtils.clamp(lookPitch - dy * k, -1.45, 1.1);
});
cv.addEventListener('pointerup', (e) => {
  if (e.pointerId !== dragId) return; dragId = null;
  if (moved > 8) return;
  const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera); const h = pick();
  if (!h) return;
  if (h.type === 'tp') teleportIdx(h.i);
  else if (h.type === 'station') { if (cardFor === h.i) teleportTo(stations[h.i].p.x, stations[h.i].p.z + 0.8, stations[h.i].name); else showCard(h.i); pinned = h.i; }
  else if (h.type === 'floor') teleportTo(h.target.x, h.target.z);
});
cv.addEventListener('pointercancel', () => (dragId = null));
let pinned = -1;
// walk pad (phones)
const pad = document.getElementById('pad'), knob = document.getElementById('knob'); const padIn = { x: 0, y: 0 }; let padId = null;
function padMove(e) { const r = pad.getBoundingClientRect(); let dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2; const d = Math.hypot(dx, dy), M = r.width * 0.32; if (d > M) { dx *= M / d; dy *= M / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; padIn.x = dx / M; padIn.y = dy / M; }
pad.addEventListener('pointerdown', (e) => { startSound(); padId = e.pointerId; pad.setPointerCapture(e.pointerId); padMove(e); });
pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padMove(e); });
const padEnd = () => { padId = null; padIn.x = padIn.y = 0; knob.style.transform = ''; };
pad.addEventListener('pointerup', padEnd); pad.addEventListener('pointercancel', padEnd);
// HUD buttons
const tpBar = document.getElementById('tpbar');
teleports.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t.name; b.onclick = () => { startSound(); teleportIdx(i); }; tpBar.appendChild(b); });
document.getElementById('liftBtn').onclick = () => { startSound(); setLift(!lifted); };
document.querySelectorAll('[data-act="sound"]').forEach((b) => (b.onclick = () => { startSound(); setSound(!sound.on); }));
function syncHud() {
  document.getElementById('liftBtn').textContent = lifted ? 'Put city back on floor' : 'Lift city onto table';
  document.getElementById('liftBtn').classList.toggle('on', lifted);
  [...tpBar.children].forEach((b, i) => b.classList.toggle('on', i === activeTp && !lifted));
  drawPanel();
}

/* -----------------------------------------------------------------------------
   SECTION 21: FRAME LOOP
   ----------------------------------------------------------------------------- */
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
let snapReady = [true, true];
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05), vr = renderer.xr.isPresenting;
  seaU.uTime.value += dt;
  // ---- movement input
  let mx = padIn.x, mz = padIn.y, speedNow = 0;
  if (!vr) {
    camera.rotation.order = 'YXZ'; camera.rotation.set(lookPitch, lookYaw, 0);
    if (keys.has('KeyW') || keys.has('ArrowUp')) mz -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) mz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    const m = Math.hypot(mx, mz);
    if (m > 0.01) {
      if (m > 1) { mx /= m; mz /= m; }
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(fwd, UP);
      const sp = lifted ? 0.9 : 2.2;
      rig.position.addScaledVector(fwd, -mz * sp * dt).addScaledVector(right, mx * sp * dt);
    }
  } else {
    // controllers: left stick glides toward where the LEFT controller points; right stick snap-turns
    let gx = 0, gz = 0, dirObj = null;
    for (const io of inputs) {
      const gp = io.src?.gamepad; if (!gp || io.isHand) continue;
      const ax = gp.axes[2] || 0, ay = gp.axes[3] || 0, k = io.handedness === 'left' ? 0 : 1;
      if (io.handedness === 'left') { if (Math.hypot(ax, ay) > 0.15) { gx = ax; gz = ay; dirObj = io.ray; } }
      else {
        if (Math.abs(ax) > 0.7 && snapReady[k]) { snapTurn(ax > 0 ? -1 : 1); snapReady[k] = false; }
        if (Math.abs(ax) < 0.3) snapReady[k] = true;
      }
      const pressed = (b) => gp.buttons[b]?.pressed && !io.prevBtn[b];
      if (pressed(5)) setLift(!lifted);                                   // B / Y
      if (io.handedness === 'left' && pressed(4)) { perfOn = !perfOn; message('Speed readout', perfOn ? 'On · Press X again to hide' : 'Off'); } // X
      if (io.handedness === 'right' && pressed(4)) { menuToggled = !menuToggled; }                // A
      io.prevBtn = gp.buttons.map((b) => b.pressed);
    }
    if (dirObj) {
      fwd.set(0, 0, -1).transformDirection(dirObj.matrixWorld); fwd.y = 0;
      if (fwd.lengthSq() < 1e-4) { camera.getWorldDirection(fwd); fwd.y = 0; }
      fwd.normalize(); right.crossVectors(fwd, UP);
      const sp = lifted ? 0.6 : 1.6;
      rig.position.addScaledVector(fwd, -gz * sp * dt).addScaledVector(right, gx * sp * dt);
      speedNow = Math.hypot(gx, gz) * sp;
    }
  }
  rig.position.x = THREE.MathUtils.clamp(rig.position.x, -ROOM_HW + 0.8, ROOM_HW - 0.8);
  rig.position.z = THREE.MathUtils.clamp(rig.position.z, -ROOM_HL + 0.8, ROOM_HL - 0.8);
  // comfort vignette follows real gliding speed
  vig.visible = vr && speedNow > 0.05; vig.material.uniforms.uA.value = THREE.MathUtils.clamp(speedNow / 1.6, 0, 1) * 0.85;

  // ---- lift animation (ease in/out, 0.9 s)
  const tgt = lifted ? 1 : 0;
  if (liftT !== tgt) {
    liftT = THREE.MathUtils.clamp(liftT + (tgt ? dt : -dt) / 0.9, 0, 1);
    const e = liftT * liftT * (3 - 2 * liftT);
    mapGroup.scale.setScalar(1 + (LIFT_SCALE - 1) * e); mapGroup.position.y = LIFT_Y * e;
    if (!lifted && liftT === 0) table.visible = false;
  }

  updateTrains(dt);
  updateFade(dt);
  if (aviationLights) aviationLights.material.size = 0.07 * Math.max(mapGroup.scale.x, 0.3);   // smaller on the table
  if (aviationLights) aviationLights.material.opacity = 0.25 + 0.75 * (Math.sin(seaU.uTime.value * 5.5) > 0.2 ? 1 : 0);
  tpRings.material.opacity = 0.7 + 0.3 * Math.sin(seaU.uTime.value * 2.4);

  // ---- pointing: hover cards, aim ring, panel
  let hover = -1;
  aimRing.visible = false;
  if (vr) {
    for (const io of inputs) {
      if (!io.src) continue;
      const h = castFrom(io); io.beam.visible = true;
      if (h?.type === 'station' && hover < 0) hover = h.i;
      if (io.aiming && h && h.type === 'floor') { aimRing.visible = true; aimRing.position.set(h.point.x, h.point.y + 0.01, h.point.z); aimRing.scale.setScalar(lifted ? 0.3 : 1); }
    }
    const palm = leftPalmUp();
    const leftCtrl = inputs.find((x) => !x.isHand && x.handedness === 'left' && x.src);
    if (palm) { panel.visible = true; panel.position.copy(palm).add(new THREE.Vector3(0, 0.2, 0)); }
    else if (menuToggled && leftCtrl) { panel.visible = true; leftCtrl.grip.getWorldPosition(tmpV); panel.position.copy(tmpV).add(new THREE.Vector3(0, 0.18, 0)); }
    else panel.visible = false;
    if (panel.visible) { const h = headWorld(); panel.lookAt(h); }
  } else {
    raycaster.setFromCamera({ x: 0, y: 0 }, camera); const g = pick(); if (g?.type === 'station') hover = g.i;
    if (hover < 0 && mouseHover) { raycaster.setFromCamera(ndc, camera); const m = pick(); if (m?.type === 'station') hover = m.i; }
    if (hover < 0) hover = pinned;
    panel.visible = false;
  }
  showCard(hover); updateCard();
  if (msgLeft > 0) { msgLeft -= dt; msg.material.opacity = Math.min(1, msgLeft * 2, msg.material.opacity + dt * 4); } else msg.material.opacity = 0;
  msg.visible = msg.material.opacity > 0.01;
  measure(dt);
  renderer.render(scene, camera);
}
renderer.setAnimationLoop(frame);
drawPanel();

/* -----------------------------------------------------------------------------
   SECTION 22: STARTUP SELF-CHECKS (open the browser console to read them)
   ----------------------------------------------------------------------------- */
{
  const c = [lonLatToFloor(B.west, B.south), lonLatToFloor(B.east, B.north)];
  const ok = Math.abs(c[0].x + FLOOR_W / 2) < 1e-9 && Math.abs(c[1].z + FLOOR_L / 2) < 1e-9;
  let nan = 0; mapGroup.traverse((o) => { const a = o.geometry?.attributes?.position?.array; if (a) for (const v of a) if (!Number.isFinite(v)) nan++; });
  console.log(`[Map Room] ${BUILD} · floor ${FLOOR_W.toFixed(2)} x ${FLOOR_L.toFixed(2)} m · roads ${MAP.roads.length} · stations ${stations.length} · trains ${trains.length} · corners ${ok ? 'PASS' : 'FAIL'} · NaN ${nan}`);
  window.__startSound = startSound;
  window.__mapRoom = { inputs, castFrom, lifted: () => lifted, renderer, scene, rig, camera, setLift, teleportIdx, showCard, stations, lookAt: (y, p) => { lookYaw = y; lookPitch = p; }, act, message, panel, drawPanel, ready: true };
}
document.getElementById('loading')?.remove();
