// art.js — "Kagaz ki Kashti" (Genuary 2027, Day 6: "Let nature finish it", prompt by Manuel Larino)
// Plain 2D canvas, no libraries. Drafted with Gemini, finished with Claude (30 Dec 2026).
//
// What changed from Gemini's draft (short version):
//  - The screen can resize (phone address bar, turning the phone) without wiping the boats:
//    boats are moved to the same spot in the new layout instead.
//  - Realistic monsoon look: water that visibly flows (drift lines follow flow(x,y,t)),
//    falling rain streaks that lean with the wind, double-ring splashes, foam on the stones,
//    orange street-light reflections, wet concrete curbs.
//  - The paper boat is shaded, bobs, gets darker and blotchy as it soaks, its sail sags,
//    and it really sinks (bubbles) or slips through the grate instead of just vanishing.
//  - Labels no longer pile on top of each other.
//  - Genuary credit painted on the canvas, so "Save PNG" carries it.
//  - Sound only after a tap: soft rain hiss (louder with more rain), a plop when a boat lands,
//    a gurgle when one sinks. Sound button in the bottom bar.

(function () {
  "use strict";

  // =========================================================================
  // 1. COLOURS & CONSTANTS
  // =========================================================================
  const C = {
    water: "#0a1a29", waterHi: "#12304a", puddle: "#06111c",
    curb: "#1a222b", curbLine: "#3a4a5a",
    stone: "#5d666f", stoneDark: "#2c3339", stoneHi: "#a9b6c2",
    grate: "#030609", grateBar: "#59646f",
    violet: "#6a5cff", blue: "#3fa9ff", pink: "#ff4fd8",
    track: "#223447", text: "#e6eef7", muted: "#8aa0b8", lamp: "255,170,70"
  };
  const MAX_BOATS = 5;
  const FIXED_DT = 1 / 60; // physics always moves in identical 1/60 s slices

  // =========================================================================
  // 2. WORLD STATE
  // =========================================================================
  let W = 0, H = 0, isVertical = false, started = false;
  let simTime = 0, lastRawT = null, accumulator = 0;
  let uiHeight = 76;
  let streamRect = { x: 0, y: 0, w: 800, h: 524 };
  let dropZone = { x: 0, y: 0, w: 200, h: 524 };
  let grateRect = { x: 700, y: 100, w: 40, h: 300 };
  let stones = [], puddles = [], lamps = [];
  let boats = [], ripples = [], streaks = [], drift = [], foam = [];
  let bg = null; // pre-drawn background (curbs, water bed, stones, grate): drawn once, copied every frame
  let rainLevel = 0.45, windLevel = 0.35;
  let wind = { vx: 0, vy: 0, targetVx: 20, targetVy: 10, gustTimer: 0, nextGust: 3.5 };
  let rainTimer = 0;
  const sliders = {
    rain: { label: "Rain", x: 0, y: 0, w: 120, color: C.blue, value: rainLevel },
    wind: { label: "Wind", x: 0, y: 0, w: 120, color: C.pink, value: windLevel }
  };
  let soundBtn = { x: 0, y: 0, w: 0, h: 0 };
  let activeSlider = null, hasDroppedAnyBoat = false;

  // =========================================================================
  // 3. SMALL HELPERS
  // =========================================================================
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function angleDiff(from, to) {
    let d = (to - from + Math.PI) % (Math.PI * 2);
    if (d < 0) d += Math.PI * 2;
    return d - Math.PI;
  }
  // A repeatable random generator: the same seed always gives the same numbers,
  // so the curb texture looks identical every time the page loads.
  function seeded(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Stream coordinates: along 0..1 (upstream -> downstream), across -1..1 (one curb -> other curb).
  // Example: along 0.5, across 0 = the middle of the stream, half way down.
  function streamToScreen(along, across) {
    if (isVertical) return { x: streamRect.x + streamRect.w * 0.5 + across * streamRect.w * 0.5, y: streamRect.y + along * streamRect.h };
    return { x: streamRect.x + along * streamRect.w, y: streamRect.y + streamRect.h * 0.5 + across * streamRect.h * 0.5 };
  }
  function screenToStream(x, y) {
    if (isVertical) return { along: (y - streamRect.y) / streamRect.h, across: (x - streamRect.x - streamRect.w * 0.5) / (streamRect.w * 0.5) };
    return { along: (x - streamRect.x) / streamRect.w, across: (y - streamRect.y - streamRect.h * 0.5) / (streamRect.h * 0.5) };
  }
  function inStream(x, y) {
    return x >= streamRect.x && x <= streamRect.x + streamRect.w && y >= streamRect.y && y <= streamRect.y + streamRect.h;
  }

  function makeStonePolygon(radius, seed) {
    const pts = [], sides = 9;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const wob = 0.82 + 0.28 * Math.abs(Math.sin(seed * 13.7 + i * 2.3));
      pts.push({ x: Math.cos(a) * radius * wob, y: Math.sin(a) * radius * wob });
    }
    return pts;
  }

  // =========================================================================
  // 4. LAYOUT (vertical on phones, left -> right on laptops)
  // =========================================================================
  function buildLayout(w, h) {
    W = w; H = h; isVertical = h > w;
    uiHeight = isVertical ? Math.max(86, Math.min(104, h * 0.13)) : Math.max(70, Math.min(84, h * 0.14));
    const playH = H - uiHeight;

    if (isVertical) {
      const bankW = Math.max(22, W * 0.08);
      streamRect = { x: bankW, y: 0, w: W - bankW * 2, h: playH };
      dropZone = { x: streamRect.x + 8, y: streamRect.y + 30, w: streamRect.w - 16, h: streamRect.h * 0.22 };
      const gw = streamRect.w * 0.48, gh = Math.max(28, streamRect.h * 0.055);
      grateRect = { x: streamRect.x + (streamRect.w - gw) * 0.5, y: streamRect.y + streamRect.h - gh - 18, w: gw, h: gh };
    } else {
      const bankH = Math.max(24, playH * 0.09);
      streamRect = { x: 0, y: bankH, w: W, h: playH - bankH * 2 };
      dropZone = { x: streamRect.x + 12, y: streamRect.y + 8, w: streamRect.w * 0.22, h: streamRect.h - 16 };
      const gw = Math.max(32, streamRect.w * 0.045), gh = streamRect.h * 0.52;
      grateRect = { x: streamRect.x + streamRect.w - gw - 20, y: streamRect.y + (streamRect.h - gh) * 0.5, w: gw, h: gh };
    }

    // Bottom bar: Rain and Wind sliders side by side, Sound button on the right
    const padX = Math.max(18, W * 0.05), gap = Math.max(20, W * 0.05);
    const btnW = isVertical ? 64 : 92;
    const sliderW = Math.min(220, (W - padX * 2 - gap * 2 - btnW) * 0.5);
    const sliderY = playH + uiHeight * 0.62;
    Object.assign(sliders.rain, { x: padX, y: sliderY, w: sliderW, value: rainLevel });
    Object.assign(sliders.wind, { x: padX + sliderW + gap, y: sliderY, w: sliderW, value: windLevel });
    soundBtn = { x: W - padX - btnW, y: sliderY - 15, w: btnW, h: 30 };

    const minDim = Math.min(streamRect.w, streamRect.h);
    const stoneSpecs = [
      { along: 0.37, across: -0.34, r: minDim * 0.075, spin: 1 },
      { along: 0.48, across: 0.30, r: minDim * 0.09, spin: -1 },
      { along: 0.61, across: -0.10, r: minDim * 0.08, spin: 1 },
      { along: 0.74, across: 0.42, r: minDim * 0.068, spin: -1 },
      { along: 0.76, across: -0.44, r: minDim * 0.072, spin: 1 }
    ];
    stones = stoneSpecs.map((s, i) => {
      const p = streamToScreen(s.along, s.across), r = clamp(s.r, 16, 42);
      return { x: p.x, y: p.y, r, spin: s.spin, poly: makeStonePolygon(r, i + 1) };
    });
    const puddleSpecs = [
      { along: 0.28, across: 0.48, rx: minDim * 0.16, ry: minDim * 0.11 },
      { along: 0.55, across: -0.58, rx: minDim * 0.18, ry: minDim * 0.12 },
      { along: 0.86, across: 0.06, rx: minDim * 0.15, ry: minDim * 0.15 }
    ];
    puddles = puddleSpecs.map(p => {
      const q = streamToScreen(p.along, p.across);
      return { x: q.x, y: q.y, rx: isVertical ? p.ry : p.rx, ry: isVertical ? p.rx : p.ry };
    });
    // Two street lights on the curb: their orange glow shimmers on the water
    lamps = [0.2, 0.66].map((a, i) => ({ along: a, across: i ? 0.72 : -0.72 }));

    buildBackground();
    makeDrift();
  }

  // ---- Background, drawn once per layout (copying a picture is much cheaper than redrawing it) ----
  function buildBackground() {
    bg = document.createElement("canvas");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    bg.width = Math.max(1, Math.round(W * dpr)); bg.height = Math.max(1, Math.round(H * dpr));
    const g = bg.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const rnd = seeded(606);

    // Wet concrete curbs: flat colour + a few thousand tiny light and dark specks (aggregate stones)
    g.fillStyle = C.curb; g.fillRect(0, 0, W, H);
    const specks = Math.round(W * H / 90);
    for (let i = 0; i < specks; i++) {
      const v = rnd();
      g.fillStyle = v < 0.5 ? "rgba(0,0,0,0.22)" : "rgba(160,180,200,0.07)";
      g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.6, 1 + rnd() * 1.6);
    }
    // Kerb stones: joints every ~90 px along the curb
    g.strokeStyle = "rgba(0,0,0,0.35)"; g.lineWidth = 1;
    for (let a = 0; a < 1; a += 90 / Math.max(streamRect.w, streamRect.h)) {
      g.beginPath();
      if (isVertical) { const y = a * streamRect.h; g.moveTo(0, y); g.lineTo(streamRect.x, y); g.moveTo(streamRect.x + streamRect.w, y); g.lineTo(W, y); }
      else { const x = a * streamRect.w; g.moveTo(x, 0); g.lineTo(x, streamRect.y); g.moveTo(x, streamRect.y + streamRect.h); g.lineTo(x, H - uiHeight); }
      g.stroke();
    }

    // Water: darker at the curbs, a little lighter where it runs fast in the middle
    const grad = isVertical
      ? g.createLinearGradient(streamRect.x, 0, streamRect.x + streamRect.w, 0)
      : g.createLinearGradient(0, streamRect.y, 0, streamRect.y + streamRect.h);
    grad.addColorStop(0, "#050d16"); grad.addColorStop(0.5, C.water); grad.addColorStop(1, "#050d16");
    g.fillStyle = grad; g.fillRect(streamRect.x, streamRect.y, streamRect.w, streamRect.h);
    // Road grit showing through the water
    for (let i = 0; i < specks / 3; i++) {
      g.fillStyle = "rgba(120,150,180,0.035)";
      g.fillRect(streamRect.x + rnd() * streamRect.w, streamRect.y + rnd() * streamRect.h, 1.5, 1.5);
    }
    for (const p of puddles) {
      const pg = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(p.rx, p.ry));
      pg.addColorStop(0, "rgba(2,7,12,0.75)"); pg.addColorStop(1, "rgba(2,7,12,0)");
      g.fillStyle = pg; g.beginPath(); g.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2); g.fill();
    }
    // Wet curb edge: a thin bright line where water meets concrete
    g.strokeStyle = "rgba(140,170,200,0.35)"; g.lineWidth = 1.5; g.beginPath();
    if (isVertical) {
      g.moveTo(streamRect.x, 0); g.lineTo(streamRect.x, streamRect.h);
      g.moveTo(streamRect.x + streamRect.w, 0); g.lineTo(streamRect.x + streamRect.w, streamRect.h);
    } else {
      g.moveTo(0, streamRect.y); g.lineTo(W, streamRect.y);
      g.moveTo(0, streamRect.y + streamRect.h); g.lineTo(W, streamRect.y + streamRect.h);
    }
    g.stroke();

    // Drain grate: a dark hole with metal bars
    g.fillStyle = C.grate; g.fillRect(grateRect.x, grateRect.y, grateRect.w, grateRect.h);
    g.strokeStyle = C.grateBar; g.lineWidth = 3; g.strokeRect(grateRect.x, grateRect.y, grateRect.w, grateRect.h);
    g.lineWidth = 2.5; g.beginPath();
    for (let i = 1; i < 7; i++) {
      if (isVertical) { const bx = grateRect.x + (grateRect.w * i) / 7; g.moveTo(bx, grateRect.y); g.lineTo(bx, grateRect.y + grateRect.h); }
      else { const by = grateRect.y + (grateRect.h * i) / 7; g.moveTo(grateRect.x, by); g.lineTo(grateRect.x + grateRect.w, by); }
    }
    g.stroke();

    // Stones: shaded so they look round and wet (dark underside, light top-left, a sharp shine)
    for (const s of stones) {
      g.save(); g.translate(s.x, s.y);
      g.fillStyle = "rgba(0,0,0,0.35)"; tracePoly(g, s.poly, 3, 4); g.fill();         // shadow in the water
      const sg = g.createRadialGradient(-s.r * 0.35, -s.r * 0.4, s.r * 0.1, 0, 0, s.r * 1.1);
      sg.addColorStop(0, "#8a949e"); sg.addColorStop(0.55, C.stone); sg.addColorStop(1, C.stoneDark);
      g.fillStyle = sg; tracePoly(g, s.poly, 0, 0); g.fill();
      g.strokeStyle = "rgba(20,25,30,0.8)"; g.lineWidth = 1; g.stroke();
      g.fillStyle = "rgba(220,235,250,0.55)";                                           // wet shine
      g.beginPath(); g.ellipse(-s.r * 0.32, -s.r * 0.38, s.r * 0.22, s.r * 0.09, -0.6, 0, Math.PI * 2); g.fill();
      g.restore();
    }
  }
  function tracePoly(g, poly, ox, oy) {
    g.beginPath();
    poly.forEach((p, i) => (i ? g.lineTo(p.x + ox, p.y + oy) : g.moveTo(p.x + ox, p.y + oy)));
    g.closePath();
  }

  // =========================================================================
  // 5. THE FLOW FIELD: flow(x, y, t) -> { vx, vy } in pixels per second
  //    (unchanged in spirit from Gemini's draft: fastest mid-stream, slower in puddles,
  //     split around stones, a swirling eddy behind each stone)
  // =========================================================================
  function flow(x, y, t) {
    const acrossNorm = isVertical
      ? clamp((x - (streamRect.x + streamRect.w * 0.5)) / (streamRect.w * 0.5), -1, 1)
      : clamp((y - (streamRect.y + streamRect.h * 0.5)) / (streamRect.h * 0.5), -1, 1);
    const centerBoost = 1 - 0.68 * acrossNorm * acrossNorm;
    const rainBoost = 0.65 + 0.85 * rainLevel;
    const baseSpeed = 95 * centerBoost * rainBoost;
    const wave = Math.sin((isVertical ? y : x) * 0.014 - t * 1.4) * 14 * rainBoost;
    let vx = isVertical ? wave : baseSpeed;
    let vy = isVertical ? baseSpeed : wave;

    for (const p of puddles) {
      const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry, d2 = dx * dx + dy * dy;
      if (d2 < 1) { const f = 0.72 + 0.28 * d2; vx *= f; vy *= f; }
    }
    for (const s of stones) {
      const dx = x - s.x, dy = y - s.y, dist = Math.hypot(dx, dy) || 0.001;
      const deflectR = s.r * 2.3;
      if (dist < deflectR) {
        const k = (1 - dist / deflectR) * 85 * rainBoost;
        vx += (dx / dist) * k; vy += (dy / dist) * k;
      }
      const ex = isVertical ? s.x : s.x + s.r * 1.75, ey = isVertical ? s.y + s.r * 1.75 : s.y;
      const edx = x - ex, edy = y - ey, ed = Math.hypot(edx, edy) || 0.001, eR = s.r * 1.75;
      if (ed < eR) {
        const fall = 1 - ed / eR;
        const tx = (-edy / ed) * s.spin, ty = (edx / ed) * s.spin;
        vx *= 1 - 0.55 * fall; vy *= 1 - 0.55 * fall;
        const sw = 62 * fall * rainBoost;
        vx += tx * sw - (edx / ed) * 16 * fall;
        vy += ty * sw - (edy / ed) * 16 * fall;
      }
    }
    return { vx, vy };
  }

  // =========================================================================
  // 6. WATER LIFE: drift lines, rain streaks, ripples, foam
  // =========================================================================
  // Drift lines are invisible "specks" carried by flow(). Each frame we draw a short line
  // from where a speck was to where it is now, so you can SEE the current bend round stones.
  function makeDrift() {
    const n = Math.round(clamp(streamRect.w * streamRect.h / 1500, 80, 420) * (window.ART && ART.reducedMotion ? 0.4 : 1));
    drift = [];
    for (let i = 0; i < n; i++) drift.push(newSpeck(true));
  }
  function newSpeck(anywhere) {
    const along = anywhere ? Math.random() : Math.random() * 0.05;
    const p = streamToScreen(along, (Math.random() * 2 - 1) * 0.95);
    return { x: p.x, y: p.y, px: p.x, py: p.y, life: 0, max: 1.5 + Math.random() * 2.5 };
  }
  function updateDrift(dt) {
    for (let i = 0; i < drift.length; i++) {
      const d = drift[i];
      d.px = d.x; d.py = d.y;
      const f = flow(d.x, d.y, simTime);
      d.x += f.vx * dt; d.y += f.vy * dt; d.life += dt;
      let hitStone = false;
      for (const s of stones) if (Math.hypot(d.x - s.x, d.y - s.y) < s.r * 0.9) hitStone = true;
      if (d.life > d.max || hitStone || !inStream(d.x, d.y)) drift[i] = newSpeck(Math.random() < 0.6);
    }
  }

  function updateRain(dt) {
    // Splashes on the water: 2 a second in a drizzle, 30 a second in a downpour
    rainTimer += dt * (2 + rainLevel * 28);
    while (rainTimer >= 1) {
      rainTimer -= 1;
      const rx = streamRect.x + Math.random() * streamRect.w;
      const ry = streamRect.y + Math.random() * streamRect.h;
      const maxR = 10 + Math.random() * (12 + rainLevel * 16);
      ripples.push({ x: rx, y: ry, r: 1, maxR });
      for (const b of boats) {
        if (b.state !== "floating") continue;
        const dx = b.x - rx, dy = b.y - ry, dist = Math.hypot(dx, dy), reach = maxR + b.radius + 14;
        if (dist > 0.1 && dist < reach) {
          const push = (1 - dist / reach) * (16 + rainLevel * 24);
          b.vx += (dx / dist) * push; b.vy += (dy / dist) * push;
          b.wetness = Math.min(1, b.wetness + 0.012 * rainLevel);
        }
      }
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      // Ripples drift with the current, like real ones do
      const f = flow(rp.x, rp.y, simTime);
      rp.x += f.vx * dt * 0.8; rp.y += f.vy * dt * 0.8;
      rp.r += (30 + rainLevel * 20) * dt;
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    // Falling rain streaks over the whole scene. They lean with the wind.
    const want = Math.round((20 + rainLevel * 190) * (window.ART && ART.reducedMotion ? 0.3 : 1));
    while (streaks.length < want) streaks.push(newStreak(true));
    if (streaks.length > want) streaks.length = want;
    for (let i = 0; i < streaks.length; i++) {
      const s = streaks[i];
      s.y += s.v * dt; s.x += (wind.vx * 3) * dt;
      if (s.y > H - uiHeight + 20 || s.x < -40 || s.x > W + 40) streaks[i] = newStreak(false);
    }
  }
  function newStreak(anywhere) {
    return { x: Math.random() * (W + 80) - 40, y: anywhere ? Math.random() * (H - uiHeight) : -30 - Math.random() * 60,
             v: 620 + Math.random() * 380, len: 14 + Math.random() * 18, a: 0.08 + Math.random() * 0.16 };
  }

  function updateWind(dt) {
    wind.gustTimer += dt;
    if (wind.gustTimer >= wind.nextGust) {
      wind.gustTimer = 0; wind.nextGust = 2.8 + Math.random() * 3.5;
      const a = Math.random() * Math.PI * 2, k = (35 + Math.random() * 65) * windLevel;
      wind.targetVx = Math.cos(a) * k; wind.targetVy = Math.sin(a) * k;
    }
    const scale = windLevel < 0.02 ? 0 : 1;
    wind.vx = lerp(wind.vx, wind.targetVx * scale, dt * 1.4);
    wind.vy = lerp(wind.vy, wind.targetVy * scale, dt * 1.4);
  }

  // =========================================================================
  // 7. BOATS
  // =========================================================================
  function spawnBoat(x, y) {
    if (boats.length >= MAX_BOATS) {
      const done = boats.findIndex(b => b.state !== "floating");
      boats.splice(done !== -1 ? done : 0, 1);
    }
    const f = flow(x, y, simTime);
    const blot = [];                                   // where the wet patches will appear on this boat
    for (let i = 0; i < 7; i++) blot.push({ x: (Math.random() * 2 - 1) * 13, y: (Math.random() * 2 - 1) * 6, r: 3 + Math.random() * 5, at: Math.random() * 0.7 });
    boats.push({
      x, y, vx: f.vx * 0.4, vy: f.vy * 0.4,
      angle: (isVertical ? Math.PI * 0.5 : 0) + (Math.random() - 0.5) * 0.35,
      radius: 13, wetness: 0, age: 0, state: "floating", endText: "", endTime: 0,
      path: [{ x, y }], pathTimer: 0, stuckTimer: 0, lastPX: x, lastPY: y,
      nearStone: false, nearBank: false, bob: Math.random() * 10, blot, born: simTime
    });
    hasDroppedAnyBoat = true;
    sound.plop();
  }

  function finish(b, state, text) {
    b.state = state; b.endTime = simTime;
    b.path.push({ x: b.x, y: b.y });
    b.endText = "Nature finished it: " + text + " after " + Math.round(b.age) + " s";
    if (state === "sunk") sound.gurgle();
    if (state === "grate") sound.clunk();
  }

  function stepPhysics(dt) {
    simTime += dt;
    updateWind(dt);
    updateRain(dt);
    updateDrift(dt);

    for (const b of boats) {
      if (b.state !== "floating") continue;
      b.age += dt; b.nearStone = false; b.nearBank = false;

      // 1) Water + wind. A wet boat sits lower, so the wind catches it less.
      const f = flow(b.x, b.y, simTime);
      const sail = 0.65 * (1 - b.wetness * 0.6);
      const drag = 1 - b.wetness * 0.25;
      const tvx = (f.vx + wind.vx * sail) * drag, tvy = (f.vy + wind.vy * sail) * drag;
      b.vx += (tvx - b.vx) * 3.2 * dt;
      b.vy += (tvy - b.vy) * 3.2 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;

      const sp = Math.hypot(b.vx, b.vy);
      if (sp > 4) b.angle += angleDiff(b.angle, Math.atan2(b.vy, b.vx)) * Math.min(1, dt * 4.5);

      // 2) Bump off stones
      for (const s of stones) {
        const dx = b.x - s.x, dy = b.y - s.y, dist = Math.hypot(dx, dy) || 0.001, min = s.r + b.radius;
        if (dist < min) {
          const nx = dx / dist, ny = dy / dist;
          b.x = s.x + nx * min; b.y = s.y + ny * min;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.35 * vn * nx; b.vy -= 1.35 * vn * ny; }
          b.vx *= 0.82; b.vy *= 0.82; b.nearStone = true;
          b.wetness = Math.min(1, b.wetness + 0.05 * dt);   // rubbing on a stone splashes it a little (0.05 a second)
        }
      }
      // 3) Stay between the curbs
      if (isVertical) {
        const L = streamRect.x + b.radius, R = streamRect.x + streamRect.w - b.radius;
        if (b.x < L) { b.x = L; b.vx = Math.abs(b.vx) * 0.4; b.nearBank = true; }
        else if (b.x > R) { b.x = R; b.vx = -Math.abs(b.vx) * 0.4; b.nearBank = true; }
        if (b.y < streamRect.y + b.radius) { b.y = streamRect.y + b.radius; b.vy = Math.abs(b.vy) * 0.4; }
      } else {
        const T = streamRect.y + b.radius, B = streamRect.y + streamRect.h - b.radius;
        if (b.y < T) { b.y = T; b.vy = Math.abs(b.vy) * 0.4; b.nearBank = true; }
        else if (b.y > B) { b.y = B; b.vy = -Math.abs(b.vy) * 0.4; b.nearBank = true; }
        if (b.x < streamRect.x + b.radius) { b.x = streamRect.x + b.radius; b.vx = Math.abs(b.vx) * 0.4; }
      }
      // 4) Breadcrumbs for the final path
      b.pathTimer += dt;
      if (b.pathTimer >= 0.12) { b.pathTimer = 0; b.path.push({ x: b.x, y: b.y }); }
      // 5) Paper soaks up water; more rain = faster
      b.wetness += (0.022 + rainLevel * 0.048) * dt;

      // 6) The three endings
      if (b.wetness >= 1) { b.wetness = 1; finish(b, "sunk", "soaked and sunk"); continue; }
      const inGrate = b.x >= grateRect.x && b.x <= grateRect.x + grateRect.w && b.y >= grateRect.y && b.y <= grateRect.y + grateRect.h;
      const pastEnd = isVertical ? b.y > streamRect.y + streamRect.h - b.radius : b.x > streamRect.x + streamRect.w - b.radius;
      if (inGrate || pastEnd) { finish(b, "grate", inGrate ? "through the grate" : "washed downstream"); continue; }
      if (Math.hypot(b.x - b.lastPX, b.y - b.lastPY) > 22) { b.lastPX = b.x; b.lastPY = b.y; b.stuckTimer = 0; b.stuckAt = ""; }
      else {
        b.stuckTimer += dt;
        if (b.nearStone) b.stuckAt = "at a stone"; else if (b.nearBank && !b.stuckAt) b.stuckAt = "at the curb";
        if (b.stuckTimer >= 4.2) finish(b, "stuck", "stuck " + (b.stuckAt || "in an eddy"));
      }
    }
  }

  // =========================================================================
  // 8. DRAWING
  // =========================================================================
  function drawWater(ctx) {
    ctx.drawImage(bg, 0, 0, W, H);

    // Street-light reflections: a soft orange pool on the water, broken into little glints
    // that slide with the current and flicker, the way light breaks up on moving water.
    const fx = isVertical ? 0 : 1, fy = isVertical ? 1 : 0;   // the direction the water flows
    for (const l of lamps) {
      const p = streamToScreen(l.along, l.across);
      const R = Math.min(streamRect.w, streamRect.h) * 0.22;
      const pool = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R);
      pool.addColorStop(0, "rgba(" + C.lamp + ",0.10)"); pool.addColorStop(1, "rgba(" + C.lamp + ",0)");
      ctx.fillStyle = pool; ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);
      ctx.lineWidth = 1.6; ctx.lineCap = "round";
      for (let k = 0; k < 16; k++) {
        const slide = ((simTime * 0.35 + k * 0.137) % 1) * 2 - 1;      // -1..1, moving downstream
        const side = Math.sin(k * 12.9898) * 0.8;                       // fixed spread across
        const dist = Math.hypot(slide, side);
        if (dist > 1) continue;
        const flick = 0.5 + 0.5 * Math.sin(simTime * (5 + k % 4) + k * 2.1);
        const a = (1 - dist) * flick * 0.55 * (1 - rainLevel * 0.3);
        const cx = p.x + (fx * slide - fy * side) * R * 0.7, cy = p.y + (fy * slide + fx * side) * R * 0.7;
        const len = 4 + (1 - dist) * 9;
        ctx.strokeStyle = "rgba(" + C.lamp + "," + a.toFixed(3) + ")";
        ctx.beginPath(); ctx.moveTo(cx - fx * len / 2, cy - fy * len / 2); ctx.lineTo(cx + fx * len / 2, cy + fy * len / 2); ctx.stroke();
      }
      // the lamp's glow on the curb itself
      const c = streamToScreen(l.along, l.across > 0 ? 1.12 : -1.12);
      const lg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, 60);
      lg.addColorStop(0, "rgba(" + C.lamp + ",0.16)"); lg.addColorStop(1, "rgba(" + C.lamp + ",0)");
      ctx.fillStyle = lg; ctx.fillRect(c.x - 60, c.y - 60, 120, 120);
    }

    // Drift lines: the current made visible
    ctx.lineWidth = 1; ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(150,200,240,0.22)";
    ctx.beginPath();
    for (const d of drift) {
      const fade = Math.sin(Math.PI * d.life / d.max);
      if (fade < 0.2) continue;
      const dx = d.x - d.px, dy = d.y - d.py;
      ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - dx * 7, d.y - dy * 7);
    }
    ctx.stroke();

    // Foam: white flecks piling up on the upstream side of each stone
    const up = isVertical ? { x: 0, y: -1 } : { x: -1, y: 0 };
    for (let i = 0; i < stones.length; i++) {
      const s = stones[i];
      for (let k = 0; k < 9; k++) {
        const ang = Math.atan2(up.y, up.x) + (k - 4) * 0.28 + Math.sin(simTime * 2 + k + i) * 0.08;
        const rr = s.r + 3 + Math.abs(Math.sin(simTime * 3.1 + k * 2 + i)) * (3 + rainLevel * 4);
        ctx.fillStyle = "rgba(220,235,250," + (0.18 + 0.25 * rainLevel).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(s.x + Math.cos(ang) * rr, s.y + Math.sin(ang) * rr, 1.2 + (k % 3) * 0.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Water pouring into the grate: dashes sliding towards it
    const gc = { x: grateRect.x + grateRect.w / 2, y: grateRect.y + grateRect.h / 2 };
    ctx.strokeStyle = "rgba(150,200,240,0.25)"; ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const ph = (simTime * 0.9 + k / 10) % 1;
      const spread = (k / 9 - 0.5) * (isVertical ? grateRect.w : grateRect.h) * 1.2;
      const back = (1 - ph) * 40;
      const x0 = isVertical ? gc.x + spread * (0.6 + ph * 0.4) : gc.x - grateRect.w / 2 - back;
      const y0 = isVertical ? gc.y - grateRect.h / 2 - back : gc.y + spread * (0.6 + ph * 0.4);
      if (isVertical) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + 7); } else { ctx.moveTo(x0, y0); ctx.lineTo(x0 + 7, y0); }
    }
    ctx.stroke();

    // Raindrop splashes: a bright inner ring and a faint outer ring
    for (const rp of ripples) {
      const k = 1 - rp.r / rp.maxR;
      ctx.strokeStyle = "rgba(170,215,255," + (k * 0.5).toFixed(2) + ")"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
      if (rp.r > 5) {
        ctx.strokeStyle = "rgba(170,215,255," + (k * 0.22).toFixed(2) + ")"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * 0.55, 0, Math.PI * 2); ctx.stroke();
      }
      if (k > 0.85) { ctx.fillStyle = "rgba(220,240,255,0.6)"; ctx.fillRect(rp.x - 1, rp.y - 1, 2, 2); }
    }
  }

  function drawDropZone(ctx) {
    ctx.save();
    const pulse = hasDroppedAnyBoat ? 0.35 : 0.6 + 0.4 * Math.sin(simTime * 3);
    ctx.strokeStyle = "rgba(106,92,255," + pulse.toFixed(2) + ")";
    ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]);
    ctx.strokeRect(dropZone.x, dropZone.y, dropZone.w, dropZone.h);
    ctx.setLineDash([]);
    ctx.fillStyle = hasDroppedAnyBoat ? "rgba(230,238,247,0.45)" : C.text;
    ctx.font = "600 13px Geist, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(106,92,255,0.9)"; ctx.shadowBlur = hasDroppedAnyBoat ? 0 : 10;
    ctx.fillText("Tap here to set a boat in the rain", dropZone.x + dropZone.w / 2, dropZone.y + dropZone.h / 2);
    ctx.restore();
  }

  // The kagaz ki kashti seen from above: two hull sides, the folded sail ridge in the middle.
  // Light comes from the top-left, so one side is lighter than the other.
  function drawBoat(ctx, b) {
    const since = simTime - b.endTime;
    let scale = 1, alpha = 1;
    if (b.state === "sunk") { scale = Math.max(0.55, 1 - since * 0.3); alpha = Math.max(0, 1 - since / 1.6); }
    if (b.state === "grate") { scale = Math.max(0.2, 1 - since * 1.2); alpha = Math.max(0, 1 - since / 0.8); }

    if (b.state === "sunk") {   // soggy mark left on the water + rising bubbles
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle);
      ctx.fillStyle = "rgba(120,140,160,0.22)"; ctx.strokeStyle = "rgba(170,190,210,0.4)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(3, -6); ctx.lineTo(-10, -2); ctx.lineTo(-5, 6); ctx.lineTo(6, 5); ctx.closePath();
      ctx.fill(); ctx.stroke(); ctx.restore();
      if (since < 3) for (let k = 0; k < 5; k++) {
        const ph = (since * 0.9 + k * 0.21) % 1;
        ctx.strokeStyle = "rgba(200,225,250," + ((1 - ph) * 0.6).toFixed(2) + ")";
        ctx.beginPath(); ctx.arc(b.x + Math.sin(k * 2.1) * 8, b.y + Math.cos(k * 1.3) * 6, 1 + ph * 3, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (alpha <= 0) return;

    const w = b.wetness;
    const bobT = simTime * 2.2 + b.bob;
    const sag = 1 - w * 0.35;                    // the sail ridge sags as the paper softens
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle + Math.sin(bobT) * 0.05);
    const sc = scale * (1 + Math.sin(bobT * 1.3) * 0.02);
    ctx.scale(sc, sc);

    // Shadow and a dim reflection on the water
    ctx.fillStyle = "rgba(0,0,0," + (0.35 - w * 0.2).toFixed(2) + ")";
    hull(ctx, 3, 4, 1); ctx.fill();

    // Paper colour: crisp white -> damp grey-blue, and a little see-through when soaked
    const top = "rgb(" + Math.round(lerp(250, 128, w)) + "," + Math.round(lerp(250, 150, w)) + "," + Math.round(lerp(246, 172, w)) + ")";
    const side = "rgb(" + Math.round(lerp(205, 96, w)) + "," + Math.round(lerp(212, 116, w)) + "," + Math.round(lerp(222, 140, w)) + ")";
    ctx.globalAlpha = alpha * (1 - w * 0.25);
    // light side (top in the boat's own frame)
    ctx.fillStyle = top; ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(7, -8.5 * (1 + w * 0.08)); ctx.lineTo(-7, -8.5 * (1 + w * 0.08)); ctx.lineTo(-17, 0); ctx.closePath(); ctx.fill();
    // shade side
    ctx.fillStyle = side; ctx.beginPath();
    ctx.moveTo(17, 0); ctx.lineTo(7, 8.5); ctx.lineTo(-7, 8.5); ctx.lineTo(-17, 0); ctx.closePath(); ctx.fill();

    // Wet patches soak in one by one (each has its own moment, "at")
    ctx.save(); hull(ctx, 0, 0, 1); ctx.clip();
    for (const p of b.blot) {
      const k = clamp((w - p.at) / 0.3, 0, 1);
      if (k <= 0) continue;
      ctx.fillStyle = "rgba(60,80,105," + (k * 0.35).toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * k), 0, Math.PI * 2); ctx.fill();
    }
    // water line creeping up the hull edge
    ctx.strokeStyle = "rgba(40,70,100," + (w * 0.6).toFixed(2) + ")"; ctx.lineWidth = 1 + w * 3;
    hull(ctx, 0, 0, 1); ctx.stroke();
    ctx.restore();

    // Fold lines
    ctx.strokeStyle = "rgba(110,130,155," + (0.9 - w * 0.4).toFixed(2) + ")"; ctx.lineWidth = 0.9;
    hull(ctx, 0, 0, 1); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(7, -8.5); ctx.lineTo(0, -3); ctx.lineTo(-7, -8.5);
    ctx.moveTo(7, 8.5); ctx.lineTo(0, 3); ctx.lineTo(-7, 8.5);
    ctx.stroke();
    // The sail: the tall triangle in the middle, seen from above as a thin diamond with a bright ridge
    ctx.fillStyle = top;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(0, -4.5 * sag); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = side;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(0, 4.5 * sag); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255," + (0.9 - w * 0.7).toFixed(2) + ")"; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-8, 0); ctx.stroke();
    ctx.restore();
  }
  function hull(ctx, ox, oy, k) {
    ctx.beginPath();
    ctx.moveTo(17 * k + ox, oy); ctx.lineTo(7 * k + ox, -8.5 * k + oy); ctx.lineTo(-7 * k + ox, -8.5 * k + oy);
    ctx.lineTo(-17 * k + ox, oy); ctx.lineTo(-7 * k + ox, 8.5 * k + oy); ctx.lineTo(7 * k + ox, 8.5 * k + oy);
    ctx.closePath();
  }

  const endColour = s => (s === "grate" ? C.blue : s === "sunk" ? C.pink : C.violet);

  function drawPaths(ctx) {
    for (const b of boats) {
      if (b.state === "floating" || b.path.length < 2) continue;
      const col = endColour(b.state);
      // neon: wide and faint, then thin and bright (no blur, so it stays fast on phones)
      for (const [lw, a] of [[6, 0.15], [3, 0.35], [1.4, 1]]) {
        ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.lineJoin = "round";
        ctx.beginPath(); ctx.moveTo(b.path[0].x, b.path[0].y);
        for (let j = 1; j < b.path.length; j++) ctx.lineTo(b.path[j].x, b.path[j].y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.path[0].x, b.path[0].y, 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawLabels(ctx) {
    ctx.font = "12px Geist, system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const placed = [];
    const maxW = W - 16;
    for (const b of boats) {
      if (b.state === "floating" || !b.endText) continue;
      let text = b.endText;
      if (ctx.measureText(text).width + 14 > maxW) text = text.replace("Nature finished it: ", "");
      const bw = ctx.measureText(text).width + 14, bh = 22;
      let lx = clamp(b.x - bw / 2, 8, W - bw - 8);
      let ly = clamp(b.y - 34, 8, H - uiHeight - bh - 8);
      // move up (or down) until it no longer overlaps an earlier label
      for (let tries = 0; tries < 8; tries++) {
        const hit = placed.find(p => lx < p.x + p.w && lx + bw > p.x && ly < p.y + p.h + 3 && ly + bh + 3 > p.y);
        if (!hit) break;
        ly = hit.y - bh - 4;
        if (ly < 8) ly = hit.y + hit.h + 4;
      }
      placed.push({ x: lx, y: ly, w: bw, h: bh });
      const col = endColour(b.state);
      ctx.fillStyle = "rgba(5,6,10,0.88)"; ctx.fillRect(lx, ly, bw, bh);
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.strokeRect(lx + 0.5, ly + 0.5, bw - 1, bh - 1);
      ctx.fillStyle = C.text; ctx.fillText(text, lx + 7, ly + bh / 2);
    }
  }

  function drawRainStreaks(ctx) {
    const lean = clamp(wind.vx * 3 / 800, -0.6, 0.6);  // how far a streak leans for each pixel it falls
    ctx.lineWidth = 1; ctx.lineCap = "round";
    for (const a of [0.08, 0.16, 0.24]) {               // three brightness groups = three draw calls only
      ctx.strokeStyle = "rgba(190,220,255," + a + ")"; ctx.beginPath();
      for (const s of streaks) {
        if (Math.abs(s.a - a) > 0.04) continue;
        ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - lean * s.len, s.y - s.len);
      }
      ctx.stroke();
    }
  }

  function drawSlider(ctx, s) {
    ctx.font = "600 12px Geist, system-ui, sans-serif"; ctx.fillStyle = C.text; ctx.textAlign = "left"; ctx.textBaseline = "bottom";
    ctx.fillText(s.label, s.x, s.y - 12);
    ctx.fillStyle = C.muted; ctx.textAlign = "right"; ctx.fillText(Math.round(s.value * 100) + "%", s.x + s.w, s.y - 12);
    ctx.lineCap = "round"; ctx.lineWidth = 4;
    ctx.strokeStyle = C.track; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + s.w, s.y); ctx.stroke();
    const kx = s.x + s.w * s.value;
    ctx.strokeStyle = s.color; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(kx, s.y); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(kx, s.y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  function drawUI(ctx) {
    const y0 = H - uiHeight;
    ctx.fillStyle = "#05060A"; ctx.fillRect(0, y0, W, uiHeight);
    ctx.strokeStyle = "rgba(106,92,255,0.45)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, y0 + 0.5); ctx.lineTo(W, y0 + 0.5); ctx.stroke();
    drawSlider(ctx, sliders.rain); drawSlider(ctx, sliders.wind);

    // Sound button
    const s = soundBtn, on = sound.on;
    ctx.strokeStyle = on ? C.blue : "rgba(138,160,184,0.6)"; ctx.lineWidth = 1;
    ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
    ctx.fillStyle = on ? C.text : C.muted; ctx.font = "600 12px Geist, system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(isVertical ? (on ? "🔊 On" : "🔇 Off") : (on ? "🔊 Sound on" : "🔇 Sound off"), s.x + s.w / 2, s.y + s.h / 2);

    // Credit line (painted on the art so Save PNG keeps it)
    ctx.font = "10.5px Geist, system-ui, sans-serif"; ctx.fillStyle = "rgba(138,160,184,0.85)";
    ctx.textAlign = "left"; ctx.textBaseline = "top";
    const credit = isVertical
      ? "Genuary 2027 · Day 6 · prompt by Manuel Larino"
      : "Genuary 2027 · Day 6 · “Let nature finish it” (prompt by Manuel Larino) · Kagaz ki Kashti · Invent + Discover";
    ctx.fillText(credit, Math.max(18, W * 0.05), y0 + 7);
    ctx.textAlign = "right";
    if (!isVertical) ctx.fillText("Boats " + boats.length + " / " + MAX_BOATS, W - Math.max(18, W * 0.05), y0 + 7);
  }

  // =========================================================================
  // 9. SOUND (made in code with Web Audio; nothing plays until the first tap)
  // =========================================================================
  const sound = {
    ac: null, on: false, rain: null, master: null, lastDraw: 0,
    start() {
      if (this.ac) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ac = (this.ac = new AC());
      this.master = ac.createGain(); this.master.gain.value = 0.9; this.master.connect(ac.destination);
      // Rain hiss: 2 seconds of random numbers (white noise), looped, then filtered to sound like rain on water
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500;
      const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 5200;
      this.rain = ac.createGain(); this.rain.gain.value = 0;
      src.connect(hp); hp.connect(lp); lp.connect(this.rain); this.rain.connect(this.master); src.start();
      this.noise = buf;
      this.on = true;
      // If the art stops drawing (Pause button, hidden tab), fade the sound out
      setInterval(() => {
        if (!this.ac) return;
        const idle = performance.now() - this.lastDraw > 300;
        this.master.gain.setTargetAtTime(this.on && !idle ? 0.9 : 0, this.ac.currentTime, 0.1);
      }, 150);
    },
    toggle() { if (!this.ac) { this.start(); return; } this.on = !this.on; if (this.on) this.ac.resume(); },
    tick() {
      this.lastDraw = performance.now();
      if (this.ac && this.rain) this.rain.gain.setTargetAtTime(0.015 + rainLevel * 0.11, this.ac.currentTime, 0.3);
    },
    // a "plop": a short sine wave that drops in pitch fast (example: 520 Hz -> 140 Hz in 0.12 s)
    plop() {
      const ac = this.ac; if (!ac || !this.on) return;
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.12);
      g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.2);
    },
    gurgle() {
      const ac = this.ac; if (!ac || !this.on) return;
      for (let k = 0; k < 4; k++) {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + k * 0.11;
        o.frequency.setValueAtTime(300 + Math.random() * 200, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.09);
        g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 0.12);
      }
    },
    clunk() {
      const ac = this.ac; if (!ac || !this.on) return;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
      s.buffer = this.noise; f.type = "lowpass"; f.frequency.value = 600;
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random()); s.stop(t + 0.4);
    }
  };

  // =========================================================================
  // 10. POINTER INPUT
  // =========================================================================
  const hitSlider = (s, x, y) => x >= s.x - 14 && x <= s.x + s.w + 14 && Math.abs(y - s.y) <= 24;
  function setSliderFromX(key, x) {
    const s = sliders[key];
    s.value = clamp((x - s.x) / s.w, 0, 1);
    if (key === "rain") rainLevel = s.value; else windLevel = s.value;
  }

  // Move everything to the same place in a new layout (phone turned, address bar hidden...)
  function relayout(w, h) {
    // Example: a boat half way down the stream, near the left curb, is along 0.5, across -0.8;
    // after the phone turns it is drawn at along 0.5, across -0.8 of the NEW stream.
    const saved = boats.map(b => ({ b, p: screenToStream(b.x, b.y), path: b.path.map(q => screenToStream(q.x, q.y)), last: screenToStream(b.lastPX, b.lastPY) }));
    buildLayout(w, h);
    for (const s of saved) {
      const p = streamToScreen(s.p.along, s.p.across); s.b.x = p.x; s.b.y = p.y;
      s.b.path = s.path.map(q => streamToScreen(q.along, q.across));
      const l = streamToScreen(s.last.along, s.last.across); s.b.lastPX = l.x; s.b.lastPY = l.y;
      s.b.angle = isVertical ? Math.PI / 2 : 0;
    }
    ripples = []; streaks = [];
  }

  // =========================================================================
  // 11. PUBLIC INTERFACE (used by the shared Genuary runner)
  // =========================================================================
  window.ART = {
    setup(ctx, w, h) {
      if (!started) {
        started = true;
        buildLayout(w, h);
        // ?t=12 (used for thumbnails): fast-forward with three boats so the still isn't empty
        const t = new URLSearchParams(location.search).get("t");
        if (t !== null) {
          const zone = (a, c) => streamToScreen(a, c);
          [[0.05, -0.3], [0.08, 0.35], [0.12, 0.0]].forEach(([a, c], i) => { const p = zone(a, c); spawnBoat(p.x, p.y); boats[i].born = 0; });
          for (let i = 0, n = Math.round(parseFloat(t) * 60); i < n; i++) stepPhysics(FIXED_DT);
          lastRawT = parseFloat(t);
        }
      } else if (w !== W || h !== H) relayout(w, h);
    },

    draw(ctx, t, w, h) {
      if (w !== W || h !== H) relayout(w, h);
      if (lastRawT === null) lastRawT = t;
      const dt = clamp(t - lastRawT, 0, 0.1);   // the runner gives t in seconds; a long pause counts as 0.1 s
      lastRawT = t;
      accumulator += dt;
      while (accumulator >= FIXED_DT) { stepPhysics(FIXED_DT); accumulator -= FIXED_DT; }
      sound.tick();

      drawWater(ctx);
      drawDropZone(ctx);
      drawPaths(ctx);
      for (const b of boats) drawBoat(ctx, b);
      drawRainStreaks(ctx);
      drawLabels(ctx);
      drawUI(ctx);
    },

    pointer(x, y, type) {
      if (type === "down") {
        // Browsers only allow sound after a tap, so the first tap anywhere starts it.
        // After that, the Sound button switches it off and on.
        const s = soundBtn;
        const onBtn = x >= s.x && x <= s.x + s.w && y >= s.y - 8 && y <= s.y + s.h + 8;
        const first = !sound.ac;
        sound.start();
        if (onBtn) { if (!first) sound.toggle(); return; }
        if (hitSlider(sliders.rain, x, y)) { activeSlider = "rain"; setSliderFromX("rain", x); return; }
        if (hitSlider(sliders.wind, x, y)) { activeSlider = "wind"; setSliderFromX("wind", x); return; }
        if (x >= dropZone.x && x <= dropZone.x + dropZone.w && y >= dropZone.y && y <= dropZone.y + dropZone.h) spawnBoat(x, y);
      } else if (type === "move") {
        if (activeSlider) setSliderFromX(activeSlider, x);
      } else if (type === "up") activeSlider = null;
    }
  };
})();
