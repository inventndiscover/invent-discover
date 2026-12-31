// art.js — "Rule Breaker" (Genuary 2027, Day 8: "Sol LeWitt would NEVER." prompt by steviep)
// Shapes, layout and rule logic drafted with Gemini; neon glow, fixes, A4 hooks and testing finished with Claude.
// Pure vanilla JavaScript. No libraries, no network calls, no shadowBlur.

(function () {
  // =========================================================================
  // 1. COLOURS, FONTS & RULE OPTIONS
  // =========================================================================
  const COLORS = {
    bg: "#05060A",
    panel: "#0B0D15",
    wallBg: "#070910",
    border: "#23283B",
    grid: "rgba(120,110,255,0.07)",
    obeyCore: "#E8ECFF",   // obedient line: cool white core…
    obeyHalo: "#6A8CFF",   // …with a blue-violet halo
    text: "#ECEFF8",
    muted: "#8B93AE",
    violet: "#6a5cff",
    blue: "#3fa9ff",
    pink: "#ff4fd8"
  };
  const FONT = "Geist, system-ui, -apple-system, sans-serif";
  const MONO = "'Geist Mono', ui-monospace, monospace";

  // The building blocks of our own drawing rules (not copied from any LeWitt wall drawing).
  const WHAT_OPTIONS = [
    { id: "lines", label: "Lines", phrase: "straight lines" },
    { id: "arcs", label: "Arcs", phrase: "arcs" },
    { id: "squares", label: "Squares", phrase: "squares" },
    { id: "dots", label: "Dots", phrase: "dots" }
  ];
  const FROM_OPTIONS = [
    { id: "centre", label: "Centre", phrase: "the centre" },
    { id: "corners", label: "Corners", phrase: "the corners" },
    { id: "edges", label: "Edges", phrase: "the edges" },
    { id: "random", label: "Random", phrase: "random points" }
  ];
  const TO_OPTIONS = [
    { id: "random", label: "Random", phrase: "random points" },
    { id: "opposite", label: "Opposite", phrase: "the opposite side" },
    { id: "nearest", label: "Nearest", phrase: "the nearest neighbour" }
  ];

  // =========================================================================
  // 2. SEEDED RANDOM NUMBER GENERATOR (mulberry32)
  // =========================================================================
  // Math.random() gives different numbers every time. A "seeded" generator starts
  // from one whole number (the seed) and runs the same maths on it each time.
  //   const a = createSeededRandom(42); a(); a();   // 0.6011…, 0.4482…
  //   const b = createSeededRandom(42); b(); b();   // 0.6011…, 0.4482… (the same!)
  // So the same rule + seed always gives the same drawing: on a phone, a laptop or an A4 print.
  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return function nextRandom() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // =========================================================================
  // 3. APP STATE
  // =========================================================================
  const state = {
    whatIndex: 0, count: 160, fromIndex: 1, toIndex: 0, seed: 2027, rebel: 0,
    marks: [], drawnCount: 0, isAnimating: true, lastTime: null,
    history: [], hitboxes: [], activeSlider: null, layout: null,
    started: false,          // FIX: setup() runs again on every resize; only the first run resets things
    ctx: null, w: 0, h: 0,   // remembered so a tap can redraw when the page isn't animating (reduced motion)
    still: false             // true for reduced motion or a frozen ?t= frame: no line-by-line animation
  };

  // A link can carry a rule, e.g. ?what=0&n=160&from=1&to=0&seed=2027&rebel=35
  // so the same drawing opens for anyone (and for our test screenshots).
  (function readLink() {
    const p = new URLSearchParams(location.search);
    const int = (k, lo, hi) => { const v = parseInt(p.get(k), 10); return isNaN(v) ? null : Math.max(lo, Math.min(hi, v)); };
    const v = { what: int("what", 0, 3), n: int("n", 10, 1000), from: int("from", 0, 3), to: int("to", 0, 2), seed: int("seed", 0, 99999999), rebel: int("rebel", 0, 100) };
    if (v.what !== null) state.whatIndex = v.what;
    if (v.n !== null) state.count = v.n;
    if (v.from !== null) state.fromIndex = v.from;
    if (v.to !== null) state.toIndex = v.to;
    if (v.seed !== null) state.seed = v.seed;
    if (v.rebel !== null) state.rebel = v.rebel / 100;
  })();
  function writeLink() {
    try {
      const q = `?what=${state.whatIndex}&n=${state.count}&from=${state.fromIndex}&to=${state.toIndex}&seed=${state.seed}&rebel=${Math.round(state.rebel * 100)}`;
      history.replaceState(null, "", location.pathname + q);
    } catch (e) { /* some previews block this; the tool still works */ }
  }

  // =========================================================================
  // 4. GENERATING THE DRAWING DATA (0..1 COORDINATES)
  // =========================================================================
  // Every point is stored from 0 to 1 (0 = left/top of the wall, 1 = right/bottom),
  // so one drawing scales to a phone, a thumbnail or an A4 sheet.
  function pickStartPoint(fromId, rng) {
    if (fromId === "centre") return { x: 0.5, y: 0.5, side: -1 };
    if (fromId === "corners") {
      const corners = [{ x: 0, y: 0, side: 0 }, { x: 1, y: 0, side: 1 }, { x: 1, y: 1, side: 2 }, { x: 0, y: 1, side: 3 }];
      return corners[Math.floor(rng() * 4)];
    }
    if (fromId === "edges") {
      const side = Math.floor(rng() * 4), pos = rng();
      if (side === 0) return { x: pos, y: 0, side: 0 };
      if (side === 1) return { x: 1, y: pos, side: 1 };
      if (side === 2) return { x: pos, y: 1, side: 2 };
      return { x: 0, y: pos, side: 3 };
    }
    return { x: rng(), y: rng(), side: -1 };
  }

  function pickOppositePoint(start, fromId, rng) {
    if (fromId === "edges") {
      const pos = rng();
      if (start.side === 0) return { x: pos, y: 1 };
      if (start.side === 1) return { x: 0, y: pos };
      if (start.side === 2) return { x: pos, y: 0 };
      return { x: 1, y: pos };
    }
    if (fromId === "corners") {
      const targetX = start.x === 0 ? 1 : 0, targetY = start.y === 0 ? 1 : 0;
      if (rng() < 0.5) return { x: targetX, y: Math.abs(targetY - rng() * 0.45) };
      return { x: Math.abs(targetX - rng() * 0.45), y: targetY };
    }
    if (fromId === "centre") {
      const edge = Math.floor(rng() * 4), pos = rng();
      if (edge === 0) return { x: pos, y: 0 };
      if (edge === 1) return { x: 1, y: pos };
      if (edge === 2) return { x: pos, y: 1 };
      return { x: 0, y: pos };
    }
    const acrossX = start.x < 0.5 ? 1 : 0, acrossY = start.y < 0.5 ? 1 : 0;
    if (rng() < 0.5) return { x: acrossX, y: 1 - start.y };
    return { x: 1 - start.x, y: acrossY };
  }

  // Build all marks for one rule + seed. Each mark also rolls its own "rebel personality"
  // up front, so moving the Rebel slider changes the SAME drawing instead of a new one.
  function generateMarks(config) {
    const rng = createSeededRandom(config.seed);
    const fromId = FROM_OPTIONS[config.fromIndex].id;
    const toId = TO_OPTIONS[config.toIndex].id;
    const count = config.count;

    const starts = [];
    for (let i = 0; i < count; i++) starts.push(pickStartPoint(fromId, rng));
    const fallbackTargets = [];
    for (let i = 0; i < Math.min(count, 48); i++) fallbackTargets.push({ x: rng(), y: rng() });

    const accentChoices = [COLORS.violet, COLORS.blue, COLORS.pink];
    const marks = [];
    for (let i = 0; i < count; i++) {
      const start = starts[i];
      let end;
      if (toId === "random") end = { x: rng(), y: rng() };
      else if (toId === "opposite") end = pickOppositePoint(start, fromId, rng);
      else {
        // nearest neighbour: the closest other start point that isn't in the same spot
        let bestDist = Infinity, bestPoint = null;
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          const dx = starts[j].x - start.x, dy = starts[j].y - start.y, d2 = dx * dx + dy * dy;
          if (d2 > 0.0001 && d2 < bestDist) { bestDist = d2; bestPoint = starts[j]; }
        }
        if (!bestPoint) bestPoint = fallbackTargets[i % fallbackTargets.length];
        end = { x: bestPoint.x, y: bestPoint.y };
      }
      marks.push({
        x1: start.x, y1: start.y, x2: end.x, y2: end.y,
        rebelThreshold: rng(),
        wobbleA: (rng() - 0.5) * 2, wobbleB: (rng() - 0.5) * 2, wobbleC: (rng() - 0.5) * 2,
        curveSign: rng() < 0.5 ? -1 : 1,
        curveStrength: 0.4 + rng() * 0.8,
        rebelColor: accentChoices[Math.floor(rng() * accentChoices.length)],
        overshootAmt: 0.14 + rng() * 0.32,
        overshootAngle: rng() * Math.PI * 2,
        skipRoll: rng(), noRoll: rng(),
        noAngle: (rng() - 0.5) * 0.45,
        tiltSign: rng() < 0.5 ? -1 : 1
      });
    }
    return marks;
  }

  // =========================================================================
  // 5. REBEL LOGIC: WHICH RULES EACH MARK BREAKS
  // =========================================================================
  // The rule-breaking unlocks in stages as the slider rises (Prompt 8 order):
  //   wobble 5% → curve 18% → colour 32% → skip 48% → overshoot the wall 64% → "no" 78%
  // Example: a mark with rebelThreshold 0.30 joins the rebellion at about Rebel 28%.
  // At Rebel 50% it wobbles, curves, has changed colour, and may have skipped.
  const OBEY = { disobeyed: false, wobble: 0, curve: 0, recolour: false, color: COLORS.obeyCore, halo: COLORS.obeyHalo, overshoot: 0, skip: false, sayNo: false };

  function evaluateMarkRebellion(mark, rebel) {
    if (rebel <= 0) return OBEY;
    const joined = rebel > mark.rebelThreshold * 0.92;
    if (!joined) return OBEY;

    // How strongly this mark rebels: starts gently when it joins, full strength 30% later.
    const strength = Math.max(0, Math.min(1, 0.2 + (rebel - mark.rebelThreshold * 0.92) / 0.3));
    const wobble = rebel > 0.05 ? strength : 0;
    const curve = rebel > 0.18 ? strength : 0;
    const recolour = rebel > 0.32 && mark.rebelThreshold < rebel;
    const skip = rebel > 0.48 && mark.skipRoll < (rebel - 0.48) * 0.6;
    const overshoot = rebel > 0.64 ? strength * mark.overshootAmt : 0;
    const sayNo = !skip && rebel > 0.78 && mark.noRoll < (rebel - 0.78) * 1.1;

    // FIX: only count a mark as "didn't listen" if you can actually SEE it breaking a rule.
    const disobeyed = wobble > 0 || curve > 0 || recolour || skip || overshoot > 0 || sayNo;
    return {
      disobeyed, wobble, curve, recolour,
      color: recolour ? mixWhite(mark.rebelColor, 0.35) : COLORS.obeyCore,
      halo: recolour ? mark.rebelColor : COLORS.obeyHalo,
      overshoot, skip, sayNo
    };
  }

  // Count the rule-breakers, and what they did (for the sentence under the drawing).
  function tallyRebels(marks, rebel) {
    const t = { broken: 0, skipped: 0, saidNo: 0, overshot: 0 };
    if (rebel <= 0) return t;
    for (let i = 0; i < marks.length; i++) {
      const r = evaluateMarkRebellion(marks[i], rebel);
      if (!r.disobeyed) continue;
      t.broken++;
      if (r.skip) t.skipped++;
      else if (r.sayNo) t.saidNo++;
      else if (r.overshoot > 0) t.overshot++;
    }
    return t;
  }

  // The plain-English rule, e.g. "160 straight lines from the corners to random points."
  function buildRuleSentence(config, tally) {
    const what = WHAT_OPTIONS[config.whatIndex].phrase;
    const from = FROM_OPTIONS[config.fromIndex].phrase;
    const to = TO_OPTIONS[config.toIndex].phrase;
    let sentence = config.count + " " + what + " from " + from + " to " + to + ".";
    if (config.rebel > 0 && tally.broken > 0) {
      sentence += " …and " + tally.broken + " of them didn't listen";
      const bits = [];
      if (tally.overshot) bits.push(tally.overshot + " left the wall");
      if (tally.skipped) bits.push(tally.skipped + " skipped");
      if (tally.saidNo) bits.push(tally.saidNo + " said no");
      sentence += bits.length ? ": " + bits.join(", ") + "." : ".";
    } else if (config.rebel > 0) {
      sentence += " …thinking about breaking the rule.";
    }
    return sentence;
  }

  // =========================================================================
  // 6. NEON GLOW WITHOUT BLUR: STACKED STROKES
  // =========================================================================
  // Each path is stroked 3 times on top of itself:
  //   1. very wide and faint (the halo), 2. medium, 3. thin and bright (the core).
  // The two halo passes use "lighter" so overlapping light adds up, like real neon.
  // Example: lineWidth 1 → halo 7 px at 5% opacity, middle 2.8 px at 18%, core 1 px at 95%.
  // No shadowBlur, so it stays fast even with 1,000 lines on a phone.
  function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function mixWhite(hex, k) { const c = hexToRgb(hex).map(v => Math.round(v + (255 - v) * k)); return "rgb(" + c.join(",") + ")"; }

  function glowStroke(ctx, core, halo, lw, k) {
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = halo;
    ctx.globalAlpha = 0.05 * k; ctx.lineWidth = lw * 7; ctx.stroke();
    ctx.globalAlpha = 0.18 * k; ctx.lineWidth = lw * 2.8; ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    ctx.strokeStyle = core; ctx.globalAlpha = 0.95; ctx.lineWidth = lw; ctx.stroke();
    ctx.restore();
  }
  function glowDot(ctx, x, y, r, core, halo, k) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = halo;
    ctx.globalAlpha = 0.07 * k; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.2832); ctx.fill();
    ctx.globalAlpha = 0.22 * k; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, 6.2832); ctx.fill();
    ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = core; ctx.globalAlpha = 0.95;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.restore();
  }
  function glowRect(ctx, x, y, w, h, color, lw) {
    [[6, 0.07], [2.5, 0.22], [1, 0.95]].forEach(function (p) {
      ctx.save(); ctx.globalCompositeOperation = p[0] > 1 ? "lighter" : "source-over";
      ctx.strokeStyle = color; ctx.globalAlpha = p[1]; ctx.lineWidth = lw * p[0];
      ctx.strokeRect(x, y, w, h); ctx.restore();
    });
  }
  // Many lines on top of each other would add up to a white blob, so the halo
  // gets fainter as the count rises: 160 lines → 1.0, 1,000 lines → 0.4.
  function haloStrength(count) { return Math.max(0.35, Math.min(1.1, Math.sqrt(160 / count))); }

  // =========================================================================
  // 7. DRAWING ONE MARK
  // =========================================================================
  // A tiny hand-scribbled "no" for a mark that refuses completely.
  function traceNo(ctx, x, y, s, angle) {
    const c = Math.cos(angle), sn = Math.sin(angle);
    const P = (px, py) => [x + px * c - py * sn, y + px * sn + py * c];
    const M = (px, py) => ctx.moveTo(...P(px, py)), L = (px, py) => ctx.lineTo(...P(px, py));
    const Q = (ax, ay, bx, by) => ctx.quadraticCurveTo(...P(ax, ay), ...P(bx, by));
    ctx.beginPath();
    M(-s * 1.1, s * 0.45); L(-s * 1.05, -s * 0.45); Q(-s * 0.55, -s * 0.7, -s * 0.25, -s * 0.35); L(-s * 0.2, s * 0.48);  // n
    M(s * 0.25, -s * 0.15); Q(s * 0.25, -s * 0.5, s * 0.65, -s * 0.45); Q(s * 1.05, -s * 0.4, s * 1.0, s * 0.05);          // o
    Q(s * 0.95, s * 0.5, s * 0.55, s * 0.45); Q(s * 0.18, s * 0.4, s * 0.25, -s * 0.15);
    M(-s * 1.0, s * 0.78); L(s * 0.95, s * 0.68);                                                                           // defiant underline
  }

  function drawSingleMark(ctx, mark, whatId, rebel, wall, lineWidth, k) {
    const r = evaluateMarkRebellion(mark, rebel);
    if (r.skip) return;                                   // skip: this mark doesn't show up at all

    let x1 = wall.x + mark.x1 * wall.w, y1 = wall.y + mark.y1 * wall.h;
    let x2 = wall.x + mark.x2 * wall.w, y2 = wall.y + mark.y2 * wall.h;
    const unit = Math.min(wall.w, wall.h);

    if (r.sayNo) {                                        // refuse: a "no" instead of the shape
      traceNo(ctx, x1 + (x2 - x1) * 0.35, y1 + (y2 - y1) * 0.35, Math.max(4, unit * 0.017), mark.noAngle);
      glowStroke(ctx, "#FFD6F6", COLORS.pink, Math.max(1, lineWidth * 1.15), 1.4);
      return;
    }

    if (r.overshoot > 0) {                                // overshoot: run past the end, off the wall
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
      if (len > 1) { x2 += (dx / len) * unit * r.overshoot; y2 += (dy / len) * unit * r.overshoot; }
      else { x2 += Math.cos(mark.overshootAngle) * unit * r.overshoot; y2 += Math.sin(mark.overshootAngle) * unit * r.overshoot; }
    }

    const dx = x2 - x1, dy = y2 - y1, dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist, ny = dx / dist;               // the direction at right angles to the line

    if (whatId === "lines") {
      ctx.beginPath(); ctx.moveTo(x1, y1);
      if (r.wobble === 0 && r.curve === 0) ctx.lineTo(x2, y2);   // obedient straight line
      else {
        // bend into an arch (curve) plus small zig-zags (wobble), in 10 short steps
        const bend = r.curve * mark.curveSign * mark.curveStrength * unit * 0.14;
        const wob = r.wobble * unit * 0.025;
        const steps = 10;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const arch = 4 * t * (1 - t) * bend;
          const jitter = s === steps ? 0 : Math.sin(t * Math.PI * 3 + mark.wobbleA * 5) * wob * mark.wobbleB;
          ctx.lineTo(x1 + dx * t + nx * (arch + jitter), y1 + dy * t + ny * (arch + jitter));
        }
      }
      glowStroke(ctx, r.color, r.halo, lineWidth, k);
    } else if (whatId === "arcs") {
      const baseBow = dist * 0.25;
      const rebelBow = r.curve * mark.curveSign * unit * 0.18;
      const cx = (x1 + x2) * 0.5 + nx * (baseBow + rebelBow) + r.wobble * mark.wobbleA * unit * 0.03;
      const cy = (y1 + y2) * 0.5 + ny * (baseBow + rebelBow) + r.wobble * mark.wobbleB * unit * 0.03;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2);
      glowStroke(ctx, r.color, r.halo, lineWidth, k);
    } else if (whatId === "squares") {
      // obedient square: level, centred on the end point; rebels tilt and go crooked
      const side = Math.max(4, Math.min(unit * 0.12, dist * 0.22 + unit * 0.02));
      const tilt = r.curve * mark.tiltSign * 0.9, wob = r.wobble * unit * 0.014, h = side * 0.5;
      const c = Math.cos(tilt), sn = Math.sin(tilt);
      const pts = [[-h + wob * mark.wobbleA, -h + wob * mark.wobbleB], [h + wob * mark.wobbleC, -h - wob * mark.wobbleA],
                   [h - wob * mark.wobbleB, h + wob * mark.wobbleC], [-h + wob * mark.wobbleB, h - wob * mark.wobbleA]];
      ctx.beginPath();
      pts.forEach(function (p, i) { const X = x2 + p[0] * c - p[1] * sn, Y = y2 + p[0] * sn + p[1] * c; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
      ctx.closePath();
      glowStroke(ctx, r.color, r.halo, lineWidth, k);
    } else {
      // dots: three dots stepping from start to end
      const radius = Math.max(1.2, lineWidth * 1.45);
      [0.2, 0.6, 1.0].forEach(function (t, p) {
        const scatter = r.wobble * unit * 0.04;
        const bend = r.curve * mark.curveSign * unit * 0.08 * 4 * t * (1 - t);
        glowDot(ctx, x1 + dx * t + nx * bend + Math.sin(p * 2.1 + mark.wobbleA * 4) * scatter,
                     y1 + dy * t + ny * bend + Math.cos(p * 2.1 + mark.wobbleB * 4) * scatter, radius, r.color, r.halo, k);
      });
    }
  }

  // The wall: dark panel, faint grid, glowing frame.
  function drawWall(ctx, wall, lineWidth) {
    ctx.fillStyle = COLORS.wallBg; ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.save(); ctx.strokeStyle = COLORS.grid; ctx.lineWidth = Math.max(0.5, lineWidth * 0.6);
    for (let i = 1; i < 8; i++) {
      const gx = wall.x + wall.w * i / 8, gy = wall.y + wall.h * i / 8;
      ctx.beginPath(); ctx.moveTo(gx, wall.y); ctx.lineTo(gx, wall.y + wall.h); ctx.moveTo(wall.x, gy); ctx.lineTo(wall.x + wall.w, gy); ctx.stroke();
    }
    ctx.restore();
    glowRect(ctx, wall.x, wall.y, wall.w, wall.h, "#3a3f66", Math.max(1, lineWidth));
  }

  // Wall + up to `limit` marks. Used by the thumbnails, the export and the A4 sheet.
  // Note: no clipping, on purpose, so overshooting lines visibly leave the wall.
  function renderWallArtwork(ctx, wall, config, marks, limit, lineWidth) {
    drawWall(ctx, wall, lineWidth);
    const whatId = WHAT_OPTIONS[config.whatIndex].id, k = haloStrength(marks.length);
    for (let i = 0; i < Math.min(limit, marks.length); i++) drawSingleMark(ctx, marks[i], whatId, config.rebel, wall, lineWidth, k);
  }

  // =========================================================================
  // 8. SPEED: A HIDDEN "MARKS LAYER"
  // =========================================================================
  // Drawing 1,000 glowing lines (3 strokes each) every frame would be slow on a phone.
  // So marks are drawn once onto a hidden canvas and that picture is copied each frame.
  // While "Draw" animates, only the NEW marks are added. Example: frame 1 adds marks 0–3,
  // frame 2 adds 4–7… The layer is only redrawn from scratch when the rule, seed, Rebel or size changes.
  const layer = { canvas: document.createElement("canvas"), key: "", drawn: 0 };
  function updateLayer(dpr, w, h, wall, target) {
    const key = [state.whatIndex, state.count, state.fromIndex, state.toIndex, state.seed, state.rebel, w, h, dpr].join("|");
    const lc = layer.canvas, lctx = lc.getContext("2d");
    if (key !== layer.key || target < layer.drawn) {
      lc.width = Math.round(w * dpr); lc.height = Math.round(h * dpr);
      layer.key = key; layer.drawn = 0;
    }
    if (target > layer.drawn) {
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const whatId = WHAT_OPTIONS[state.whatIndex].id, k = haloStrength(state.marks.length);
      for (let i = layer.drawn; i < target; i++) drawSingleMark(lctx, state.marks[i], whatId, state.rebel, wall, 1, k);
      layer.drawn = target;
    }
    return lc;
  }

  // =========================================================================
  // 9. HISTORY THUMBNAILS (LAST 4 DRAWINGS)
  // =========================================================================
  function saveToHistory() {
    const snap = { whatIndex: state.whatIndex, count: state.count, fromIndex: state.fromIndex, toIndex: state.toIndex, seed: state.seed, rebel: state.rebel };
    writeLink();
    if (state.history.length) {
      const top = state.history[0].config;
      if (top.whatIndex === snap.whatIndex && top.count === snap.count && top.fromIndex === snap.fromIndex &&
          top.toIndex === snap.toIndex && top.seed === snap.seed && Math.abs(top.rebel - snap.rebel) < 0.01) return;
    }
    const tc = document.createElement("canvas"); tc.width = 160; tc.height = 160;
    const tctx = tc.getContext("2d");
    tctx.fillStyle = COLORS.bg; tctx.fillRect(0, 0, 160, 160);
    renderWallArtwork(tctx, { x: 16, y: 16, w: 128, h: 128 }, snap, generateMarks(snap), Infinity, 0.9);
    state.history.unshift({ config: snap, canvas: tc });
    if (state.history.length > 4) state.history.pop();
  }

  function rebuildDrawing(animate, recordHistory) {
    state.marks = generateMarks(state);
    if (animate && !state.still) { state.drawnCount = 0; state.isAnimating = true; }
    else { state.drawnCount = state.marks.length; state.isAnimating = false; }
    if (recordHistory) saveToHistory();
  }

  // =========================================================================
  // 10. RESPONSIVE LAYOUT (PHONE: VERTICAL · LAPTOP: SIDE BY SIDE)
  // =========================================================================
  function computeLayout(w, h) {
    const isPhone = w < 740 || w < h;
    const pad = isPhone ? 10 : 20;
    if (isPhone) {
      const artH = Math.floor(h * 0.47);
      const artBox = { x: pad, y: pad, w: w - pad * 2, h: artH - pad };
      const uiBox = { x: pad, y: artH + 4, w: w - pad * 2, h: h - artH - pad - 4 };
      const sentenceH = 40, wallMargin = 18;
      const availW = artBox.w - wallMargin * 2, availH = artBox.h - sentenceH - wallMargin * 2;
      const wallSize = Math.max(80, Math.min(availW, availH));
      const wall = { x: artBox.x + (artBox.w - wallSize) * 0.5, y: artBox.y + wallMargin + (availH - wallSize) * 0.5, w: wallSize, h: wallSize };
      const sentenceBox = { x: artBox.x, y: artBox.y + artBox.h - sentenceH, w: artBox.w, h: sentenceH };
      return { isPhone: true, artBox, uiBox, wall, sentenceBox };
    }
    const panelW = Math.min(380, Math.max(300, Math.floor(w * 0.36)));
    const artBox = { x: pad, y: pad, w: w - panelW - pad * 3, h: h - pad * 2 };
    const uiBox = { x: artBox.x + artBox.w + pad, y: pad, w: panelW, h: h - pad * 2 };
    const sentenceH = 48, wallMargin = Math.min(36, artBox.w * 0.08);
    const availW = artBox.w - wallMargin * 2, availH = artBox.h - sentenceH - wallMargin * 2;
    const wallSize = Math.max(120, Math.min(availW, availH));
    const wall = { x: artBox.x + (artBox.w - wallSize) * 0.5, y: artBox.y + wallMargin + (availH - wallSize) * 0.5, w: wallSize, h: wallSize };
    const sentenceBox = { x: artBox.x + 8, y: artBox.y + artBox.h - sentenceH, w: artBox.w - 16, h: sentenceH };
    return { isPhone: false, artBox, uiBox, wall, sentenceBox };
  }

  // =========================================================================
  // 11. CANVAS CONTROLS (FLAT, TAPPABLE, GLOW ON THE SELECTED ONES)
  // =========================================================================
  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = text.split(" ");
    let line = "", lineNum = 0;
    for (let i = 0; i < words.length; i++) {
      const testLine = line ? line + " " + words[i] : words[i];
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, y + lineNum * lineHeight);
        line = words[i]; lineNum++;
        if (lineNum >= maxLines - 1) { ctx.fillText(words.slice(i).join(" "), x, y + lineNum * lineHeight, maxWidth); return; }
      } else line = testLine;
    }
    if (line) ctx.fillText(line, x, y + lineNum * lineHeight, maxWidth);
  }

  function drawOptionRow(ctx, label, options, activeIndex, x, y, w, rowH, accent, onPick) {
    const fontSize = Math.max(11, Math.min(13, rowH * 0.36));
    ctx.font = "600 " + (fontSize - 2) + "px " + FONT;
    ctx.fillStyle = COLORS.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText(label, x, y);
    const btnY = y + fontSize + 2, btnH = Math.max(26, rowH - fontSize - 4), gap = 6;
    const btnW = (w - gap * (options.length - 1)) / options.length;
    for (let i = 0; i < options.length; i++) {
      const bx = x + i * (btnW + gap), on = i === activeIndex;
      ctx.fillStyle = on ? accent : COLORS.bg; ctx.fillRect(bx, btnY, btnW, btnH);
      if (on) glowRect(ctx, bx, btnY, btnW, btnH, accent, 1);
      else { ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1; ctx.strokeRect(bx + 0.5, btnY + 0.5, btnW - 1, btnH - 1); }
      ctx.fillStyle = on ? "#05060A" : COLORS.text;
      ctx.font = (on ? "700 " : "500 ") + fontSize + "px " + FONT;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(options[i].label, bx + btnW * 0.5, btnY + btnH * 0.5 + 0.5, btnW - 6);
      state.hitboxes.push({ x: bx, y: btnY, w: btnW, h: btnH, type: "button", action: function () { onPick(i); } });
    }
  }

  function drawSlider(ctx, id, label, valueText, normVal, x, y, w, rowH, accent) {
    const fontSize = Math.max(11, Math.min(13, rowH * 0.34));
    ctx.font = "600 " + (fontSize - 2) + "px " + FONT; ctx.textBaseline = "top";
    ctx.fillStyle = COLORS.muted; ctx.textAlign = "left"; ctx.fillText(label, x, y);
    ctx.font = "700 " + fontSize + "px " + MONO; ctx.fillStyle = accent; ctx.textAlign = "right"; ctx.fillText(valueText, x + w, y - 1);
    const trackY = y + fontSize + Math.max(10, (rowH - fontSize) * 0.45), trackH = 4;
    ctx.fillStyle = COLORS.border; ctx.fillRect(x, trackY - 2, w, trackH);
    const fillW = Math.max(0, Math.min(w, normVal * w));
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.fillStyle = accent; ctx.globalAlpha = 0.25;
    ctx.fillRect(x, trackY - 5, fillW, 10); ctx.restore();
    ctx.fillStyle = accent; ctx.fillRect(x, trackY - 2, fillW, trackH);
    const knob = Math.max(14, Math.min(18, rowH * 0.45));
    // keep the knob inside the track at 0% and 100% (e.g. at 0% its left edge sits on the track's start)
    const kx = Math.max(x, Math.min(x + w - knob, x + fillW - knob / 2));
    ctx.fillStyle = COLORS.text; ctx.fillRect(kx, trackY - knob / 2, knob, knob);
    glowRect(ctx, kx, trackY - knob / 2, knob, knob, accent, 1.5);
    state.hitboxes.push({ x: x - 8, y: y, w: w + 16, h: rowH, type: "slider", sliderId: id, trackX: x, trackW: w });
  }

  function drawPanelUI(ctx, layout) {
    const ui = layout.uiBox, pad = layout.isPhone ? 10 : 16;
    const innerX = ui.x + pad, innerW = ui.w - pad * 2;
    let curY = ui.y + pad;
    ctx.fillStyle = COLORS.panel; ctx.fillRect(ui.x, ui.y, ui.w, ui.h);
    glowRect(ctx, ui.x, ui.y, ui.w, ui.h, "#2a2f55", 1);

    const availH = ui.h - pad * 2, gap = layout.isPhone ? 6 : 10;
    const titleH = layout.isPhone ? 18 : 26;
    const thumbRowH = Math.min(layout.isPhone ? 62 : 84, Math.max(46, availH * 0.17));
    const actionH = Math.min(40, Math.max(32, availH * 0.095));
    const rowH = Math.max(40, (availH - titleH - thumbRowH - actionH - gap * 7) / 5);

    ctx.font = "700 " + (layout.isPhone ? 14 : 17) + "px " + FONT;
    ctx.fillStyle = COLORS.text; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("RULE BREAKER", innerX, curY);
    ctx.font = "500 " + (layout.isPhone ? 11 : 12) + "px " + MONO; ctx.fillStyle = COLORS.muted; ctx.textAlign = "right";
    ctx.fillText("SEED #" + state.seed, innerX + innerW, curY + 3);
    curY += titleH + gap;

    drawOptionRow(ctx, "WHAT", WHAT_OPTIONS, state.whatIndex, innerX, curY, innerW, rowH, COLORS.violet, function (i) { state.whatIndex = i; rebuildDrawing(true, true); });
    curY += rowH + gap;
    drawOptionRow(ctx, "FROM WHERE", FROM_OPTIONS, state.fromIndex, innerX, curY, innerW, rowH, COLORS.blue, function (i) { state.fromIndex = i; rebuildDrawing(true, true); });
    curY += rowH + gap;
    drawOptionRow(ctx, "TO WHERE", TO_OPTIONS, state.toIndex, innerX, curY, innerW, rowH, COLORS.blue, function (i) { state.toIndex = i; rebuildDrawing(true, true); });
    curY += rowH + gap;
    drawSlider(ctx, "count", "HOW MANY", String(state.count), (state.count - 10) / 990, innerX, curY, innerW, rowH, COLORS.blue);
    curY += rowH + gap;
    drawSlider(ctx, "rebel", "REBEL", Math.round(state.rebel * 100) + "%", state.rebel, innerX, curY, innerW, rowH, COLORS.pink);
    curY += rowH + gap;

    // Draw + New seed
    const btnGap = 8, halfW = (innerW - btnGap) * 0.5, btnFont = Math.max(12, Math.min(14, actionH * 0.42));
    ctx.fillStyle = COLORS.violet; ctx.fillRect(innerX, curY, halfW, actionH);
    glowRect(ctx, innerX, curY, halfW, actionH, COLORS.violet, 1.2);
    ctx.fillStyle = "#05060A"; ctx.font = "700 " + btnFont + "px " + FONT; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("Draw", innerX + halfW / 2, curY + actionH / 2 + 0.5);
    state.hitboxes.push({ x: innerX, y: curY, w: halfW, h: actionH, type: "button", action: function () { rebuildDrawing(true, true); } });

    const seedX = innerX + halfW + btnGap;
    ctx.fillStyle = COLORS.bg; ctx.fillRect(seedX, curY, halfW, actionH);
    glowRect(ctx, seedX, curY, halfW, actionH, COLORS.blue, 1.2);
    ctx.fillStyle = COLORS.blue; ctx.fillText("New seed", seedX + halfW / 2, curY + actionH / 2 + 0.5);
    state.hitboxes.push({ x: seedX, y: curY, w: halfW, h: actionH, type: "button", action: function () { state.seed = Math.floor(1000 + Math.random() * 89999); rebuildDrawing(true, true); } });
    curY += actionH + gap;

    // History: last 4 drawings, tap one to bring it back
    const labelH = 15;
    ctx.font = "600 10px " + FONT; ctx.fillStyle = COLORS.muted; ctx.textAlign = "left"; ctx.textBaseline = "top";
    ctx.fillText("HISTORY · TAP TO BRING BACK", innerX, curY);
    const thumbY = curY + labelH, thumbGap = 8;
    const thumbSize = Math.max(28, Math.min((innerW - thumbGap * 3) / 4, thumbRowH - labelH));
    for (let i = 0; i < 4; i++) {
      const tx = innerX + i * (thumbSize + thumbGap);
      ctx.fillStyle = COLORS.bg; ctx.fillRect(tx, thumbY, thumbSize, thumbSize);
      const entry = state.history[i];
      if (entry) {
        ctx.drawImage(entry.canvas, tx, thumbY, thumbSize, thumbSize);
        if (i === 0) glowRect(ctx, tx, thumbY, thumbSize, thumbSize, COLORS.violet, 1);
        else { ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, thumbY + 0.5, thumbSize - 1, thumbSize - 1); }
        state.hitboxes.push({ x: tx, y: thumbY, w: thumbSize, h: thumbSize, type: "button", action: function () {
          const c = entry.config;
          state.whatIndex = c.whatIndex; state.count = c.count; state.fromIndex = c.fromIndex;
          state.toIndex = c.toIndex; state.seed = c.seed; state.rebel = c.rebel;
          rebuildDrawing(false, false); writeLink();
        } });
      } else { ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1; ctx.strokeRect(tx + 0.5, thumbY + 0.5, thumbSize - 1, thumbSize - 1); }
    }
  }

  // =========================================================================
  // 12. POINTER / TOUCH
  // =========================================================================
  function updateSliderFromX(box, x) {
    const t = Math.max(0, Math.min(1, (x - box.trackX) / box.trackW));
    if (box.sliderId === "count") {
      const next = Math.round(10 + t * 990);
      if (next !== state.count) { state.count = next; rebuildDrawing(false, false); }
    } else {
      state.rebel = Math.round(t * 100) / 100;
      state.drawnCount = state.marks.length; state.isAnimating = false;   // show it all while scrubbing
    }
  }
  function findHitbox(x, y) {
    for (let i = state.hitboxes.length - 1; i >= 0; i--) {
      const b = state.hitboxes[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
    }
    return null;
  }
  // Reduced motion: the page isn't animating, so redraw once after each tap.
  function redrawIfStill() { if (state.still && state.ctx) window.ART.draw(state.ctx, 0, state.w, state.h); }

  // A sentence and tally for the page (A4 sheet) to read.
  function info() {
    const tally = tallyRebels(state.marks, state.rebel);
    return { sentence: buildRuleSentence(state, tally), seed: state.seed, rebel: Math.round(state.rebel * 100), tally: tally,
             rule: { what: state.whatIndex, n: state.count, from: state.fromIndex, to: state.toIndex } };
  }

  // =========================================================================
  // 13. PUBLIC INTERFACE (window.ART), USED BY THE SHARED RUNNER AND page.js
  // =========================================================================
  window.ART = {
    setup(ctx, w, h) {
      state.ctx = ctx; state.w = w; state.h = h;
      state.layout = computeLayout(w, h);
      if (state.started) return;              // FIX: a resize no longer wipes the history or restarts the drawing
      state.started = true;
      const p = new URLSearchParams(location.search);
      state.still = matchMedia("(prefers-reduced-motion: reduce)").matches || p.has("t");
      rebuildDrawing(true, true);
    },

    draw(ctx, t, w, h) {
      state.ctx = ctx; state.w = w; state.h = h;
      let dt = 1 / 60;
      if (typeof t === "number") {
        if (state.lastTime !== null) { const diff = t - state.lastTime; if (diff >= 0 && diff < 0.2) dt = diff; }
        state.lastTime = t;
      }
      if (state.isAnimating) {
        // ~1.4 s for a small drawing, up to ~4 s for 1,000 marks
        const duration = Math.min(4.0, Math.max(1.4, state.marks.length / 220));
        state.drawnCount += (state.marks.length / duration) * dt;
        if (state.drawnCount >= state.marks.length) { state.drawnCount = state.marks.length; state.isAnimating = false; }
      }

      ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, w, h);
      state.layout = computeLayout(w, h); state.hitboxes = [];
      const wall = state.layout.wall;

      // Wall, then the cached marks layer on top (copied pixel for pixel)
      drawWall(ctx, wall, 1);
      const dpr = ctx.getTransform().a || 1;
      const lc = updateLayer(dpr, w, h, wall, Math.floor(state.drawnCount));
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(lc, 0, 0); ctx.restore();

      // The rule sentence under the wall
      const tally = tallyRebels(state.marks, state.rebel);
      const sentence = buildRuleSentence(state, tally);
      const sb = state.layout.sentenceBox, fs = state.layout.isPhone ? 12 : 14;
      ctx.font = "500 " + fs + "px " + FONT;
      // a dark band behind the words, so lines that left the wall don't run through the text
      ctx.save(); ctx.globalAlpha = 0.82; ctx.fillStyle = COLORS.bg;
      ctx.fillRect(sb.x, sb.y, sb.w, sb.h); ctx.restore();
      ctx.fillStyle = state.rebel > 0 && tally.broken > 0 ? COLORS.pink : COLORS.text;
      ctx.textAlign = "center"; ctx.textBaseline = "top";
      drawWrappedText(ctx, sentence, sb.x + sb.w / 2, sb.y + 4, sb.w - 8, fs + 4, 2);

      drawPanelUI(ctx, state.layout);
    },

    pointer(x, y, type) {
      const kind = String(type || "").toLowerCase();
      if (kind === "down" || kind === "pointerdown" || kind === "mousedown" || kind === "touchstart") {
        const hit = findHitbox(x, y);
        if (!hit) return;
        if (hit.type === "slider") { state.activeSlider = hit; updateSliderFromX(hit, x); }
        else if (hit.action) hit.action();
        redrawIfStill();
      } else if (kind === "move" || kind === "pointermove" || kind === "mousemove" || kind === "touchmove") {
        if (state.activeSlider) { updateSliderFromX(state.activeSlider, x); redrawIfStill(); }
      } else if (kind === "up" || kind === "pointerup" || kind === "mouseup" || kind === "touchend" || kind === "cancel") {
        if (state.activeSlider) { saveToHistory(); state.activeSlider = null; redrawIfStill(); }
      }
    },

    // Draw just the artwork (wall + all marks, with glow) into any box. Used by the A4 sheet.
    // Example: ART.drawArtInto(ctx, 100, 300, 1000, 2) draws a 1000 px wall with 2 px lines.
    drawArtInto(ctx, x, y, size, lineWidth) {
      renderWallArtwork(ctx, { x: x, y: y, w: size, h: size }, state, generateMarks(state), Infinity, lineWidth);
    },
    info: info,

    // Gemini's export helper, kept: redraws the final artwork cleanly at any size.
    renderToCanvas(canvas, width, height) {
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, width, height);
      const minSide = Math.min(width, height), margin = Math.round(minSide * 0.12), footerH = Math.round(minSide * 0.11);
      const availW = width - margin * 2, availH = height - margin * 2 - footerH, wallSize = Math.min(availW, availH);
      const wall = { x: (width - wallSize) / 2, y: margin + (availH - wallSize) / 2, w: wallSize, h: wallSize };
      const marks = generateMarks(state);
      renderWallArtwork(ctx, wall, state, marks, marks.length, Math.max(1, minSide / 900));
      const fontSize = Math.max(14, Math.round(minSide * 0.022));
      ctx.font = "500 " + fontSize + "px " + FONT; ctx.fillStyle = COLORS.text; ctx.textAlign = "center"; ctx.textBaseline = "top";
      drawWrappedText(ctx, buildRuleSentence(state, tallyRebels(marks, state.rebel)), width / 2, wall.y + wall.h + Math.round(minSide * 0.045), width - margin * 2, fontSize * 1.35, 2);
    }
  };
})();
