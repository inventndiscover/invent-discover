/*
 * "Your Human Mark" — Genuary 2027, Day 1 ("No AI could do this.")
 *
 * Drop this file in as art.js. It attaches window.ART with:
 *   - setup(ctx, w, h)
 *   - draw(ctx, t, w, h)
 *   - pointer(x, y, type)
 *   - measures()
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. COLOURS AND SETTINGS
  // Plain flat colours only — thin crisp lines, no glow, no blur, no shadows.
  // =========================================================================
  var COLORS = {
    bg: '#05060A',
    violet: '#6a5cff',
    blue: '#3fa9ff',
    pink: '#ff4fd8',
    text: '#e6e8f0',
    muted: '#7d839b',
    guide: '#31374d',
    barTrack: '#1b1f30'
  };

  var RING_PALETTE = [COLORS.violet, COLORS.blue, COLORS.pink];

  // How long the finished Human Mark takes to animate in (in seconds).
  var ANIM_DURATION = 2.0;

  // How long the pointer must stop moving to count as a pause (in milliseconds).
  var PAUSE_MIN_MS = 120;

  // =========================================================================
  // 2. PIECE STATE
  // Everything the artwork needs to remember stays right here in memory.
  // Nothing is saved to storage or sent over the network.
  // =========================================================================
  var width = 800;
  var height = 600;

  // Three possible stages: 'idle' (empty), 'drawing' (line in progress), 'done' (mark shown).
  var state = 'idle';

  // The raw points recorded while the visitor draws: { x, y, time, pressure }
  var rawPoints = [];

  // The four 0–1 measurements returned by window.ART.measures().
  var currentMeasures = {
    wobble: 0,
    speedChanges: 0,
    pauses: 0,
    pressure: 0
  };

  // The generated Human Mark geometry (rings, core line, ticks, pause knots).
  var mark = null;

  // The canvas size at the moment the line was drawn, so resizing or Full Screen
  // can scale and keep the finished mark centered cleanly.
  var markOriginW = 800;
  var markOriginH = 600;

  // Animation start timestamp (in seconds, taken from draw's t parameter so Pause works).
  var animStartT = null;
  var animProgress = 0;

  // Click/tap area for the "Draw again" button on the canvas (updated on resize).
  var buttonRect = { x: 0, y: 0, w: 0, h: 0 };

  // =========================================================================
  // 3. OPTIONAL REAL PRESSURE LISTENER
  // Your host page calls pointer(x, y, type) with 3 arguments. To still read
  // real stylus/touch PointerEvent.pressure when a device supports it, we listen
  // passively on window and grab the latest pressure value automatically.
  // =========================================================================
  var livePressure = null;
  var livePointerType = '';
  var pressureListenerAttached = false;

  function attachPressureListener() {
    if (pressureListenerAttached || typeof window === 'undefined') {
      return;
    }
    pressureListenerAttached = true;

    function capturePointerInfo(event) {
      if (typeof event.pressure === 'number') {
        livePressure = event.pressure;
      }
      if (typeof event.pointerType === 'string') {
        livePointerType = event.pointerType;
      }
    }

    window.addEventListener('pointerdown', capturePointerInfo, { passive: true });
    window.addEventListener('pointermove', capturePointerInfo, { passive: true });
  }

  // =========================================================================
  // 4. SMALL MATH HELPERS
  // Basic building blocks used throughout the calculations and drawing.
  // =========================================================================
  function clamp(value, min, max) {
    if (value < min) return min;
    if (value > max) return max;
    return value;
  }

  function dist(ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function easeOutCubic(t) {
    var inv = 1 - clamp(t, 0, 1);
    return 1 - inv * inv * inv;
  }

  // ---- CLAUDE FINISH: NEON GLOW WITH STACKED STROKES (no shadowBlur) ----
  // A neon tube looks like: a wide faint haze, a medium glow, then a thin bright core.
  // We get that by stroking the SAME path 3 times, wide + faint first, thin + bright last.
  // Example for a 1px ring: 7px at 6% opacity, 3px at 20%, then 1px at full.
  // 'lighter' blending adds colours together, so where two rings cross they glow brighter.
  // Why not shadowBlur? It is very slow on phones and looks muddy when exported.
  var GLOW_PASSES = [
    { widthMul: 7, alphaMul: 0.06 },
    { widthMul: 3, alphaMul: 0.2 },
    { widthMul: 1, alphaMul: 1 }
  ];

  // The path must already be built (beginPath ... lineTo) before calling this.
  // A canvas path stays in memory after stroke(), so we can stroke it again and again.
  function glowStroke(ctx, color, lineWidth, alpha, hotCore) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color;
    for (var g = 0; g < GLOW_PASSES.length; g++) {
      ctx.lineWidth = lineWidth * GLOW_PASSES[g].widthMul;
      ctx.globalAlpha = alpha * GLOW_PASSES[g].alphaMul;
      ctx.stroke();
    }
    // Optional white-hot centre, like the gas inside a real neon tube.
    if (hotCore) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.5, lineWidth * 0.45);
      ctx.globalAlpha = alpha * 0.75;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tells the page (measure cards, A4 button) when a mark is ready or cleared.
  function announce(ready) {
    if (typeof window.dispatchEvent !== 'function' || typeof CustomEvent !== 'function') return;
    window.dispatchEvent(new CustomEvent('humanmark', {
      detail: { ready: ready, measures: window.ART ? window.ART.measures() : null }
    }));
  }

  function getNowMs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  // =========================================================================
  // 5. RESPONSIVE LAYOUT
  // Figures out where the guide box, 4 bars, and "Draw again" button belong
  // so the piece fits both a vertical/square phone and a wide 16:9 laptop.
  // =========================================================================
  function getLayout(w, h) {
    var minDim = Math.min(w, h);
    var pad = Math.max(16, Math.round(minDim * 0.04));
    var isCompact = w < 640;

    // "Draw again" button sits at bottom left with a generous touch target.
    var btnH = isCompact ? 34 : 32;
    var btnW = isCompact ? 112 : 108;
    var btn = {
      x: pad,
      y: h - pad - btnH,
      w: btnW,
      h: btnH
    };

    // Reserve space for the UI bars so the artwork never collides with labels.
    // On phones/narrow screens: 2x2 bars at the top.
    // On laptops/wide screens: 4 bars in a single row at the bottom right.
    // CLAUDE FINISH: the 4 bars now live on the page as cards, so no top space is reserved.
    var topSafe = pad + 12;
    var bottomSafe = h - pad - btnH - 14;

    var safeBox = {
      x: pad,
      y: topSafe,
      w: Math.max(80, w - pad * 2),
      h: Math.max(80, bottomSafe - topSafe)
    };
    safeBox.cx = safeBox.x + safeBox.w * 0.5;
    safeBox.cy = safeBox.y + safeBox.h * 0.5;

    return {
      pad: pad,
      minDim: minDim,
      isCompact: isCompact,
      btn: btn,
      safeBox: safeBox
    };
  }

  // Maps a saved point from the original canvas size into the current canvas size.
  // If the window was NOT resized, this returns the exact original (x, y).
  function mapPoint(px, py, currentW, currentH) {
    if (currentW === markOriginW && currentH === markOriginH) {
      return { x: px, y: py };
    }
    var origBox = getLayout(markOriginW, markOriginH).safeBox;
    var currBox = getLayout(currentW, currentH).safeBox;
    var scale = Math.min(currBox.w / origBox.w, currBox.h / origBox.h);

    return {
      x: currBox.cx + (px - origBox.cx) * scale,
      y: currBox.cy + (py - origBox.cy) * scale
    };
  }

  // =========================================================================
  // 6. MEASURING THE HUMAN HAND
  // Turns the raw recorded points into the 4 numbers (each 0 to 1) plus
  // per-point details (local wobble, speed, pressure, pause spots).
  // =========================================================================
  function analyzeStroke(points, canvasW, canvasH) {
    // --- A. DETECT PAUSES (> 120 ms stopped in roughly one spot) ---
    // Handles both mice (which stop sending events when still) and fingers
    // (which send tiny 1-3px jitter events while held in one place).
    var pauses = [];
    var dwellRadius = 5; // pixels
    var i = 0;

    while (i < points.length - 1) {
      var anchor = points[i];
      var j = i + 1;

      // Keep stepping forward while the pointer stays within the tiny dwell circle.
      while (j < points.length && dist(anchor.x, anchor.y, points[j].x, points[j].y) <= dwellRadius) {
        j++;
      }

      var lastInside = points[j - 1];
      var dwellDuration = lastInside.time - anchor.time;

      if (dwellDuration > PAUSE_MIN_MS) {
        // Pointer lingered inside a 5px circle for more than 120 ms.
        var sumX = 0;
        var sumY = 0;
        var count = j - i;
        for (var k = i; k < j; k++) {
          sumX += points[k].x;
          sumY += points[k].y;
        }
        pauses.push({
          x: sumX / count,
          y: sumY / count,
          duration: dwellDuration
        });
        i = j;
      } else {
        // Also check a single clean time gap between point i and point i+1
        // (common on a mouse when the hand freezes completely and then moves).
        var nextPt = points[i + 1];
        var gapMs = nextPt.time - anchor.time;
        var gapDist = dist(anchor.x, anchor.y, nextPt.x, nextPt.y);
        var gapSpeed = gapMs > 0 ? gapDist / gapMs : 0;

        if (gapMs > PAUSE_MIN_MS && (gapDist < 12 || gapSpeed < 0.08)) {
          pauses.push({
            x: anchor.x,
            y: anchor.y,
            duration: gapMs
          });
        }
        i++;
      }
    }

    var totalPauseMs = 0;
    for (i = 0; i < pauses.length; i++) {
      totalPauseMs += pauses[i].duration;
    }
    // 0 ms paused -> 0.0; 1500 ms (1.5 seconds) or more -> 1.0.
    var pauseScore = clamp(totalPauseMs / 1500, 0, 1);

    // --- B. REMOVE ZERO-MOVEMENT DUPLICATES FOR SPATIAL MATH ---
    // Keeping exact repeats would distort wobble and tangent math.
    var clean = [points[0]];
    for (i = 1; i < points.length; i++) {
      var prevClean = clean[clean.length - 1];
      if (dist(prevClean.x, prevClean.y, points[i].x, points[i].y) >= 0.5) {
        clean.push(points[i]);
      }
    }
    if (clean.length < 2) {
      clean.push(points[points.length - 1]);
    }

    // --- C. COMPUTE SPEED AT EACH POINT & SPEED CHANGES ---
    // Speed is measured in pixels per millisecond (px/ms).
    var rawSpeeds = new Array(clean.length);
    var movingSpeeds = [];

    for (i = 0; i < clean.length; i++) {
      if (i === 0) {
        rawSpeeds[i] = 0;
      } else {
        var d = dist(clean[i - 1].x, clean[i - 1].y, clean[i].x, clean[i].y);
        var dt = clean[i].time - clean[i - 1].time;

        if (dt > 0 && dt <= PAUSE_MIN_MS) {
          var v = d / dt;
          rawSpeeds[i] = v;
          movingSpeeds.push(v);
        } else if (dt > PAUSE_MIN_MS) {
          // Pointer paused here; treat moving speed at this step as very low.
          rawSpeeds[i] = 0.02;
        } else {
          rawSpeeds[i] = rawSpeeds[i - 1];
        }
      }
    }
    if (clean.length > 1) {
      rawSpeeds[0] = rawSpeeds[1];
    }

    // Smooth speeds slightly (3-point average) so hardware polling hiccups
    // do not look like fake speed changes.
    var speeds = new Array(clean.length);
    for (i = 0; i < clean.length; i++) {
      var sPrev = rawSpeeds[Math.max(0, i - 1)];
      var sCurr = rawSpeeds[i];
      var sNext = rawSpeeds[Math.min(clean.length - 1, i + 1)];
      speeds[i] = (sPrev + sCurr + sNext) / 3;
    }

    // Mean and standard deviation of speed.
    var meanSpeed = 0;
    for (i = 0; i < movingSpeeds.length; i++) {
      meanSpeed += movingSpeeds[i];
    }
    meanSpeed = movingSpeeds.length > 0 ? meanSpeed / movingSpeeds.length : 0;

    var speedChangesScore = 0;
    if (movingSpeeds.length >= 2 && meanSpeed > 0.001) {
      var varianceSum = 0;
      for (i = 0; i < movingSpeeds.length; i++) {
        var diff = movingSpeeds[i] - meanSpeed;
        varianceSum += diff * diff;
      }
      var stdDev = Math.sqrt(varianceSum / movingSpeeds.length);
      // Coefficient of variation = spread divided by average speed.
      speedChangesScore = clamp(stdDev / meanSpeed, 0, 1);
    }

    // --- D. PRESSURE (REAL POINTER PRESSURE OR SPEED FALLBACK) ---
    // Check if the device gave genuine varying PointerEvent.pressure values.
    var minP = 2;
    var maxP = -1;
    var validPressureCount = 0;
    var nonDefaultPressure = false;

    for (i = 0; i < clean.length; i++) {
      var pVal = clean[i].pressure;
      if (typeof pVal === 'number' && pVal > 0 && pVal <= 1) {
        validPressureCount++;
        if (pVal < minP) minP = pVal;
        if (pVal > maxP) maxP = pVal;
        if (Math.abs(pVal - 0.5) > 0.02 && Math.abs(pVal - 1.0) > 0.02) {
          nonDefaultPressure = true;
        }
      }
    }

    var hasRealPressure =
      validPressureCount >= 2 &&
      ((maxP - minP) > 0.025 || (livePointerType === 'pen' && nonDefaultPressure));

    var pointPressures = new Array(clean.length);
    var pressureSum = 0;
    var fastRefSpeed = 1.2; // px/ms considered a light, quick stroke

    for (i = 0; i < clean.length; i++) {
      var effP;
      if (hasRealPressure && typeof clean[i].pressure === 'number') {
        effP = clamp(clean[i].pressure, 0, 1);
      } else {
        // Fallback when no pressure sensor exists:
        // slower hand = heavier press (closer to 1), faster flick = lighter press (closer to 0).
        effP = clamp(1 - speeds[i] / fastRefSpeed, 0.05, 1);
      }
      pointPressures[i] = effP;
      pressureSum += effP;
    }

    var pressureScore = clean.length > 0 ? clamp(pressureSum / clean.length, 0, 1) : 0;

    // --- E. WOBBLE (AVERAGE DISTANCE FROM A SMOOTHED COPY OF THE LINE) ---
    // Resample to even steps first so slow areas with lots of points don't skew the average.
    var sampleStep = 4; // pixels between samples
    var uniformPts = resampleForWobble(clean, sampleStep);
    var smoothedPts = smoothPolyline(uniformPts, 2, 2); // radius 2 (5-point window), 2 passes

    var totalWobbleDist = 0;
    var sampleWobble = new Array(uniformPts.length);

    for (i = 0; i < uniformPts.length; i++) {
      var wd = dist(uniformPts[i].x, uniformPts[i].y, smoothedPts[i].x, smoothedPts[i].y);
      totalWobbleDist += wd;
      sampleWobble[i] = wd;
    }

    var avgWobblePx = uniformPts.length > 0 ? totalWobbleDist / uniformPts.length : 0;
    // Reference scale: ~4.5 px of average jitter scores 1.0 (scaled gently for large/small screens).
    var wobbleRefPx = clamp(Math.min(canvasW, canvasH) * 0.007, 3.2, 5.5);
    var wobbleScore = clamp(avgWobblePx / wobbleRefPx, 0, 1);

    // Attach enriched per-point info so the Human Mark builder can use local detail.
    var smoothClean = smoothPolyline(clean, 2, 2);
    var enriched = new Array(clean.length);

    for (i = 0; i < clean.length; i++) {
      // Signed local wobble: which side of the smoothed line did the hand drift toward?
      var prevIdx = Math.max(0, i - 1);
      var nextIdx = Math.min(clean.length - 1, i + 1);
      var tx = smoothClean[nextIdx].x - smoothClean[prevIdx].x;
      var ty = smoothClean[nextIdx].y - smoothClean[prevIdx].y;
      var tLen = Math.sqrt(tx * tx + ty * ty) || 1;
      var nx = -ty / tLen;
      var ny = tx / tLen;

      var offX = clean[i].x - smoothClean[i].x;
      var offY = clean[i].y - smoothClean[i].y;
      var signedWob = offX * nx + offY * ny;

      enriched[i] = {
        x: clean[i].x,
        y: clean[i].y,
        speed: speeds[i],
        pressure: pointPressures[i],
        signedWobble: signedWob
      };
    }

    // Create a deterministic phase seed purely from the human stroke's exact timing
    // and coordinates (no Math.random), so even two careful tries never match.
    var totalDurationMs = points[points.length - 1].time - points[0].time;
    var strokeSeed =
      (totalDurationMs * 0.013 +
        avgWobblePx * 3.7 +
        meanSpeed * 11.3 +
        clean[0].x * 0.07 +
        clean[clean.length - 1].y * 0.09) %
      (Math.PI * 2);

    return {
      measures: {
        wobble: wobbleScore,
        speedChanges: speedChangesScore,
        pauses: pauseScore,
        pressure: pressureScore
      },
      enriched: enriched,
      pauses: pauses,
      meanSpeed: meanSpeed,
      strokeSeed: strokeSeed
    };
  }

  // Walks along a polyline and picks evenly spaced points every `stepPx` pixels.
  function resampleForWobble(pts, stepPx) {
    if (pts.length < 2) return pts.slice();

    var cumLen = [0];
    for (var i = 1; i < pts.length; i++) {
      cumLen[i] = cumLen[i - 1] + dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    }
    var total = cumLen[cumLen.length - 1];
    if (total < stepPx) return pts.slice();

    var count = clamp(Math.round(total / stepPx) + 1, 6, 320);
    var out = [];
    var seg = 0;

    for (var k = 0; k < count; k++) {
      var target = (k / (count - 1)) * total;
      while (seg < cumLen.length - 2 && cumLen[seg + 1] < target) {
        seg++;
      }
      var segLen = cumLen[seg + 1] - cumLen[seg];
      var frac = segLen > 0 ? (target - cumLen[seg]) / segLen : 0;
      out.push({
        x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * frac,
        y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * frac
      });
    }
    return out;
  }

  // CLAUDE FIX: averages a list of numbers with their neighbours, INCLUDING the first and last
  // (unlike smoothPolyline, which keeps the ends fixed). Example: [10, 10, 40] -> about [15, 20, 25] per pass.
  function smoothValues(vals, radius, passes) {
    var cur = vals.slice();
    for (var pass = 0; pass < passes; pass++) {
      var next = new Array(cur.length);
      for (var i = 0; i < cur.length; i++) {
        var sum = 0, count = 0;
        for (var j = Math.max(0, i - radius); j <= Math.min(cur.length - 1, i + radius); j++) {
          sum += cur[j]; count++;
        }
        next[i] = sum / count;
      }
      cur = next;
    }
    return cur;
  }

  // Smooths a list of points by averaging each point with its neighbors.
  // Keeps the very first and very last point anchored in place.
  function smoothPolyline(pts, radius, passes) {
    var current = pts.map(function (p) {
      return { x: p.x, y: p.y };
    });

    for (var pass = 0; pass < passes; pass++) {
      var next = new Array(current.length);
      for (var i = 0; i < current.length; i++) {
        if (i === 0 || i === current.length - 1) {
          next[i] = { x: current[i].x, y: current[i].y };
          continue;
        }
        var sumX = 0;
        var sumY = 0;
        var count = 0;
        var start = Math.max(0, i - radius);
        var end = Math.min(current.length - 1, i + radius);
        for (var j = start; j <= end; j++) {
          sumX += current[j].x;
          sumY += current[j].y;
          count++;
        }
        next[i] = { x: sumX / count, y: sumY / count };
      }
      current = next;
    }
    return current;
  }

  // =========================================================================
  // 7. BUILDING THE "HUMAN MARK"
  // Turns the original line + 4 human measurements into concentric fingerprint-like
  // rings wrapping around the stroke, speed-change ticks, and pause knots.
  // =========================================================================
  function buildHumanMark(analysis, canvasW, canvasH) {
    var m = analysis.measures;
    var enriched = analysis.enriched;

    // Resample the enriched stroke to a clean, steady number of points for smooth rings.
    var targetCount = 140;
    var curve = resampleEnriched(enriched, targetCount);

    // Smooth the curve ONLY to get stable, gentle normal vectors (perpendicular directions)
    // so sharp bends in a signature don't cause harsh spikes in the outer rings.
    // CLAUDE FIX: rings used to follow the exact hand line, so on sharp bends the inner side of each
    // ring folded over itself (the tangled patches). Now the rings follow a much smoother copy
    // ("ringBase") while the bright centre line still shows your real, shaky hand.
    // Example: a sharp V turns into a soft U for the rings only.
    var ringBase = smoothPolyline(curve, 4, 10);
    var guideCurve = smoothPolyline(ringBase, 3, 4);
    var normals = new Array(curve.length);
    var tangents = new Array(curve.length);
    var lastTx = 1;
    var lastTy = 0;

    for (var i = 0; i < curve.length; i++) {
      var pPrev = guideCurve[Math.max(0, i - 2)];
      var pNext = guideCurve[Math.min(curve.length - 1, i + 2)];
      var tx = pNext.x - pPrev.x;
      var ty = pNext.y - pPrev.y;
      var len = Math.sqrt(tx * tx + ty * ty);

      if (len > 0.0001) {
        tx /= len;
        ty /= len;
        lastTx = tx;
        lastTy = ty;
      } else {
        tx = lastTx;
        ty = lastTy;
      }

      tangents[i] = { x: tx, y: ty };
      normals[i] = { x: -ty, y: tx };
    }

    // Decide how many concentric rings to draw based on speed changes and pressure.
    var ringCount = Math.round(7 + m.speedChanges * 6 + m.pressure * 3);
    var minDim = Math.min(canvasW, canvasH);
    var baseStep = clamp(minDim * 0.0115, 3, 9.5);
    var pressureReach = 0.72 + m.pressure * 0.65;
    // CLAUDE FIX: keep the outermost ring within about 15% of the canvas size, so on a phone
    // the mark fits on screen. Example: 390px phone -> rings reach at most ~55px from the line.
    var maxReach = minDim * 0.15;
    var roughReach = ringCount * baseStep * pressureReach * 1.25;
    if (roughReach > maxReach) baseStep *= maxReach / roughReach;
    var meanSpeed = Math.max(analysis.meanSpeed, 0.08);

    var rings = [];

    for (var r = 1; r <= ringCount; r++) {
      var ringFrac = r / ringCount; // 0 (inner) -> 1 (outer)
      var distPos = new Array(curve.length);
      var distNeg = new Array(curve.length);

      for (i = 0; i < curve.length; i++) {
        var pt = curve[i];

        // 1) Speed changes: rushing widens the ring gap; slowing down packs rings tighter.
        var relSpeed = clamp(pt.speed / meanSpeed, 0.25, 2.2);
        var speedMod = 1 + (relSpeed - 1) * (0.22 + m.speedChanges * 0.45);

        // 2) Pressure: heavier press pushes the ring gently outward.
        var pressMod = 0.76 + pt.pressure * 0.52;

        // 3) Wobble: adds organic ripples along each ring, combining overall wobble
        //    with the exact local micro-shake recorded at this point in the stroke.
        var waveFreq = 6 + m.wobble * 18;
        var phase = (i / (curve.length - 1)) * Math.PI * waveFreq + r * 0.65 + analysis.strokeSeed;
        var rippleAmp = (m.wobble * baseStep * 1.45 + Math.abs(pt.signedWobble) * 0.65) * (0.35 + ringFrac * 0.9);
        var ripple = Math.sin(phase) * rippleAmp + pt.signedWobble * (0.3 + ringFrac * 0.35);
        // CLAUDE FIX: fade the ripple to zero over the first and last 12% of the line, so each ring
        // meets its round end-cap smoothly (before, the jump there drew straight spikes).
        // Example: at the very end endFade = 0 (no ripple); from 12% inwards endFade = 1 (full ripple).
        var edge = Math.min(i, curve.length - 1 - i) / (curve.length * 0.12);
        var endFade = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge);
        ripple *= endFade;

        // CLAUDE FIX: store the two parts separately first; the base width gets smoothed below.
        distPos[i] = r * baseStep * pressureReach * speedMod * pressMod;
        distNeg[i] = ripple;
      }
      // CLAUDE FIX: smooth the ring WIDTH along the line (not the ripple), so a sudden speed change
      // (e.g. the slow-down just before you lift your finger) can't make a ring jump in or out.
      // Example: widths 30, 30, 12, 30, 30 become roughly 26, 26, 25, 26, 26.
      var widthSm = smoothValues(distPos, 6, 4);
      for (i = 0; i < curve.length; i++) {
        var baseDist = widthSm[i];
        var rip = distNeg[i];
        distPos[i] = Math.max(2, baseDist + rip);
        distNeg[i] = Math.max(2, baseDist - rip * 0.72);
      }

      // Build one closed ring path:
      // forward along +normal -> rounded end cap -> backward along -normal -> rounded start cap.
      var ringPts = [];

      for (i = 0; i < curve.length; i++) {
        ringPts.push({
          x: ringBase[i].x + normals[i].x * distPos[i],
          y: ringBase[i].y + normals[i].y * distPos[i]
        });
      }

      // End cap wrapping smoothly around the last point of the line.
      var capSteps = 24; // CLAUDE FIX: was 8 (looked like an octagon); 24 gives a smooth round end
      var endIdx = curve.length - 1;
      for (var c = 1; c < capSteps; c++) {
        var a = (c / capSteps) * Math.PI;
        var radEnd = distPos[endIdx] * (1 - c / capSteps) + distNeg[endIdx] * (c / capSteps);
        var dirX = normals[endIdx].x * Math.cos(a) + tangents[endIdx].x * Math.sin(a);
        var dirY = normals[endIdx].y * Math.cos(a) + tangents[endIdx].y * Math.sin(a);
        ringPts.push({
          x: ringBase[endIdx].x + dirX * radEnd,
          y: ringBase[endIdx].y + dirY * radEnd
        });
      }

      // Backward along the -normal side.
      for (i = curve.length - 1; i >= 0; i--) {
        ringPts.push({
          x: ringBase[i].x - normals[i].x * distNeg[i],
          y: ringBase[i].y - normals[i].y * distNeg[i]
        });
      }

      // Start cap wrapping smoothly around the first point of the line.
      for (c = 1; c < capSteps; c++) {
        var aStart = (c / capSteps) * Math.PI;
        var radStart = distNeg[0] * (1 - c / capSteps) + distPos[0] * (c / capSteps);
        var sDirX = -normals[0].x * Math.cos(aStart) - tangents[0].x * Math.sin(aStart);
        var sDirY = -normals[0].y * Math.cos(aStart) - tangents[0].y * Math.sin(aStart);
        ringPts.push({
          x: ringBase[0].x + sDirX * radStart,
          y: ringBase[0].y + sDirY * radStart
        });
      }

      // Close the loop back to the very first point.
      ringPts.push({ x: ringPts[0].x, y: ringPts[0].y });

      // CLAUDE FIX: hide the folded bits. On the inside of a tight bend, a ring point can end up
      // much closer to the line than it should be (it "folded over"). We check every ring point:
      // if it sits nearer the line than 80% of its ring's distance, we skip it when drawing.
      // Example: ring 10 should be ~40px from the line; a point only 18px away is a fold -> hidden.
      var expected = r * baseStep * pressureReach * 0.8;
      for (var q = 0; q < ringPts.length; q++) {
        var nearest = Infinity;
        for (var bq = 0; bq < ringBase.length; bq += 2) {
          var dd = dist(ringPts[q].x, ringPts[q].y, ringBase[bq].x, ringBase[bq].y);
          if (dd < nearest) nearest = dd;
        }
        ringPts[q].hide = nearest < expected * 0.8;
      }

      // Precompute total perimeter length so we can animate the ring drawing itself cleanly.
      var ringLengths = computeCumulativeLengths(ringPts);

      // Thin line weight subtly responds to pressure (stays strictly thin: 0.65px – 1.45px).
      var lineWidth = clamp(0.65 + m.pressure * 0.65 - ringFrac * 0.25, 0.6, 1.45);
      // Plain palette colours, slightly softer opacity on outer rings for depth without blur.
      var alpha = clamp(0.92 - ringFrac * 0.52, 0.35, 0.92);

      rings.push({
        points: ringPts,
        cumLen: ringLengths.cumLen,
        totalLen: ringLengths.totalLen,
        color: RING_PALETTE[(r - 1) % RING_PALETTE.length],
        lineWidth: lineWidth,
        alpha: alpha
      });
    }

    // Build delicate accent ticks where the visitor suddenly sped up or slowed down.
    var ticks = [];
    if (m.speedChanges > 0.12 && rings.length >= 3) {
      var tickThreshold = meanSpeed * 0.22;
      for (i = 4; i < curve.length - 4; i += 4) {
        var deltaV = Math.abs(curve[i].speed - curve[i - 3].speed);
        if (deltaV > tickThreshold) {
          var side = i % 8 === 0 ? 1 : -1;
          var innerDist = baseStep * pressureReach * 1.1;
          var outerDist = baseStep * pressureReach * (2.6 + clamp(deltaV / meanSpeed, 0, 2.2) * 1.8);
          ticks.push({
            x1: curve[i].x + normals[i].x * innerDist * side,
            y1: curve[i].y + normals[i].y * innerDist * side,
            x2: curve[i].x + normals[i].x * outerDist * side,
            y2: curve[i].y + normals[i].y * outerDist * side,
            color: side > 0 ? COLORS.pink : COLORS.blue
          });
        }
      }
    }

    // Build pause "knots" — a crisp pink dot plus 1 to 3 tiny thin concentric rings
    // at every spot where the hand paused for more than 120 ms.
    var knots = [];
    for (i = 0; i < analysis.pauses.length; i++) {
      var p = analysis.pauses[i];
      var dotR = clamp(2.4 + (p.duration / 600) * 2.4, 2.4, 5.0);
      var miniRingCount = p.duration > 480 ? 3 : p.duration > 240 ? 2 : 1;
      knots.push({
        x: p.x,
        y: p.y,
        dotRadius: dotR,
        miniRings: miniRingCount
      });
    }

    return {
      core: curve,
      rings: rings,
      ticks: ticks,
      knots: knots
    };
  }

  // Resamples enriched points evenly along the line's length, interpolating
  // position, speed, pressure, and signed wobble smoothly between points.
  function resampleEnriched(pts, count) {
    if (pts.length < 2) return pts.slice();

    var lengths = computeCumulativeLengths(pts);
    var total = lengths.totalLen;
    if (total <= 0.001) return pts.slice();

    var out = [];
    var seg = 0;

    for (var k = 0; k < count; k++) {
      var target = (k / (count - 1)) * total;
      while (seg < pts.length - 2 && lengths.cumLen[seg + 1] < target) {
        seg++;
      }
      var segLen = lengths.cumLen[seg + 1] - lengths.cumLen[seg];
      var f = segLen > 0 ? (target - lengths.cumLen[seg]) / segLen : 0;
      var a = pts[seg];
      var b = pts[seg + 1];

      out.push({
        x: a.x + (b.x - a.x) * f,
        y: a.y + (b.y - a.y) * f,
        speed: a.speed + (b.speed - a.speed) * f,
        pressure: a.pressure + (b.pressure - a.pressure) * f,
        signedWobble: a.signedWobble + (b.signedWobble - a.signedWobble) * f
      });
    }
    return out;
  }

  function computeCumulativeLengths(pts) {
    var cumLen = new Array(pts.length);
    cumLen[0] = 0;
    for (var i = 1; i < pts.length; i++) {
      cumLen[i] = cumLen[i - 1] + dist(pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y);
    }
    return {
      cumLen: cumLen,
      totalLen: cumLen[pts.length - 1] || 0
    };
  }

  // =========================================================================
  // 8. DRAWING HELPERS (EMPTY STATE, LIVE LINE, HUMAN MARK, BARS, BUTTON)
  // =========================================================================

  // Draws the empty state: a clean dashed guide box and prompt text.
  function drawEmptyState(ctx, w, h, layout) {
    var box = layout.safeBox;
    var insetX = Math.round(box.w * 0.08);
    var insetY = Math.round(box.h * 0.08);
    var gx = box.x + insetX;
    var gy = box.y + insetY;
    var gw = Math.max(120, box.w - insetX * 2);
    var gh = Math.max(120, box.h - insetY * 2);

    ctx.save();
    // CLAUDE FINISH: dashed guide box in soft violet neon instead of flat grey.
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.rect(gx + 0.5, gy + 0.5, gw, gh);
    glowStroke(ctx, COLORS.violet, 1, 0.55, false);
    ctx.setLineDash([]);

    var fontSize = clamp(Math.round(layout.minDim * 0.036), 14, 20);
    ctx.font = fontSize + 'px "Geist Mono", ui-monospace, monospace';
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Draw one line. Any line.', gx + gw * 0.5, gy + gh * 0.5);
    ctx.restore();
  }

  // Draws the visitor's live line while their finger or mouse is still moving.
  function drawLiveStroke(ctx) {
    if (rawPoints.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(rawPoints[0].x, rawPoints[0].y);
    for (var i = 1; i < rawPoints.length; i++) {
      ctx.lineTo(rawPoints[i].x, rawPoints[i].y);
    }
    glowStroke(ctx, COLORS.violet, 1.8, 1, true);

    // Small pink dot at the current pen tip so drawing feels immediate.
    var tip = rawPoints[rawPoints.length - 1];
    ctx.fillStyle = COLORS.pink;
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draws part (or all) of a polyline up to `maxDist` pixels along its perimeter.
  function strokePartialPath(ctx, pts, cumLen, maxDist, w, h) {
    if (pts.length < 2 || maxDist <= 0) return;

    ctx.beginPath();
    var first = mapPoint(pts[0].x, pts[0].y, w, h);
    ctx.moveTo(first.x, first.y);

    for (var i = 1; i < pts.length; i++) {
      // CLAUDE FIX: a hidden (folded) point lifts the pen; the next visible point starts a new piece.
      var gap = pts[i].hide || pts[i - 1].hide;
      if (cumLen[i] <= maxDist) {
        var p = mapPoint(pts[i].x, pts[i].y, w, h);
        if (gap) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      } else {
        if (gap) break;
        var prevLen = cumLen[i - 1];
        var segLen = cumLen[i] - prevLen;
        if (segLen > 0) {
          var frac = (maxDist - prevLen) / segLen;
          var ix = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * frac;
          var iy = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * frac;
          var mapped = mapPoint(ix, iy, w, h);
          ctx.lineTo(mapped.x, mapped.y);
        }
        break;
      }
    }
    // CLAUDE FINISH: no stroke here any more; the caller strokes it 3 times for the glow.
  }

  // Draws the complete Human Mark, animated smoothly from progress = 0 to 1 over 2 seconds.
  function drawHumanMark(ctx, w, h, progress) {
    if (!mark) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1) Concentric rings bloom outward one after another from inner to outer.
    var ringCount = mark.rings.length;
    for (var r = 0; r < ringCount; r++) {
      var ring = mark.rings[r];
      var ringStart = ringCount > 1 ? (r / (ringCount - 1)) * 0.52 : 0;
      var localProg = clamp((progress - ringStart) / 0.48, 0, 1);
      if (localProg <= 0) continue;

      var eased = easeOutCubic(localProg);
      strokePartialPath(ctx, ring.points, ring.cumLen, ring.totalLen * eased, w, h);
      glowStroke(ctx, ring.color, ring.lineWidth, ring.alpha, false);
    }

    // 2) Speed-change accent ticks appear in the second half of the animation.
    var tickProg = easeOutCubic(clamp((progress - 0.35) / 0.55, 0, 1));
    if (tickProg > 0 && mark.ticks.length > 0) {
      for (var t = 0; t < mark.ticks.length; t++) {
        var tk = mark.ticks[t];
        var a = mapPoint(tk.x1, tk.y1, w, h);
        var b = mapPoint(tk.x2, tk.y2, w, h);
        var endX = a.x + (b.x - a.x) * tickProg;
        var endY = a.y + (b.y - a.y) * tickProg;

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(endX, endY);
        glowStroke(ctx, tk.color, 0.9, 0.75 * tickProg, false);
      }
    }

    // 3) The visitor's original hand line sits cleanly at the center of the mark.
    if (mark.core.length >= 2) {
      ctx.beginPath();
      var startPt = mapPoint(mark.core[0].x, mark.core[0].y, w, h);
      ctx.moveTo(startPt.x, startPt.y);
      for (var i = 1; i < mark.core.length; i++) {
        var cp = mapPoint(mark.core[i].x, mark.core[i].y, w, h);
        ctx.lineTo(cp.x, cp.y);
      }
      // The visitor's own line is the brightest thing: neon tube with a white-hot core.
      glowStroke(ctx, COLORS.violet, 2, 1, true);
    }

    // 4) Pause "knots": small crisp pink dots with thin mini-rings around them.
    var knotProg = easeOutCubic(clamp((progress - 0.15) / 0.65, 0, 1));
    if (knotProg > 0 && mark.knots.length > 0) {
      ctx.globalAlpha = 1;
      for (var k = 0; k < mark.knots.length; k++) {
        var knot = mark.knots[k];
        var kp = mapPoint(knot.x, knot.y, w, h);

        // Center pink dot, with a soft halo made of 2 bigger faint dots underneath (same stacking idea).
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = COLORS.pink;
        var halo = [[3.2, 0.1], [1.8, 0.25], [1, 1]];
        for (var hh = 0; hh < halo.length; hh++) {
          ctx.globalAlpha = halo[hh][1];
          ctx.beginPath();
          ctx.arc(kp.x, kp.y, knot.dotRadius * knotProg * halo[hh][0], 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Thin concentric rings around each pause knot
        ctx.lineWidth = 0.9;
        for (var mr = 1; mr <= knot.miniRings; mr++) {
          ctx.beginPath();
          ctx.arc(kp.x, kp.y, (knot.dotRadius + mr * 4.2) * knotProg, 0, Math.PI * 2);
          glowStroke(ctx, mr % 2 === 1 ? COLORS.blue : COLORS.violet, 0.9, 1, false);
        }
      }
    }

    ctx.restore();
  }

  // Draws the 4 small labelled measurement bars ("Wobble", "Speed changes", "Pauses", "Pressure").
  function drawMeasureBars(ctx, w, h, layout, progress) {
    var barAnim = easeOutCubic(clamp(progress / 0.45, 0, 1));
    var items = [
      { label: 'Wobble', value: currentMeasures.wobble, color: COLORS.violet },
      { label: 'Speed changes', value: currentMeasures.speedChanges, color: COLORS.blue },
      { label: 'Pauses', value: currentMeasures.pauses, color: COLORS.pink },
      { label: 'Pressure', value: currentMeasures.pressure, color: COLORS.violet }
    ];

    ctx.save();
    var fontSize = layout.isCompact ? 11 : 12;
    ctx.font = fontSize + 'px "Geist Mono", ui-monospace, monospace';
    ctx.textBaseline = 'bottom';

    var barH = 4;

    if (layout.isCompact) {
      // Phone / square layout: neat 2x2 grid across the top of the canvas.
      var gapX = 14;
      var gapY = 26;
      var colW = (w - layout.pad * 2 - gapX) / 2;

      for (var i = 0; i < items.length; i++) {
        var col = i % 2;
        var row = Math.floor(i / 2);
        var bx = layout.pad + col * (colW + gapX);
        var by = layout.pad + 14 + row * gapY;
        drawSingleBar(ctx, items[i], bx, by, colW, barH, barAnim);
      }
    } else {
      // Laptop / wide layout: 4 bars in a clean row along the bottom right.
      var gap = 16;
      var availW = w - layout.pad * 2 - layout.btn.w - 28;
      var singleW = clamp((availW - gap * 3) / 4, 96, 150);
      var totalRowW = singleW * 4 + gap * 3;
      var startX = w - layout.pad - totalRowW;
      var baseY = layout.btn.y + layout.btn.h - 6;

      for (var j = 0; j < items.length; j++) {
        var x = startX + j * (singleW + gap);
        drawSingleBar(ctx, items[j], x, baseY, singleW, barH, barAnim);
      }
    }

    ctx.restore();
  }

  function drawSingleBar(ctx, item, x, y, barW, barH, animFactor) {
    var shownValue = item.value * animFactor;

    // Label on the left
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.fillText(item.label, x, y - 4);

    // Numeric score (0.00 to 1.00) on the right
    ctx.fillStyle = COLORS.muted;
    ctx.textAlign = 'right';
    ctx.fillText(shownValue.toFixed(2), x + barW, y - 4);

    // Empty track
    ctx.fillStyle = COLORS.barTrack;
    ctx.fillRect(x, y, barW, barH);

    // Filled bar in one of the three plain palette colours
    var fillW = Math.round(barW * clamp(shownValue, 0, 1));
    if (fillW > 0) {
      ctx.fillStyle = item.color;
      ctx.fillRect(x, y, fillW, barH);
    }
  }

  // Draws the tappable "Draw again" text button in the bottom-left corner.
  function drawAgainButton(ctx, layout) {
    var b = layout.btn;
    buttonRect = b;

    ctx.save();
    // CLAUDE FINISH: dark fill behind the button so the rings never run through its label.
    ctx.fillStyle = 'rgba(5,6,10,0.88)';
    ctx.fillRect(b.x, b.y, b.w + 1, b.h + 1);
    ctx.beginPath();
    ctx.rect(b.x + 0.5, b.y + 0.5, b.w, b.h);
    glowStroke(ctx, COLORS.blue, 1, 1, false);

    ctx.fillStyle = COLORS.text;
    ctx.font = '13px "Geist Mono", ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Draw again', b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
    ctx.restore();
  }

  function isInsideButton(x, y) {
    // Add 6px invisible padding around the button so it is easy to tap on a phone.
    var pad = 6;
    return (
      x >= buttonRect.x - pad &&
      x <= buttonRect.x + buttonRect.w + pad &&
      y >= buttonRect.y - pad &&
      y <= buttonRect.y + buttonRect.h + pad
    );
  }

  // Resets everything cleanly back to the empty prompt screen.
  function resetPiece() {
    state = 'idle';
    rawPoints = [];
    mark = null;
    animStartT = null;
    animProgress = 0;
    currentMeasures = {
      wobble: 0,
      speedChanges: 0,
      pauses: 0,
      pressure: 0
    };
    finishedCache = null;
    announce(false);
  }

  // ---- CLAUDE FINISH: CACHE THE FINISHED MARK ----
  // Once the 2-second grow-in ends, the picture stops changing. Instead of redrawing
  // ~16 glowing rings x 4 strokes every frame (60 times a second), we paint it ONCE onto a
  // hidden canvas and then just copy that picture each frame. Example: 64 strokes per frame -> 1 copy.
  var finishedCache = null; // { canvas, w, h, dpr }

  function getFinishedCache(ctx, w, h) {
    var m = ctx.getTransform ? ctx.getTransform() : { a: 1 };
    var dpr = m.a || 1;
    if (finishedCache && finishedCache.w === w && finishedCache.h === h && finishedCache.dpr === dpr) {
      return finishedCache;
    }
    var off = document.createElement('canvas');
    off.width = Math.round(w * dpr);
    off.height = Math.round(h * dpr);
    var octx = off.getContext('2d');
    octx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawHumanMark(octx, w, h, 1);
    finishedCache = { canvas: off, w: w, h: h, dpr: dpr };
    return finishedCache;
  }

  // Box around everything in the mark (rings, ticks, knots), in the original canvas pixels.
  function markBounds() {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    function add(x, y, pad) {
      if (x - pad < minX) minX = x - pad;
      if (y - pad < minY) minY = y - pad;
      if (x + pad > maxX) maxX = x + pad;
      if (y + pad > maxY) maxY = y + pad;
    }
    for (var r = 0; r < mark.rings.length; r++) {
      var pts = mark.rings[r].points;
      for (var i = 0; i < pts.length; i++) add(pts[i].x, pts[i].y, 4);
    }
    for (var t = 0; t < mark.ticks.length; t++) {
      add(mark.ticks[t].x2, mark.ticks[t].y2, 4);
    }
    for (var k = 0; k < mark.knots.length; k++) {
      add(mark.knots[k].x, mark.knots[k].y, mark.knots[k].dotRadius * 3.2 + 14);
    }
    return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
  }

  // =========================================================================
  // 9. PUBLIC API (window.ART)
  // Connects to your page's canvas loop, resize handler, and pointer events.
  // =========================================================================
  window.ART = {
    // Runs once at startup and again whenever the canvas is resized or fullscreened.
    setup: function (ctx, w, h) {
      width = w;
      height = h;
      attachPressureListener();
      buttonRect = getLayout(w, h).btn;
    },

    // Runs every animation frame; t is elapsed time in seconds.
    draw: function (ctx, t, w, h) {
      // Keep dimensions synced even if resized between setup calls.
      width = w;
      height = h;

      // Always clear with solid background colour so Save PNG is never transparent.
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.shadowColor = 'transparent';
      ctx.globalAlpha = 1;
      ctx.setLineDash([]);
      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      var layout = getLayout(w, h);

      if (state === 'idle') {
        drawEmptyState(ctx, w, h, layout);
        return;
      }

      if (state === 'drawing') {
        drawLiveStroke(ctx);
        return;
      }

      if (state === 'done') {
        // Drive the 2-second grow-in from draw's `t` so the host Pause button pauses it too.
        var timeSec = typeof t === 'number' && !isNaN(t) ? t : 0;
        if (animStartT === null || timeSec < animStartT) {
          animStartT = timeSec;
        }
        animProgress = clamp((timeSec - animStartT) / ANIM_DURATION, 0, 1);
        // CLAUDE FINISH: reduced-motion visitors see the finished mark straight away.
        if (window.ART.reducedMotion) animProgress = 1;

        if (animProgress < 1) {
          drawHumanMark(ctx, w, h, animProgress);
        } else {
          // Finished: copy the cached picture (drawn at full sharpness) instead of redrawing.
          var cache = getFinishedCache(ctx, w, h);
          ctx.save();
          ctx.setTransform(1, 0, 0, 1, 0, 0);
          ctx.drawImage(cache.canvas, 0, 0);
          ctx.restore();
        }
        // CLAUDE FINISH: the 4 bars moved off the canvas into cards on the page (see page.js).
        // drawMeasureBars(ctx, w, h, layout, animProgress);
        drawAgainButton(ctx, layout);
      }
    },

    // Handles 'down', 'move', and 'up' from mouse, touch, or stylus.
    // Also accepts an optional 4th argument if your host page passes pressure directly.
    pointer: function (x, y, type, pressureArg) {
      var pointPressure = null;
      if (typeof pressureArg === 'number') {
        pointPressure = pressureArg;
      } else if (pressureArg && typeof pressureArg.pressure === 'number') {
        pointPressure = pressureArg.pressure;
      } else {
        pointPressure = livePressure;
      }

      if (type === 'down') {
        // If a mark is already displayed, only the "Draw again" button resets it.
        if (state === 'done') {
          if (isInsideButton(x, y)) {
            resetPiece();
          }
          return;
        }

        // Start recording a brand-new line.
        state = 'drawing';
        rawPoints = [
          {
            x: x,
            y: y,
            time: getNowMs(),
            pressure: pointPressure
          }
        ];
        return;
      }

      if (type === 'move') {
        if (state !== 'drawing') return;
        rawPoints.push({
          x: x,
          y: y,
          time: getNowMs(),
          pressure: pointPressure
        });
        return;
      }

      if (type === 'up') {
        if (state !== 'drawing') return;

        // Record the release point as well so any final pause before lifting is captured.
        rawPoints.push({
          x: x,
          y: y,
          time: getNowMs(),
          pressure: pointPressure
        });

        // Ignore accidental taps that were too tiny to be a real line.
        var totalLen = computeCumulativeLengths(rawPoints).totalLen;
        if (rawPoints.length < 3 || totalLen < 12) {
          resetPiece();
          return;
        }

        // Compute the four measurements and build the Human Mark.
        var analysis = analyzeStroke(rawPoints, width, height);
        currentMeasures = analysis.measures;
        markOriginW = width;
        markOriginH = height;
        mark = buildHumanMark(analysis, width, height);

        // Start the 2-second grow-in animation on the next draw() frame.
        animStartT = null;
        animProgress = 0;
        finishedCache = null;
        state = 'done';
        announce(true);
      }
    },

    // CLAUDE FINISH: lets the page clear the piece (used by a page button if needed).
    reset: function () {
      resetPiece();
    },

    // CLAUDE FINISH: is there a finished mark to export?
    hasMark: function () {
      return state === 'done' && !!mark;
    },

    // CLAUDE FINISH: draws the finished mark scaled to fit inside the box (bx, by, bw, bh)
    // on ANY canvas. The A4 export uses this. Example: a mark 300px wide drawn into an
    // 900px box is scaled 3x, so its lines get 3x thicker too, which suits print.
    drawMarkInto: function (ctx, bx, by, bw, bh) {
      if (!mark) return;
      var bb = markBounds();
      var s = Math.min(bw / bb.w, bh / bb.h);
      ctx.save();
      ctx.translate(bx + (bw - bb.w * s) / 2, by + (bh - bb.h * s) / 2);
      ctx.scale(s, s);
      ctx.translate(-bb.x, -bb.y);
      // Using the ORIGINAL size makes mapPoint() return points unchanged (no re-mapping).
      drawHumanMark(ctx, markOriginW, markOriginH, 1);
      ctx.restore();
    },

    // Returns a fresh copy of the 4 measurements (each 0 to 1) for your host page.
    measures: function () {
      return {
        wobble: currentMeasures.wobble,
        speedChanges: currentMeasures.speedChanges,
        pauses: currentMeasures.pauses,
        pressure: currentMeasures.pressure
      };
    }
  };
})();