// ============================================================================
// EUCLID'S TABLA — Genuary 2027, Day 3 ("A new tool in the toolbox")
// Shapes and layout drafted with Gemini; sound engine, timing, glow and mix finished with Claude.
//
// Registers window.ART for the shared runner:
//   setup(ctx, w, h), draw(ctx, t, w, h), pointer(x, y, type, e), onHit(callback)
//
// What changed from Gemini's draft (28 Dec 2026):
//   1. Sound: Mohit's 11 recorded bols (from Anunād) play through Web Audio, booked ahead
//      on the sound card's own clock, so every hit lands exactly on time.
//   2. Silent until you tap PLAY (browsers only allow sound after a tap anyway).
//   3. One step = one mātrā (beat), so Rupak really is 7 beats and Jhaptaal 10.
//      Tresillo uses 2 steps per beat (8 eighth-notes = 4 beats).
//   4. Neon glow on every hit: each shape is drawn 3 times on top of itself
//      (wide + faint, medium, thin + bright). No shadowBlur, so phones stay smooth.
//   5. A MIX slider per ring (0–100 %) — a volume knob for that ring's bol.
//   6. Bol names match the real recordings (Re and Tirkit instead of Tit and Ke).
// ============================================================================

(function () {
  'use strict';

  // Where the bol files live, worked out from this script's own address.
  // Example: art.js at /genuary-2027/day-03/art.js  ->  bols at /genuary-2027/day-03/bols/Dha.mp3
  const BOL_BASE = new URL('bols/', (document.currentScript && document.currentScript.src) || location.href).href;
  const PARAMS = new URLSearchParams(location.search);
  // ?preview=2.05 : draws the piece "playing" at 2.05 s, without sound (screenshots and the thumbnail)
  // ?preview      : plays silently with the page clock (used to film the card GIF)
  const PREVIEW = PARAMS.has('preview') ? (PARAMS.get('preview') === '' ? 'live' : parseFloat(PARAMS.get('preview'))) : null;
  const THUMB = PARAMS.has('thumb');       // ?thumb : rings only, no controls (hub card picture)

  // --------------------------------------------------------------------------
  // 1. BJORKLUND'S ALGORITHM (EUCLIDEAN RHYTHMS)  — Gemini's version, checked
  // --------------------------------------------------------------------------
  // Spreads K hits as evenly as possible over N steps, then turns the pattern clockwise by `rotate`.
  // Example, K = 3, N = 8:
  //   piles   [x][x][x] | [.][.][.][.][.]
  //   pair    [x.][x.][x.] | [.][.]          (one rest joins each hit)
  //   pair    [x..][x..] | [x.]              (the leftovers join again)
  //   one pile left over -> stop -> read left to right:  x..x..x.
  function euclid(K, N, rotate = 0) {
    const steps = Math.max(0, Math.floor(N));
    const hits = Math.max(0, Math.min(steps, Math.floor(K)));
    if (steps === 0) return [];
    if (hits === 0) return new Array(steps).fill(0);
    if (hits === steps) return new Array(steps).fill(1);

    let left = [];
    let right = [];
    for (let i = 0; i < hits; i++) left.push([1]);
    for (let i = 0; i < steps - hits; i++) right.push([0]);

    while (right.length > 1) {
      const pairs = Math.min(left.length, right.length);
      const nextLeft = [];
      for (let i = 0; i < pairs; i++) nextLeft.push(left[i].concat(right[i]));
      const nextRight = left.length > right.length ? left.slice(pairs) : right.slice(pairs);
      left = nextLeft;
      right = nextRight;
    }

    const pattern = [].concat(...left, ...right);
    const shift = ((Math.round(rotate) % steps) + steps) % steps;
    if (shift === 0) return pattern;
    const rotated = new Array(steps);
    for (let i = 0; i < steps; i++) rotated[i] = pattern[(i - shift + steps) % steps];
    return rotated;
  }

  function patternToText(pattern) {
    return pattern.map((v) => (v ? 'x' : '.')).join('');
  }

  // Console tests: now all three are checked against the known rhythms.
  //   3 over 8  = tresillo (Cuba)          x..x..x.
  //   5 over 8  = cinquillo (Cuba)         x.xx.xx.
  //   7 over 16 = Brazilian samba bell     x..x.x.x..x.x.x.
  (function runEuclidTests() {
    const tests = [[3, 8, 'x..x..x.'], [5, 8, 'x.xx.xx.'], [7, 16, 'x..x.x.x..x.x.x.']];
    console.log('--- Euclid Rhythm Tests ---');
    for (const [k, n, want] of tests) {
      const got = patternToText(euclid(k, n));
      console.log(`euclid(${k}, ${n}) = ${got}`, got === want ? '(PASS)' : `(FAIL, expected ${want})`);
    }
  })();

  // --------------------------------------------------------------------------
  // 2. DATA, COLORS, BOLS & PRESETS
  // --------------------------------------------------------------------------
  const COLORS = {
    bg: '#05060A',
    rings: ['#6a5cff', '#3fa9ff', '#ff4fd8'], // Outer: violet, Middle: blue, Inner: pink
    panelBg: '#0c0f18',
    cardBg: '#111524',
    border: '#252c45',
    track: '#1c2236',
    textMain: '#eef1f8',
    textMuted: '#8e97b2',
    playhead: '#ffffff',
  };

  // The 11 bols Mohit recorded for Anunād (one file each in bols/).
  const BOLS = ['Dha', 'Dhin', 'Na', 'Tin', 'Tun', 'Ta', 'Ge', 'Ka', 'Re', 'Te', 'Tirkit'];

  // pulse = steps per beat. Tresillo: 8 steps in 4 beats -> 2. Taals: 1 step = 1 mātrā -> 1.
  // (euclid(3,7,3) gives 3+2+2 for Rupak; euclid(4,10,2) gives 2+3+2+3 for Jhaptaal.)
  const PRESETS = [
    {
      name: 'Tresillo 3/8', tempo: 110, pulse: 2,
      rings: [
        { steps: 8, hits: 3, rotate: 0, bol: 'Dha', mix: 90 },
        { steps: 8, hits: 5, rotate: 0, bol: 'Na', mix: 70 },
        { steps: 8, hits: 4, rotate: 1, bol: 'Tin', mix: 55 },
      ],
    },
    {
      name: 'Teentaal 16', tempo: 100, pulse: 1,
      rings: [
        { steps: 16, hits: 4, rotate: 0, bol: 'Dha', mix: 90 },
        { steps: 16, hits: 7, rotate: 0, bol: 'Dhin', mix: 65 },
        { steps: 16, hits: 5, rotate: 2, bol: 'Tin', mix: 55 },
      ],
    },
    {
      name: 'Rupak 7', tempo: 96, pulse: 1,
      rings: [
        { steps: 7, hits: 3, rotate: 3, bol: 'Ge', mix: 85 },
        { steps: 7, hits: 5, rotate: 0, bol: 'Na', mix: 70 },
        { steps: 7, hits: 3, rotate: 3, bol: 'Tin', mix: 55 },
      ],
    },
    {
      name: 'Jhaptaal 10', tempo: 104, pulse: 1,
      rings: [
        { steps: 10, hits: 4, rotate: 2, bol: 'Dha', mix: 90 },
        { steps: 10, hits: 6, rotate: 0, bol: 'Ta', mix: 65 },
        { steps: 10, hits: 5, rotate: 1, bol: 'Ka', mix: 60 },
      ],
    },
  ];

  // --------------------------------------------------------------------------
  // 3. STATE
  // --------------------------------------------------------------------------
  const state = {
    width: 0,
    height: 0,
    tempo: 110,          // 60 to 160 BPM
    pulse: 2,            // steps per beat (set by the preset)
    isPlaying: false,    // silent until the visitor taps PLAY
    loading: false,      // true while the 11 bol files download
    activePreset: 0,
    hitCallback: null,
    activeSlider: null,
    pressedButton: null, // buttons fire on finger-up (phones only allow sound on "up")
    lastPulseSeen: -1,   // for the onHit callback
    rings: ['OUTER', 'MIDDLE', 'INNER'].map((label, i) => ({
      label, color: COLORS.rings[i], steps: 8, hits: 3, rotate: 0, bol: 'Dha', mix: 80, pattern: [],
    })),
  };

  function updateRingPattern(ring) {
    ring.steps = Math.max(2, Math.min(16, Math.round(ring.steps)));
    ring.hits = Math.max(0, Math.min(ring.steps, Math.round(ring.hits)));
    ring.rotate = ((Math.round(ring.rotate) % ring.steps) + ring.steps) % ring.steps;
    ring.pattern = euclid(ring.hits, ring.steps, ring.rotate);
  }

  function applyPreset(index) {
    const preset = PRESETS[index];
    if (!preset) return;
    state.activePreset = index;
    setTempo(preset.tempo);
    state.pulse = preset.pulse;
    for (let i = 0; i < 3; i++) {
      Object.assign(state.rings[i], preset.rings[i]);
      updateRingPattern(state.rings[i]);
      applyMix(i);
    }
    if (state.isPlaying && A.ctx && !state.loading) restartFromSam();   // new taal starts on sam
  }

  // --------------------------------------------------------------------------
  // 4. SOUND ENGINE (Web Audio)
  // --------------------------------------------------------------------------
  // Why "book ahead"? A screen frame comes every ~16 ms, and sometimes late. If we played a bol
  // "when the frame comes", hits would wobble by up to 16 ms — you can hear that.
  // Instead we tell the sound card the exact second: src.start(12.500) plays at 12.500 s on its clock.
  // Every frame we book all hits for the next 0.2 s. Example at 110 BPM, 2 steps per beat:
  //   one step = 60 / (110 × 2) = 0.2727 s  ->  steps booked at 12.500, 12.773, 13.045 …
  const LOOKAHEAD = 0.2;   // seconds booked ahead
  const A = {
    ctx: null,
    master: null,
    ringGain: [],
    buffers: {},   // 'Dha' -> AudioBuffer
    onset: {},     // 'Dha' -> seconds of silence at the file start, skipped so the stroke lands on the beat
    anchorTime: 0, // clock maths: pulse p plays at anchorTime + (p - anchorPulse) × stepDur
    anchorPulse: 0,
    nextPulse: 0,
    booked: [],    // strokes already handed to the sound card: [{ src, when }]
  };

  const stepDur = () => 60 / (state.tempo * state.pulse);
  const timeOf = (p) => A.anchorTime + (p - A.anchorPulse) * stepDur();
  const pulseAt = (time) => A.anchorPulse + (time - A.anchorTime) / stepDur();

  // Created inside a tap (browsers block sound that starts without one).
  function ensureAudio() {
    if (A.ctx) { if (A.ctx.state !== 'running') A.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    A.ctx = new AC({ latencyHint: 'interactive' });
    // A gentle compressor so three rings striking together never crackle.
    const comp = A.ctx.createDynamicsCompressor();
    comp.threshold.value = -10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    A.master = A.ctx.createGain();
    A.master.gain.value = 0.9;
    A.master.connect(comp).connect(A.ctx.destination);
    A.ringGain = state.rings.map((_, i) => {
      const g = A.ctx.createGain();
      g.connect(A.master);
      return g;
    });
    state.rings.forEach((_, i) => applyMix(i));
    A.ctx.resume();
  }

  // MIX slider -> ring volume. Ears hear loudness on a curve, so 50 % on the slider = 0.25 gain.
  // Example: mix 100 -> 1.0, mix 50 -> 0.25, mix 0 -> silent.
  function applyMix(i) {
    const g = A.ringGain[i];
    if (!g) return;
    const v = Math.pow(state.rings[i].mix / 100, 2);
    g.gain.setTargetAtTime(v, A.ctx.currentTime, 0.02); // 20 ms glide, no click
  }

  // Finds where the stroke actually starts (MP3 files begin with a little silence).
  // Example: Dha's first loud sample is at 0.031 s -> we start playback from 0.029 s.
  function findOnset(buf) {
    const d = buf.getChannelData(0);
    let peak = 0;
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    const th = peak * 0.08;
    for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > th) return Math.max(0, i / buf.sampleRate - 0.002);
    return 0;
  }

  let loadPromise = null;
  function loadBols() {
    if (loadPromise) return loadPromise;
    state.loading = true;
    loadPromise = Promise.all(BOLS.map((name) =>
      fetch(BOL_BASE + encodeURIComponent(name) + '.mp3')
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((ab) => new Promise((ok, no) => A.ctx.decodeAudioData(ab, ok, no)))   // callback form works on older Safari too
        .then((buf) => { A.buffers[name] = buf; A.onset[name] = findOnset(buf); })
        .catch((err) => console.warn('Bol not loaded:', name, err))
    )).then(() => { state.loading = false; });
    return loadPromise;
  }

  function playBol(ringIndex, bol, when) {
    const buf = A.buffers[bol];
    if (!buf) return;
    const src = A.ctx.createBufferSource();
    src.buffer = buf;
    src.connect(A.ringGain[ringIndex]);
    src.start(when, A.onset[bol] || 0);
    A.booked.push({ src, when });
    if (A.booked.length > 64) A.booked = A.booked.filter((b) => b.when > A.ctx.currentTime - 1);
  }

  // Cancels strokes that are booked but not heard yet (used by STOP and by preset changes).
  function cancelBooked() {
    if (!A.ctx) return;
    const now = A.ctx.currentTime;
    for (const b of A.booked) if (b.when > now) { try { b.src.stop(); } catch (e) { /* already ended */ } }
    A.booked = [];
  }

  // Back to sam (step 0): used when Play starts and when a preset is picked while playing.
  function restartFromSam() {
    cancelBooked();
    A.anchorTime = A.ctx.currentTime + 0.08;
    A.anchorPulse = 0;
    A.nextPulse = 0;
    state.lastPulseSeen = -1;
  }

  // Starts the cycle from sam (step 0) a moment from now.
  function startPlayback() {
    ensureAudio();
    if (!A.ctx) return;
    state.isPlaying = true;
    loadBols().then(() => { if (state.isPlaying) restartFromSam(); });
  }

  function stopPlayback() {
    state.isPlaying = false;
    cancelBooked();
  }

  // Tempo changes keep the current position in the cycle (no jump back to sam).
  // Example: we are at pulse 37.4 when tempo goes 100 -> 120; pulse 37.4 stays "now", later pulses come faster.
  function reanchor() {
    if (!A.ctx) return;
    const now = A.ctx.currentTime;
    A.anchorPulse = pulseAt(now);
    A.anchorTime = now;
  }
  function setTempo(bpm) {
    reanchor();
    state.tempo = Math.max(60, Math.min(160, Math.round(bpm)));
  }

  // Called every frame: books every hit that falls in the next LOOKAHEAD seconds.
  function schedule() {
    if (!state.isPlaying || !A.ctx || state.loading) return;
    const now = A.ctx.currentTime;
    // Back from Pause or a hidden tab? Skip the missed steps instead of firing them all at once.
    if (timeOf(A.nextPulse) < now - 0.05) {
      A.anchorPulse = A.nextPulse;
      A.anchorTime = now + 0.05;
    }
    while (timeOf(A.nextPulse) < now + LOOKAHEAD) {
      const when = timeOf(A.nextPulse);
      for (let r = 0; r < 3; r++) {
        const ring = state.rings[r];
        const step = A.nextPulse % ring.steps;
        if (ring.pattern[step] === 1 && ring.mix > 0) playBol(r, ring.bol, when);
      }
      A.nextPulse++;
    }
  }

  // Where the picture should be right now. The speaker is a few ms behind the clock
  // (outputLatency), so the glow waits for the sound you actually hear.
  function visualPulse(t) {
    if (PREVIEW !== null) return (PREVIEW === 'live' ? t : PREVIEW) / stepDur();
    if (!state.isPlaying || !A.ctx || state.loading) return null;
    const lat = A.ctx.outputLatency || A.ctx.baseLatency || 0;
    return pulseAt(A.ctx.currentTime - lat);
  }

  // --------------------------------------------------------------------------
  // 5. RESPONSIVE LAYOUT (PHONE = VERTICAL, LAPTOP = SIDE-BY-SIDE)
  // --------------------------------------------------------------------------
  const layout = {
    isPortrait: false, cx: 0, cy: 0, radii: [100, 72, 44],
    patternTextY: 0, patternFontSize: 13,
    panelRect: { x: 0, y: 0, w: 0, h: 0 }, cards: [], buttons: [], sliders: [],
  };

  function computeLayout(w, h) {
    state.width = w;
    state.height = h;
    const isPortrait = w < 720 || h > w * 1.05;
    layout.isPortrait = isPortrait;
    layout.buttons = [];
    layout.sliders = [];
    layout.cards = [];

    const pad = Math.max(10, Math.min(22, Math.round(Math.min(w, h) * 0.03)));
    let stageX, stageY, stageW, stageH, panelX, panelY, panelW, panelH;

    if (THUMB) {
      stageX = 0; stageY = 0; stageW = w; stageH = h;
      panelX = panelY = panelW = panelH = 0;
    } else if (isPortrait) {
      stageX = pad; stageY = pad; stageW = w - pad * 2;
      stageH = Math.floor((h - pad * 3) * 0.43);
      panelX = pad; panelY = stageY + stageH + pad; panelW = w - pad * 2; panelH = h - panelY - pad;
    } else {
      stageX = pad; stageY = pad; stageW = Math.floor((w - pad * 3) * 0.5); stageH = h - pad * 2;
      panelX = stageX + stageW + pad; panelY = pad; panelW = w - panelX - pad; panelH = h - pad * 2;
    }
    layout.panelRect = { x: panelX, y: panelY, w: panelW, h: panelH };

    const textBlockH = THUMB ? 0 : isPortrait ? 54 : 66;
    const availRingH = Math.max(80, stageH - textBlockH - 12);
    const maxRadius = Math.max(36, Math.min(stageW * 0.44, availRingH * 0.45));
    layout.cx = stageX + stageW * 0.5;
    layout.cy = stageY + availRingH * 0.5 + (THUMB ? 6 : 4);
    layout.radii = [maxRadius, maxRadius * 0.71, maxRadius * 0.42];
    layout.patternFontSize = isPortrait
      ? Math.max(10, Math.min(13, Math.floor(stageW / 30)))
      : Math.max(12, Math.min(15, Math.floor(stageW / 32)));
    layout.patternTextY = layout.cy + maxRadius + (isPortrait ? 14 : 24);
    if (THUMB) return;

    // --- Controls panel ---
    const innerPad = Math.max(8, Math.min(14, Math.floor(panelW * 0.03)));
    const gap = Math.max(6, Math.min(12, Math.floor(panelH * 0.018)));
    const contentX = panelX + innerPad;
    const contentW = panelW - innerPad * 2;
    let curY = panelY + innerPad;

    // 1. Play/Stop + Tempo
    const globalH = Math.max(34, Math.min(44, Math.floor(panelH * 0.1)));
    const playBtnW = Math.max(76, Math.min(104, Math.floor(contentW * 0.28)));
    layout.buttons.push({ id: 'playToggle', kind: 'play', x: contentX, y: curY, w: playBtnW, h: globalH });
    layout.sliders.push({
      id: 'tempo', kind: 'tempo', label: 'TEMPO', color: COLORS.textMain,
      x: contentX + playBtnW + gap + 6, y: curY, w: contentW - playBtnW - gap - 12, h: globalH,
    });
    curY += globalH + gap;

    // 2. Presets (2×2 on narrow panels, 1×4 on wide)
    const usePresetGrid = contentW < 440;
    const presetBtnH = Math.max(28, Math.min(34, Math.floor(panelH * 0.075)));
    const presetCols = usePresetGrid ? 2 : 4;
    const presetRows = usePresetGrid ? 2 : 1;
    const presetBtnW = (contentW - gap * (presetCols - 1)) / presetCols;
    for (let i = 0; i < PRESETS.length; i++) {
      layout.buttons.push({
        id: 'preset_' + i, kind: 'preset', presetIndex: i, label: PRESETS[i].name,
        x: contentX + (i % presetCols) * (presetBtnW + gap),
        y: curY + Math.floor(i / presetCols) * (presetBtnH + gap),
        w: presetBtnW, h: presetBtnH,
      });
    }
    curY += presetRows * (presetBtnH + gap);

    // 3. Three ring cards, now with 4 sliders each (N, K, ROTATE, MIX)
    const remainingH = panelY + panelH - innerPad - curY;
    const cardH = Math.max(70, (remainingH - gap * 2) / 3);
    const stackedSliders = cardH >= 150;   // tall laptop cards: 4 rows; otherwise 4 columns

    for (let r = 0; r < 3; r++) {
      const cardRect = { ringIndex: r, x: contentX, y: curY + r * (cardH + gap), w: contentW, h: cardH };
      layout.cards.push(cardRect);
      const cPad = Math.max(6, Math.min(12, Math.floor(cardH * 0.08)));
      const headerH = Math.max(24, Math.min(30, Math.floor(cardH * 0.28)));
      cardRect.headerMidY = cardRect.y + cPad + headerH * 0.5;
      const innerX = cardRect.x + cPad + 4;
      const innerW = cardRect.w - cPad * 2 - 4;
      const headerY = cardRect.y + cPad;

      const arrowW = Math.max(28, Math.min(34, Math.floor(innerW * 0.1)));
      const bolNameW = Math.max(60, Math.min(80, Math.floor(innerW * 0.24)));
      const bolStartX = innerX + innerW - (arrowW * 2 + bolNameW + 4);
      layout.buttons.push({ id: `bolPrev_${r}`, kind: 'bolPrev', ringIndex: r, label: '‹', x: bolStartX, y: headerY, w: arrowW, h: headerH });
      layout.buttons.push({ id: `bolPill_${r}`, kind: 'bolNext', ringIndex: r, isBolDisplay: true, x: bolStartX + arrowW + 2, y: headerY, w: bolNameW, h: headerH });
      layout.buttons.push({ id: `bolNext_${r}`, kind: 'bolNext', ringIndex: r, label: '›', x: bolStartX + arrowW + bolNameW + 4, y: headerY, w: arrowW, h: headerH });

      const slidersTop = headerY + headerH + Math.max(4, Math.floor(cPad * 0.6));
      const slidersAvailH = cardRect.y + cardRect.h - cPad - slidersTop;
      const ringColor = state.rings[r].color;
      const defs = stackedSliders
        ? [['steps', 'STEPS N'], ['hits', 'HITS K'], ['rotate', 'ROTATE'], ['mix', 'MIX']]
        : [['steps', 'N'], ['hits', 'K'], ['rotate', 'ROT'], ['mix', 'MIX']];

      if (stackedSliders) {
        const rowGap = 3;
        const rowH = (slidersAvailH - rowGap * 3) / 4;
        defs.forEach(([kind, label], s) => layout.sliders.push({
          id: `${kind}_${r}`, kind, ringIndex: r, label, color: ringColor, compact: false,
          x: innerX, y: slidersTop + s * (rowH + rowGap), w: innerW, h: rowH,
        }));
      } else {
        const colGap = 12;
        const colW = (innerW - colGap * 3) / 4;
        defs.forEach(([kind, label], s) => layout.sliders.push({
          id: `${kind}_${r}`, kind, ringIndex: r, label, color: ringColor, compact: true,
          x: innerX + 6 + s * (colW + colGap), y: slidersTop, w: colW - 6, h: slidersAvailH,
        }));
      }
    }
  }

  // --------------------------------------------------------------------------
  // 6. NEON GLOW HELPERS (stacked strokes, no shadowBlur)
  // --------------------------------------------------------------------------
  // One glowing line = the same path stroked 3 times:
  //   pass 1: width × 7, 12 % opacity  (soft halo)
  //   pass 2: width × 3.5, 30 % opacity (glow)
  //   pass 3: width × 1, full          (bright core)
  // shadowBlur would look similar but costs a lot on phones; three plain strokes are cheap.
  const GLOW_PASSES = [[7, 0.12], [3.5, 0.3], [1, 1]];

  function glowStroke(ctx, color, width, energy) {
    // energy 0 = plain line, 1 = full glow
    for (const [mul, alpha] of GLOW_PASSES) {
      if (mul > 1 && energy <= 0.01) continue;
      ctx.globalAlpha = mul > 1 ? alpha * energy : 1;
      ctx.strokeStyle = color;
      ctx.lineWidth = width * (mul > 1 ? mul * (0.6 + 0.4 * energy) : 1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function glowDot(ctx, x, y, r, color, energy) {
    // halo circles grow and fade with the hit, then the solid dot on top
    if (energy > 0.01) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.12 * energy; ctx.beginPath(); ctx.arc(x, y, r * (2.6 + 2.4 * energy), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.3 * energy; ctx.beginPath(); ctx.arc(x, y, r * (1.6 + 1.2 * energy), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r * (1 + 0.35 * energy), 0, Math.PI * 2); ctx.fill();
    if (energy > 0.3) {   // white-hot centre on a fresh hit
      ctx.fillStyle = '#ffffff'; ctx.globalAlpha = (energy - 0.3) / 0.7;
      ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // How "lit" a step is, from how long ago it was struck.
  // Example at 0.27 s per step: struck now -> 1.0, 0.1 s ago -> 0.67, 0.4 s ago -> 0.20.
  const GLOW_FADE = 0.25; // seconds
  function stepEnergy(pv, ring, step) {
    if (pv === null || ring.pattern[step] !== 1) return 0;
    const back = (((pv - step) % ring.steps) + ring.steps) % ring.steps; // steps since this step last played
    if (pv - back < 0) return 0;                                          // not played yet this run
    return Math.exp(-(back * stepDur()) / GLOW_FADE);
  }

  // --------------------------------------------------------------------------
  // 7. DRAWING: RINGS, DOTS, PLAYHEADS & PATTERN TEXT
  // --------------------------------------------------------------------------
  function drawClockStage(ctx, pv) {
    const { cx, cy } = layout;
    const outerR = layout.radii[0];
    const baseDotR = Math.max(3, Math.min(7, outerR * 0.045));

    // sam mark at 12 o'clock
    ctx.strokeStyle = COLORS.textMuted; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy - outerR - 14); ctx.lineTo(cx, cy - outerR - 5); ctx.stroke();

    let lastBol = null, lastBack = Infinity, lastColor = null;

    for (let r = 0; r < 3; r++) {
      const ring = state.rings[r];
      const radius = layout.radii[r];
      const N = ring.steps;
      const dim = ring.mix === 0 ? 0.35 : 1;   // a muted ring fades back
      ctx.globalAlpha = dim;

      ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke();

      const pts = [];
      let ringEnergy = 0;
      for (let i = 0; i < N; i++) {
        const a = -Math.PI / 2 + (i / N) * Math.PI * 2;
        const e = stepEnergy(pv, ring, i) * dim;
        pts.push({ x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius, hit: ring.pattern[i] === 1, e });
        ringEnergy = Math.max(ringEnergy, e);
        if (pv !== null && ring.pattern[i] === 1 && ring.mix > 0) {
          const back = (((pv - i) % N) + N) % N;
          if (pv - back >= 0 && back < lastBack) { lastBack = back; lastBol = ring.bol; lastColor = ring.color; }
        }
      }

      // the hit polygon — it flares with each stroke of this ring
      const hp = pts.filter((p) => p.hit);
      if (hp.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(hp[0].x, hp[0].y);
        for (let i = 1; i < hp.length; i++) ctx.lineTo(hp[i].x, hp[i].y);
        if (hp.length >= 3) ctx.closePath();
        ctx.globalAlpha = dim;
        glowStroke(ctx, ring.color, 1.5, Math.max(0.25, ringEnergy));   // always a faint neon, flaring on hits
      }

      // moving cursor on this ring (rings can have different N, so each has its own)
      if (pv !== null) {
        const a = -Math.PI / 2 + (((pv % N) + N) % N) / N * Math.PI * 2;
        ctx.beginPath(); ctx.arc(cx, cy, radius, a - 0.16, a);
        ctx.globalAlpha = dim;
        glowStroke(ctx, ring.color, 2.5, 0.8);
      }

      for (const p of pts) {
        ctx.globalAlpha = dim;
        if (p.hit) glowDot(ctx, p.x, p.y, baseDotR, ring.color, p.e);
        else {
          ctx.fillStyle = COLORS.bg; ctx.strokeStyle = ring.color; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2.2, baseDotR * 0.55), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    // playhead line follows the outer ring
    if (pv !== null) {
      const N = state.rings[0].steps;
      const a = -Math.PI / 2 + (((pv % N) + N) % N) / N * Math.PI * 2;
      const r0 = layout.radii[2] * 0.62;   // start outside the bol name in the centre
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * (outerR + 12), cy + Math.sin(a) * (outerR + 12));
      glowStroke(ctx, COLORS.playhead, 1.2, 0.5);
    }

    // centre: the bol you just heard (or a hint before playing)
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const inner = layout.radii[2];
    if (pv !== null && lastBol) {
      const e = Math.exp(-(lastBack * stepDur()) / 0.35);
      const fs = Math.max(12, Math.min(26, inner * 0.42));
      ctx.font = `600 ${fs}px Geist, system-ui, sans-serif`;
      ctx.fillStyle = lastColor;
      ctx.globalAlpha = 0.15 * e; ctx.fillText(lastBol, cx, cy + 1); // faint halo copy
      ctx.globalAlpha = 0.35 + 0.65 * e; ctx.fillText(lastBol, cx, cy);
      ctx.globalAlpha = 1;
    } else if (!THUMB) {
      ctx.font = `${Math.max(10, Math.min(13, inner * 0.22))}px Geist, system-ui, sans-serif`;
      ctx.fillStyle = COLORS.textMuted;
      ctx.fillText(state.loading ? 'loading…' : 'tap PLAY', cx, cy);
    }

    if (THUMB) return;
    // pattern text under the rings, e.g. "Dha    x..x..x."
    const fontSize = layout.patternFontSize;
    ctx.font = `${fontSize}px 'Geist Mono', monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (let r = 0; r < 3; r++) {
      const ring = state.rings[r];
      ctx.fillStyle = ring.color;
      ctx.globalAlpha = ring.mix === 0 ? 0.4 : 1;
      ctx.fillText(`${ring.bol.padEnd(6, ' ')} ${patternToText(ring.pattern)}`, layout.cx, layout.patternTextY + r * (fontSize + 4));
    }
    ctx.globalAlpha = 1;
  }

  // --------------------------------------------------------------------------
  // 8. DRAWING: CANVAS CONTROLS
  // --------------------------------------------------------------------------
  function getSliderInfo(slider) {
    if (slider.kind === 'tempo') return { value: state.tempo, min: 60, max: 160, display: `${state.tempo} BPM` };
    const ring = state.rings[slider.ringIndex];
    if (slider.kind === 'steps') return { value: ring.steps, min: 2, max: 16, display: `${ring.steps}` };
    if (slider.kind === 'hits') return { value: ring.hits, min: 0, max: ring.steps, display: `${ring.hits}` };
    if (slider.kind === 'mix') return { value: ring.mix, min: 0, max: 100, display: `${ring.mix}%` };
    return { value: ring.rotate, min: 0, max: Math.max(1, ring.steps - 1), display: `${ring.rotate}` };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  function drawControls(ctx) {
    const p = layout.panelRect;
    ctx.fillStyle = COLORS.panelBg; ctx.strokeStyle = COLORS.border; ctx.lineWidth = 1;
    roundRect(ctx, p.x, p.y, p.w, p.h, 12); ctx.fill(); ctx.stroke();

    for (const c of layout.cards) {
      const ring = state.rings[c.ringIndex];
      ctx.fillStyle = COLORS.cardBg; ctx.strokeStyle = COLORS.border;
      roundRect(ctx, c.x, c.y, c.w, c.h, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = ring.color; ctx.fillRect(c.x, c.y + 8, 3, c.h - 16);
      ctx.font = `600 ${Math.max(10, Math.min(12, Math.floor(c.h * 0.14)))}px Geist, system-ui, sans-serif`;
      ctx.fillStyle = ring.color; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText(`${ring.label}  ${ring.hits}/${ring.steps}`, c.x + 14, c.headerMidY);
    }

    for (const b of layout.buttons) {
      let fill = COLORS.cardBg, stroke = COLORS.border, textColor = COLORS.textMain, text = b.label || '', glow = 0;
      if (b.kind === 'play') {
        fill = state.isPlaying ? '#2a2060' : '#1a1640';
        stroke = state.isPlaying ? COLORS.rings[2] : COLORS.rings[0];
        text = state.isPlaying ? (state.loading ? '…' : '■ STOP') : '▶ PLAY';
        glow = 1;
      } else if (b.kind === 'preset') {
        const on = state.activePreset === b.presetIndex;
        fill = on ? '#1b2142' : COLORS.cardBg; stroke = on ? COLORS.rings[1] : COLORS.border;
        textColor = on ? COLORS.textMain : COLORS.textMuted; glow = on ? 0.7 : 0;
      } else if (b.isBolDisplay) {
        const ring = state.rings[b.ringIndex];
        fill = COLORS.bg; stroke = ring.color; text = ring.bol;
      } else {
        fill = COLORS.bg; textColor = state.rings[b.ringIndex].color;
      }
      if (state.pressedButton === b) fill = '#2a3050';
      ctx.fillStyle = fill;
      roundRect(ctx, b.x, b.y, b.w, b.h, 8); ctx.fill();
      glowStroke(ctx, stroke, 1, glow);
      const fs = Math.max(10, Math.min(b.kind === 'bolPrev' || b.kind === 'bolNext' && !b.isBolDisplay ? 18 : 13, Math.floor(b.h * 0.44)));
      ctx.font = `600 ${fs}px Geist, system-ui, sans-serif`;
      ctx.fillStyle = textColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
    }

    for (const s of layout.sliders) {
      const info = getSliderInfo(s);
      const ratio = info.max === info.min ? 0 : (info.value - info.min) / (info.max - info.min);
      let trackX, trackW, trackY, labelY;
      if (s.kind === 'tempo' || s.compact) {
        trackX = s.x; trackW = s.w; trackY = s.y + s.h * 0.7; labelY = s.y + 1;
        ctx.font = `${Math.max(10, Math.min(12, Math.floor(s.h * 0.3)))}px 'Geist Mono', monospace`;
        ctx.textBaseline = 'top';
        ctx.fillStyle = COLORS.textMuted; ctx.textAlign = 'left'; ctx.fillText(s.label, s.x, labelY);
        ctx.fillStyle = COLORS.textMain; ctx.textAlign = 'right'; ctx.fillText(info.display, s.x + s.w, labelY);
      } else {
        trackX = s.x + 64; trackW = Math.max(40, s.w - 64 - 40); trackY = s.y + s.h / 2;
        ctx.font = "11px 'Geist Mono', monospace"; ctx.textBaseline = 'middle';
        ctx.fillStyle = COLORS.textMuted; ctx.textAlign = 'left'; ctx.fillText(s.label, s.x, trackY);
        ctx.fillStyle = COLORS.textMain; ctx.textAlign = 'right'; ctx.fillText(info.display, s.x + s.w, trackY);
      }
      s.trackX = trackX; s.trackW = trackW;   // the pointer code reads the same numbers
      const hx = trackX + ratio * trackW;
      ctx.fillStyle = COLORS.track; roundRect(ctx, trackX, trackY - 2, trackW, 4, 2); ctx.fill();
      ctx.fillStyle = s.color; roundRect(ctx, trackX, trackY - 2, Math.max(0, hx - trackX), 4, 2); ctx.fill();
      ctx.beginPath(); ctx.arc(hx, trackY, 7, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.textMain; ctx.fill();
      glowStroke(ctx, s.color, 2, state.activeSlider === s ? 1 : 0);
    }
  }

  // --------------------------------------------------------------------------
  // 9. POINTER (TAP & DRAG)
  // --------------------------------------------------------------------------
  const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;

  function applySliderPointer(slider, x) {
    const trackX = slider.trackX ?? slider.x, trackW = slider.trackW ?? slider.w;
    const ratio = Math.max(0, Math.min(1, (x - trackX) / trackW));
    const info = getSliderInfo(slider);
    const v = Math.round(info.min + ratio * (info.max - info.min));
    if (slider.kind === 'tempo') { if (v !== state.tempo) setTempo(v); return; }
    const ring = state.rings[slider.ringIndex];
    if (slider.kind === 'mix') { ring.mix = v; applyMix(slider.ringIndex); return; }   // mix is not a rhythm change
    if (ring[slider.kind] === v) return;
    state.activePreset = -1;
    ring[slider.kind] = v;
    updateRingPattern(ring);
  }

  function handleButton(btn) {
    if (btn.kind === 'play') { if (state.isPlaying) stopPlayback(); else startPlayback(); return; }
    if (btn.kind === 'preset') { applyPreset(btn.presetIndex); return; }
    if (btn.kind === 'bolPrev' || btn.kind === 'bolNext') {
      const ring = state.rings[btn.ringIndex];
      const step = btn.kind === 'bolNext' ? 1 : -1;
      ring.bol = BOLS[(BOLS.indexOf(ring.bol) + step + BOLS.length) % BOLS.length];
      state.activePreset = -1;
      // audition the new bol once (only after sound is switched on)
      if (A.ctx && A.buffers[ring.bol] && !state.isPlaying) playBol(btn.ringIndex, ring.bol, A.ctx.currentTime + 0.01);
    }
  }

  // --------------------------------------------------------------------------
  // 10. PUBLIC API (window.ART)
  // --------------------------------------------------------------------------
  applyPreset(0);

  window.ART = {
    setup(ctx, w, h) { computeLayout(w, h); },

    draw(ctx, t, w, h) {
      if (w !== state.width || h !== state.height) computeLayout(w, h);
      schedule();
      const pv = visualPulse(t);

      // onHit(ringIndex, bol, time): fired once per struck step, in step with the picture
      if (pv !== null && state.hitCallback) {
        const p = Math.floor(pv);
        if (p !== state.lastPulseSeen && p >= 0) {
          state.lastPulseSeen = p;
          state.rings.forEach((ring, r) => { if (ring.pattern[p % ring.steps] === 1) state.hitCallback(r, ring.bol, t); });
        }
      }

      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, w, h);
      drawClockStage(ctx, pv);
      if (!THUMB) drawControls(ctx);
    },

    pointer(x, y, type, e) {
      if (THUMB) return;
      if (type === 'down') {
        for (const s of layout.sliders) {
          if (inRect(x, y, { x: s.x - 8, y: s.y - 6, w: s.w + 16, h: s.h + 12 })) {
            state.activeSlider = s; applySliderPointer(s, x); return;
          }
        }
        state.pressedButton = layout.buttons.find((b) => inRect(x, y, b)) || null;
      } else if (type === 'move') {
        if (state.activeSlider) applySliderPointer(state.activeSlider, x);
      } else if (type === 'up') {
        // Buttons act on finger-up, inside the same button: phones only allow sound to start on "up",
        // and sliding off a button cancels it (like a normal app button).
        const b = state.pressedButton;
        const cancelled = e && e.type === 'pointercancel';
        if (b && !cancelled && inRect(x, y, b)) handleButton(b);
        state.pressedButton = null;
        state.activeSlider = null;
      }
    },

    onHit(callback) { state.hitCallback = typeof callback === 'function' ? callback : null; },
  };
})();
