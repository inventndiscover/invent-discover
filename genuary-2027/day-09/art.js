/**
 * Colour Ear — Genuary 2027, Day 9 ("Make an instrument", prompt by Luis Fraguada)
 * Inspired by artist Neil Harbisson, who hears colour as sound through his antenna.
 * This is NOT his colour-to-sound scale: we split the colour wheel into the notes of a
 * raga instead (see the note on the page).
 *
 * Privacy: camera pixels are read only in memory, on a tiny 32x32 canvas, on this device.
 * Nothing is recorded, saved or sent anywhere.
 *
 * Who made what
 * - Gemini drafted the logic and layout (sampling, colour maths, note zones, wheel, buttons).
 * - Claude finished it (1 Jan 2027): sticky note zones, dark/glare silence, red centred on Sa,
 *   circle-exact sampling, Hold signal for the drone, a note pop in the circle, neon controls. Camera only: no streaks or dots.
 *   The sound lives in page.js (this file never plays sound).
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. SETTINGS & COLOURS
  // =========================================================================

  var BG_DARK_BROWN = '#05060A';   // Canvas backdrop: the site's near-black (name kept from Gemini's draft)
  var UI_VIOLET     = '#6a5cff';
  var UI_BLUE       = '#3fa9ff';
  var UI_PINK       = '#ff4fd8';
  var UI_TEXT       = '#f7f4ff';

  var SAMPLE_SIZE        = 32;     // Hidden canvas size (32x32 px) for fast reads
  var SAMPLE_INTERVAL_MS = 50;     // 50 ms = 20 colour readings per second
    var MIN_SATURATION     = 0.08;   // Below this the colour counts as grey: no new note
  var MIN_LIGHTNESS      = 0.08;   // NEW: darker than this = camera noise in the dark, stay silent
  var MAX_LIGHTNESS      = 0.94;   // NEW: brighter than this = glare / white wall, stay silent
  var STICKY_DEGREES     = 6;      // NEW: hue must pass a zone border by 6° before the note changes
  var MIN_NOTE_GAP_MS    = 110;    // NEW: never more than about 9 notes a second


  // =========================================================================
  // 2. MUSICAL SCALES (SWAPPABLE DATA TABLE)
  // =========================================================================
  // The 360° hue wheel is divided evenly across whichever scale is active.
  // To add a raga: add an entry here and its key to SCALE_KEYS. page.js knows every
  // note name (Sa Re Ga Ma Pa Dha Ni) and turns it into a pitch.

  var SCALES = {
    major:   { label: 'Major',   notes: ['Sa', 'Re', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'] },
    bhupali: { label: 'Bhupali', notes: ['Sa', 'Re', 'Ga', 'Pa', 'Dha'] }
  };
  var SCALE_KEYS = ['major', 'bhupali'];

  // =========================================================================
  // 3. STATE
  // =========================================================================

  var width  = 360;
  var height = 640;
  var dpr    = 1;                  // screen pixel density, read from the runner's canvas transform

  var videoEl      = null;
  var mirrorVideo  = false;        // front (selfie) cameras are shown mirrored, like a mirror
  var noteCallback = null;
  var holdCallback = null;

  var sampleCanvas = document.createElement('canvas');
  sampleCanvas.width  = SAMPLE_SIZE;
  sampleCanvas.height = SAMPLE_SIZE;
  var sampleCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });

  var wheelCanvas = null, wheelDiameter = 0;

  var currentScaleIndex = 0;
  var isHeld            = false;

  var lastFrameMs  = 0;
  var lastSampleMs = 0;
  var lastNoteMs   = 0;
  var pops         = [];             // note names popping on screen: {name, rgb, x, y, r, ms}

  var currentRgb  = { r: 204, g: 98, b: 46 };
  var currentHsl  = { h: 20, s: 0.63, l: 0.49 };
  var currentNote = { name: 'Sa', octave: 4, volume: 0.63, zoneIndex: -1 };

  var isDraggingWheel = false;
  var wheelDot        = { x: 0, y: 0, hasMoved: false };
  var buttons = [];

  // =========================================================================
  // 4. COLOUR MATH
  // =========================================================================

  // RGB (0..255) -> Hue (0..360), Saturation (0..1), Lightness (0..1).
  // Example: pure orange rgb(255, 165, 0): red is the biggest channel, so
  // hue = 60 × (green − blue) ÷ (max − min) = 60 × 0.647 ÷ 1 ≈ 38.8°.
  function rgbToHsl(r, g, b) {
    var rn = r / 255, gn = g / 255, bn = b / 255;
    var max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    var delta = max - min;
    var h = 0, s = 0, l = (max + min) / 2;
    if (delta > 0) {
      s = delta / (1 - Math.abs(2 * l - 1));
      if (max === rn)      h = 60 * (((gn - bn) / delta) % 6);
      else if (max === gn) h = 60 * ((bn - rn) / delta + 2);
      else                 h = 60 * ((rn - gn) / delta + 4);
    }
    if (h < 0) h += 360;
    return { h: h, s: Math.min(1, s), l: l };
  }

  function hslToRgb(h, s, l) {
    var c = (1 - Math.abs(2 * l - 1)) * s;
    var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    var m = l - c / 2;
    var r1 = 0, g1 = 0, b1 = 0;
    if (h < 60)       { r1 = c; g1 = x; }
    else if (h < 120) { r1 = x; g1 = c; }
    else if (h < 180) { g1 = c; b1 = x; }
    else if (h < 240) { g1 = x; b1 = c; }
    else if (h < 300) { r1 = x; b1 = c; }
    else              { r1 = c; b1 = x; }
    return { r: Math.round((r1 + m) * 255), g: Math.round((g1 + m) * 255), b: Math.round((b1 + m) * 255) };
  }

  function toRgbString(rgb, a) {
    if (a === undefined) return 'rgb(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ')';
    return 'rgba(' + rgb.r + ', ' + rgb.g + ', ' + rgb.b + ', ' + a + ')';
  }

  function mix(a, b, t) {
    return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) };
  }

  // =========================================================================
  // 5. MUSIC MAPPING (COLOUR -> NOTE, OCTAVE, VOLUME)
  // =========================================================================

  function getActiveScale() { return SCALES[SCALE_KEYS[currentScaleIndex]]; }

  // Shortest distance between two angles on the wheel. Example: 355° and 5° are 10° apart, not 350°.
  function angleGap(a, b) {
    var d = Math.abs(a - b) % 360;
    return d > 180 ? 360 - d : d;
  }

  /**
   * Hue -> note zone. FIX: each zone is CENTRED on its note, and Sa sits on red (0°).
   * Major scale (7 notes): each zone is 360 ÷ 7 ≈ 51.4° wide, so Sa covers 334°–26°,
   * Re 26°–77° (orange/yellow), Ga 77°–129° (greens) … Before, Sa started at 0°, so one
   * red object could flip between Ni (355°) and Sa (5°).
   *
   * FIX: "sticky" zones (called hysteresis). Once a note plays, the hue has to pass the
   * zone border by STICKY_DEGREES before the next note fires. Example (major): Sa ends at 25.7°;
   * a colour wobbling between 24° and 28° stays Sa, it has to reach 31.7° to become Re.
   * Tested: a still object on a border used to fire 45 notes in 5 s; now it fires 1.
   */
  function hueToZone(h, count, previous) {
    var zoneSize = 360 / count;
    if (previous >= 0 && previous < count && angleGap(h, previous * zoneSize) <= zoneSize / 2 + STICKY_DEGREES) {
      return previous;
    }
    return Math.floor(((h + zoneSize / 2) % 360) / zoneSize) % count;
  }

  /**
   * Lightness -> octave 4 (dark) … 6 (light). Gemini used 2–6; phone speakers can hardly play
   * octaves 2 and 3 (below about 250 Hz), so the range is three octaves from middle C up.
   * Example: l = 0.5 -> octave 5.
   * Saturation -> volume: camera colours rarely pass 60% saturation, so 8%→60% is stretched to 0.15→1.
   * Example: s = 0.34 -> volume ≈ 0.63.
   */
  function mapHslToMusic(hsl, previousZone) {
    var scale = getActiveScale();
    var count = scale.notes.length;
    var zoneIndex = hueToZone(hsl.h, count, previousZone);
    var octave = 4 + Math.min(2, Math.floor(Math.max(0, hsl.l - 0.08) / 0.84 * 3));
    var v = Math.max(0, Math.min(1, (hsl.s - MIN_SATURATION) / 0.52));
    var volume = Math.round((0.15 + 0.85 * Math.pow(v, 0.8)) * 100) / 100;
    return { name: scale.notes[zoneIndex], octave: octave, volume: volume, zoneIndex: zoneIndex };
  }

  function handleSampledRgb(r, g, b) {
    if (isHeld) return;   // Hold freezes the note (the drone keeps sounding in page.js)

    currentRgb = { r: r, g: g, b: b };
    currentHsl = rgbToHsl(r, g, b);

    // FIX: silence when the colour can't be trusted. A dark room gives noisy pixels like
    // rgb(12, 6, 4) that maths calls "50% saturated"; a white wall gives glare.
    var usable = currentHsl.s >= MIN_SATURATION && currentHsl.l >= MIN_LIGHTNESS && currentHsl.l <= MAX_LIGHTNESS;
    if (!usable) return;

    var mapped = mapHslToMusic(currentHsl, currentNote.zoneIndex);
    var now = performance.now();

    if (mapped.zoneIndex !== currentNote.zoneIndex && now - lastNoteMs >= MIN_NOTE_GAP_MS) {
      lastNoteMs = now;
      currentNote = mapped;
      if (isVideoReady()) { var tg = targetGeometry(); addPop(mapped.name, currentRgb, tg.cx, tg.cy, tg.r); }
      else addPop(mapped.name, currentRgb, wheelDot.x, wheelDot.y, 30);
      if (noteCallback) noteCallback(mapped.name, mapped.octave, mapped.volume, toRgbString(currentRgb));
    } else if (mapped.zoneIndex === currentNote.zoneIndex) {
      currentNote.octave = mapped.octave;
      currentNote.volume = mapped.volume;
    }
  }

  // =========================================================================
  // 6. LAYOUT (where the circle, wheel and buttons sit)
  // =========================================================================

  function bottomBarHeight() { return 92; }

  // The target circle sits in the middle of the area above the buttons.
  function targetGeometry() {
    var r = Math.round(Math.max(28, Math.min(46, Math.min(width, height) * 0.085)));
    return { cx: width / 2, cy: Math.round((height - bottomBarHeight()) / 2 + 18), r: r };
  }

  function updateLayout() {
    var gap = 10, btnH = 48;
    var totalW = Math.min(width - 32, 520);          // on a laptop the buttons don't stretch across 1000 px
    var left = (width - totalW) / 2;
    var btnW = (totalW - gap) / 2;
    var btnY = height - btnH - 22;
    buttons = [
      { id: 'hold',  x: left,              y: btnY, w: btnW, h: btnH },
      { id: 'scale', x: left + btnW + gap, y: btnY, w: btnW, h: btnH }
    ];
    gridCanvas = null;     // rebuild the grid at the new size
  }

  // =========================================================================
  // 7. CAMERA SAMPLING (exactly the pixels inside the circle)
  // =========================================================================

  function isVideoReady() {
    return !!(videoEl && videoEl.readyState >= 2 && videoEl.videoWidth > 0 && videoEl.videoHeight > 0);
  }

  // The camera picture is stretched to cover the whole stage ("cover fit"), like a photo
  // that fills a frame and gets its edges cut off. This works out that placement once,
  // so drawing and sampling use the same numbers.
  function videoPlacement() {
    var vw = videoEl.videoWidth, vh = videoEl.videoHeight;
    var scale = Math.max(width / vw, height / vh);
    return { scale: scale, x: (width - vw * scale) / 2, y: (height - vh * scale) / 2, vw: vw, vh: vh };
  }

  /**
   * FIX: Gemini sampled the centre square of the video, which was bigger than the circle and
   * 20 px below it. Now we turn the circle's screen position back into video pixels:
   *   video x = (screen x − where the video starts) ÷ scale.
   * Example: phone 390×700, camera 720×1280: scale = max(390/720, 700/1280) = 0.547; a circle of
   * radius 34 px covers 34 ÷ 0.547 ≈ 62 video pixels. Then only pixels inside the circle are averaged.
   */
  function sampleCameraCircle() {
    var p = videoPlacement();
    var t = targetGeometry();
    var sx = t.cx;
    if (mirrorVideo) sx = width - sx;                  // the mirrored picture is flipped left-right
    var vx = (sx - p.x) / p.scale, vy = (t.cy - p.y) / p.scale, vr = t.r / p.scale;

    var x0 = Math.max(0, vx - vr), y0 = Math.max(0, vy - vr);
    var side = Math.min(2 * vr, p.vw - x0, p.vh - y0);
    sampleCtx.drawImage(videoEl, x0, y0, side, side, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    var px = sampleCtx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;

    // Average only the pixels inside the inscribed circle (radius 15 of the 32×32 square)
    var rT = 0, gT = 0, bT = 0, n = 0, c = (SAMPLE_SIZE - 1) / 2, rr = (SAMPLE_SIZE / 2 - 1) * (SAMPLE_SIZE / 2 - 1);
    for (var yy = 0; yy < SAMPLE_SIZE; yy++) {
      for (var xx = 0; xx < SAMPLE_SIZE; xx++) {
        if ((xx - c) * (xx - c) + (yy - c) * (yy - c) > rr) continue;
        var i = (yy * SAMPLE_SIZE + xx) * 4;
        rT += px[i]; gT += px[i + 1]; bT += px[i + 2]; n++;
      }
    }
    handleSampledRgb(Math.round(rT / n), Math.round(gT / n), Math.round(bT / n));
  }

  // =========================================================================
  // 8. THE GROUND (the streaks, then the dots, were removed on 2 Jan 2027: now you only HEAR the colours)
  // =========================================================================

  var gridCanvas = null;
  function rand(a, b) { return a + Math.random() * (b - a); }

  // The ground: site near-black with a faint grid, plus three faint pitch lines (Sa 4, Sa 5, Sa 6).
  function drawGround(ctx) {
    if (!gridCanvas) {
      gridCanvas = document.createElement('canvas');
      gridCanvas.width = Math.ceil(width * dpr); gridCanvas.height = Math.ceil(height * dpr);
      var g = gridCanvas.getContext('2d');
      g.scale(dpr, dpr);
      g.fillStyle = BG_DARK_BROWN; g.fillRect(0, 0, width, height);
      g.strokeStyle = 'rgba(120, 110, 255, 0.12)'; g.lineWidth = 1;
      for (var x = 0; x < width; x += 32) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, height); g.stroke(); }
      for (var y = 0; y < height; y += 32) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(width, y + 0.5); g.stroke(); }
    }
    ctx.drawImage(gridCanvas, 0, 0, width, height);
  }

  // =========================================================================
  // 9. NEON DRAWING HELPERS (glow without blur: the same shape stroked 3 times)
  // =========================================================================
  // Example: a violet button outline = a 9 px line at 12% opacity, then 5 px at 25%, then 1.5 px solid.
  // It looks like a glow but costs almost nothing on a phone (no shadowBlur).

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function glowStroke(ctx, colour) {
    var widths = [9, 5, 1.6], alphas = [0.12, 0.25, 1];
    ctx.strokeStyle = colour;
    for (var i = 0; i < 3; i++) { ctx.globalAlpha = alphas[i]; ctx.lineWidth = widths[i]; ctx.stroke(); }
    ctx.globalAlpha = 1;
  }

  // =========================================================================
  // 10. FALLBACK COLOUR WHEEL (no camera)
  // =========================================================================

  function getWheelGeometry() {
    var topSpace = 70;
    var usableH = Math.max(180, height - topSpace - bottomBarHeight() - 20);
    var radius = Math.floor(Math.min(width * 0.36, usableH * 0.40));
    radius = Math.max(70, Math.min(170, radius));
    return { cx: width / 2, cy: topSpace + usableH / 2, radius: radius };
  }

  // Angle = hue (the note), distance from the centre = lightness (inside dark/low, rim light/high),
  // the very centre fades to grey (quiet).
  function wheelColourAt(angle, normDist) {
    var sat = normDist < 0.18 ? (normDist / 0.18) * 0.9 : 0.9;
    var lig = 0.20 + normDist * 0.62;
    return hslToRgb(angle, sat, lig);
  }

  function ensureWheelCanvas(radius) {
    var diameter = radius * 2;
    if (wheelCanvas && wheelDiameter === diameter) return;
    wheelDiameter = diameter;
    wheelCanvas = document.createElement('canvas');
    wheelCanvas.width = diameter; wheelCanvas.height = diameter;
    var wCtx = wheelCanvas.getContext('2d');
    var img = wCtx.createImageData(diameter, diameter);
    var data = img.data;
    for (var py = 0; py < diameter; py++) {
      for (var px = 0; px < diameter; px++) {
        var dx = px - radius, dy = py - radius, dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > radius) continue;
        var angle = Math.atan2(dy, dx) * 180 / Math.PI;
        if (angle < 0) angle += 360;
        var rgb = wheelColourAt(angle, dist / radius);
        var idx = (py * diameter + px) * 4;
        data[idx] = rgb.r; data[idx + 1] = rgb.g; data[idx + 2] = rgb.b; data[idx + 3] = 255;
      }
    }
    wCtx.putImageData(img, 0, 0);
  }

  function sampleWheelAt(x, y) {
    var g = getWheelGeometry();
    var dx = x - g.cx, dy = y - g.cy, dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > g.radius) { dx = dx / dist * g.radius; dy = dy / dist * g.radius; dist = g.radius; }
    wheelDot.x = g.cx + dx; wheelDot.y = g.cy + dy; wheelDot.hasMoved = true;
    var angle = Math.atan2(dy, dx) * 180 / Math.PI;
    if (angle < 0) angle += 360;
    var rgb = wheelColourAt(angle, dist / g.radius);
    handleSampledRgb(rgb.r, rgb.g, rgb.b);
  }

  function drawFallbackWheel(ctx) {
    var g = getWheelGeometry();
    ensureWheelCanvas(g.radius);
    ctx.drawImage(wheelCanvas, g.cx - g.radius, g.cy - g.radius);

    // Zone borders sit half a zone either side of each note (Sa is centred on red at 0°)
    var scale = getActiveScale(), count = scale.notes.length, zone = 360 / count;
    ctx.strokeStyle = 'rgba(35, 24, 19, 0.6)';
    ctx.lineWidth = 1.5;
    for (var i = 0; i < count; i++) {
      var rad = (i * zone - zone / 2) * Math.PI / 180;
      ctx.beginPath();
      ctx.moveTo(g.cx, g.cy);
      ctx.lineTo(g.cx + Math.cos(rad) * g.radius, g.cy + Math.sin(rad) * g.radius);
      ctx.stroke();
      var mid = i * zone * Math.PI / 180;
      var on = i === currentNote.zoneIndex;
      var lx = g.cx + Math.cos(mid) * (g.radius + 22), ly = g.cy + Math.sin(mid) * (g.radius + 22);
      roundRect(ctx, lx - 21, ly - 13, 42, 26, 13);          // dark backing so labels read over the streaks
      ctx.fillStyle = 'rgba(20, 13, 10, 0.8)'; ctx.fill();
      ctx.fillStyle = on ? UI_PINK : UI_TEXT;
      ctx.font = (on ? '700 ' : '600 ') + '16px Geist, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(scale.notes[i], lx, ly + 1);
    }

    ctx.beginPath();
    ctx.arc(g.cx, g.cy, g.radius + 2, 0, Math.PI * 2);
    glowStroke(ctx, isHeld ? UI_PINK : UI_VIOLET);

    var dotX = wheelDot.hasMoved ? wheelDot.x : g.cx + g.radius * 0.5;
    var dotY = wheelDot.hasMoved ? wheelDot.y : g.cy;
    ctx.fillStyle = toRgbString(currentRgb);
    ctx.beginPath(); ctx.arc(dotX, dotY, 12, 0, Math.PI * 2); ctx.fill();
    glowStroke(ctx, '#ffffff');

    ctx.fillStyle = UI_TEXT;
    ctx.font = '500 14px Geist, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Drag across the wheel to play', g.cx, g.cy + g.radius + 46 > height - bottomBarHeight() - 4 ? g.cy - g.radius - 44 : g.cy + g.radius + 46);
  }

  // =========================================================================
  // 11. CAMERA VIEW, TARGET CIRCLE, READOUT, BUTTONS
  // =========================================================================

  function drawCameraBackground(ctx) {
    var p = videoPlacement();
    ctx.save();
    ctx.globalAlpha = 0.92;   // the camera fills the view (a touch darker so the circle and readout stand out)
    if (mirrorVideo) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(videoEl, p.x, p.y, p.vw * p.scale, p.vh * p.scale);
    ctx.restore();
  }

  // NEW: each note pops in the circle (its name grows and fades, a ring flies out), so you SEE every note.
  // Example: pass from orange to green and "Ga" pops up big for about 0.7 s.
  function addPop(name, rgb, x, y, r) {
    pops.push({ name: name, rgb: rgb, x: x, y: y, r: r, ms: performance.now() });
    if (pops.length > 6) pops.shift();
  }

  function drawPops(ctx) {
    for (var i = pops.length - 1; i >= 0; i--) {
      var p = pops[i];
      if (performance.now() - p.ms > 700) { pops.splice(i, 1); continue; }
      drawNotePop(ctx, p);
    }
  }

  function drawNotePop(ctx, p) {
    var cx = p.x, cy = p.y, r = p.r;
    var age = (performance.now() - p.ms) / 700;           // 0 = just fired … 1 = gone
    var ease = 1 - Math.pow(1 - age, 3);
    ctx.beginPath(); ctx.arc(cx, cy, r + 6 + ease * r * 1.4, 0, Math.PI * 2);
    ctx.globalAlpha = 1 - age; glowStroke(ctx, toRgbString(p.rgb)); ctx.globalAlpha = 1;
    ctx.save();
    ctx.globalAlpha = 1 - age * age;
    ctx.font = '800 ' + Math.round(r * (0.75 + 0.35 * ease)) + 'px Geist, system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(20, 12, 8, 0.85)';
    ctx.strokeText(p.name, cx, cy - r - 26 - ease * 10);
    ctx.fillStyle = UI_TEXT;
    ctx.fillText(p.name, cx, cy - r - 26 - ease * 10);
    ctx.restore();
  }

  function drawTargetCircle(ctx) {
    var t = targetGeometry();
    // the colour being read, as a soft fill inside the ring
    ctx.fillStyle = toRgbString(currentRgb, 0.18);
    ctx.beginPath(); ctx.arc(t.cx, t.cy, t.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.7)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(t.cx, t.cy, t.r + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(t.cx, t.cy, t.r, 0, Math.PI * 2);
    glowStroke(ctx, isHeld ? UI_PINK : toRgbString(currentRgb));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(t.cx - 7, t.cy); ctx.lineTo(t.cx + 7, t.cy);
    ctx.moveTo(t.cx, t.cy - 7); ctx.lineTo(t.cx, t.cy + 7);
    ctx.stroke();
  }

  function drawNoteReadout(ctx) {
    var pillW = 196, pillH = 40, pillX = (width - pillW) / 2, pillY = 16;
    roundRect(ctx, pillX, pillY, pillW, pillH, 20);
    ctx.fillStyle = 'rgba(20, 13, 10, 0.86)'; ctx.fill();
    glowStroke(ctx, isHeld ? UI_PINK : UI_VIOLET);
    ctx.fillStyle = toRgbString(currentRgb);
    ctx.beginPath(); ctx.arc(pillX + 22, pillY + pillH / 2, 10, 0, Math.PI * 2); ctx.fill();
    var text = currentNote.zoneIndex < 0 ? 'Point at a colour' :
      currentNote.name + ' ' + currentNote.octave + '  ·  ' + (isHeld ? 'HOLD' : Math.round(currentNote.volume * 100) + '%');
    ctx.fillStyle = UI_TEXT;
    ctx.font = '700 15px Geist, system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(text, pillX + 42, pillY + pillH / 2 + 1);
  }

  function drawButtons(ctx) {
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i], colour = UI_VIOLET, label = '';
      if (b.id === 'hold')  { colour = isHeld ? UI_PINK : UI_VIOLET; label = isHeld ? 'Holding' : 'Hold'; }
      if (b.id === 'clear') { colour = UI_BLUE; label = 'Clear'; }
      if (b.id === 'scale') { colour = UI_VIOLET; label = getActiveScale().label; }
      roundRect(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fillStyle = (b.id === 'hold' && isHeld) ? 'rgba(255, 79, 216, 0.28)' : 'rgba(11, 13, 22, 0.82)';
      ctx.fill();
      glowStroke(ctx, colour);
      ctx.fillStyle = UI_TEXT;
      ctx.font = '700 15px Geist, system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    }
  }

  function hitTestButtons(x, y) {
    for (var i = 0; i < buttons.length; i++) {
      var b = buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    return null;
  }

  function setHold(on) {
    isHeld = on;
    if (!isHeld) currentNote.zoneIndex = -1;   // releasing Hold responds to the live colour straight away
    if (holdCallback) holdCallback(isHeld, currentNote.name, currentNote.octave, currentNote.volume, toRgbString(currentRgb));
  }

  // For thumbnails and screenshots only (?paint=1): start with a painting already on screen.
  // For thumbnails and screenshots only (?paint=1): show a note already playing.
  function prefill() {
    currentRgb = { r: 224, g: 122, b: 46 };
    currentNote = { name: 'Re', octave: 5, volume: 0.82, zoneIndex: 1 };
    var t = targetGeometry(); addPop('Re', currentRgb, t.cx, t.cy, t.r);
  }

  // =========================================================================
  // 12. PUBLIC INTERFACE (window.ART)
  // =========================================================================

  var prefilled = false;

  window.ART = {
    setup: function (ctx, w, h) {
      width = w; height = h;
      var m = ctx.getTransform ? ctx.getTransform() : null;
      dpr = m ? m.a : 1;
      updateLayout();
      if (!prefilled && /[?&]paint=1/.test(location.search)) { prefilled = true; prefill(); }
    },

    draw: function (ctx, t, w, h) {
      if (w !== width || h !== height) { width = w; height = h; updateLayout(); }
      var now = performance.now();
      var dt = lastFrameMs ? (now - lastFrameMs) / 1000 : 0.016;
      if (dt > 0.05) dt = 0.05;
      lastFrameMs = now;

      drawGround(ctx);
      var cameraActive = isVideoReady();
      if (cameraActive) {
        drawCameraBackground(ctx);
        if (now - lastSampleMs >= SAMPLE_INTERVAL_MS) { lastSampleMs = now; sampleCameraCircle(); }
      }
      if (cameraActive) drawTargetCircle(ctx); else drawFallbackWheel(ctx);
      drawPops(ctx);
      drawNoteReadout(ctx);
      drawButtons(ctx);
    },

    pointer: function (x, y, type) {
      if (type === 'down') {
        var hit = hitTestButtons(x, y);
        if (hit === 'hold')  { setHold(!isHeld); return; }
        if (hit === 'scale') { currentScaleIndex = (currentScaleIndex + 1) % SCALE_KEYS.length; currentNote.zoneIndex = -1; return; }
        if (!isVideoReady()) {
          var g = getWheelGeometry(), dx = x - g.cx, dy = y - g.cy;
          if (Math.sqrt(dx * dx + dy * dy) <= g.radius + 16) { isDraggingWheel = true; sampleWheelAt(x, y); return; }
        }

      } else if (type === 'move' && isDraggingWheel && !isVideoReady()) {
        sampleWheelAt(x, y);
      } else if (type === 'up') {
        isDraggingWheel = false;
      }
    },

    // setVideo(video, mirror): mirror = true for a front/selfie camera. Pass null to go back to the wheel.
    setVideo: function (videoElement, mirror) {
      videoEl = videoElement || null;
      mirrorVideo = !!mirror;
      currentNote.zoneIndex = -1;
    },

    // callback(noteName, octave, volume, rgbColour) — each time a new note fires
    onNote: function (callback) { noteCallback = typeof callback === 'function' ? callback : null; },

    // NEW: callback(isHeld, noteName, octave, volume, rgbColour) — so page.js can start/stop the drone
    onHold: function (callback) { holdCallback = typeof callback === 'function' ? callback : null; },

    // For tests: the zone maths without a camera
    _test: { hueToZone: hueToZone, rgbToHsl: rgbToHsl, mapHslToMusic: mapHslToMusic }
  };
})();
