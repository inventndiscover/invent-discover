// ============================================================================
// Ek Lakeer (One Line) — Genuary 2027, Day 10 ("Single line.", prompt by Jos Vromans)
// Draw ONE line. A playhead reads it as a melody in a raga, over a 16-beat Teentaal theka.
//
// Who did what:
//  - Gemini drafted the grid, layout, presets, scale tables, snapping and meend detection.
//  - Claude added: proper Indian note names, steadier snapping (hysteresis), the melody
//    "score" built from the line, the bansuri-like voice with real glides, Mohit's recorded
//    tabla bols for the theka, timing on the sound card's clock, the MIX slider and the neon glow.
// ============================================================================

(function () {
  'use strict';

  // Where the bol files live, next to this art.js.
  // Example: /genuary-2027/day-10/art.js  ->  /genuary-2027/day-10/bols/Dha.mp3
  var BOL_BASE = new URL('bols/', (document.currentScript && document.currentScript.src) || location.href).href;

  // --------------------------------------------------------------------------
  // 1. COLOURS & CONSTANTS
  // --------------------------------------------------------------------------
  var COLORS = {
    bg: '#05060A',
    gridFaint: 'rgba(255, 255, 255, 0.07)',
    gridAccent: 'rgba(255, 255, 255, 0.18)',
    panelBg: 'rgba(255, 255, 255, 0.04)',
    panelBorder: 'rgba(255, 255, 255, 0.14)',
    textMain: '#FFFFFF',
    textDim: 'rgba(255, 255, 255, 0.55)',
    line: '#FFFFFF',
    violet: '#6a5cff',
    blue: '#3fa9ff',
    pink: '#ff4fd8',
    teal: '#2EE6C8'
  };

  var TOTAL_BEATS = 16;
  var MIN_BPM = 60;
  var MAX_BPM = 160;

  // Teentaal: tali (clap) and khali (wave) signs under beats 1, 5, 9, 13.
  var TEENTAAL_MARKERS = {
    1: { symbol: 'X', label: 'Sam', color: COLORS.pink },
    5: { symbol: '2', label: 'Tali', color: COLORS.blue },
    9: { symbol: '0', label: 'Khali', color: COLORS.violet },
    13: { symbol: '3', label: 'Tali', color: COLORS.blue }
  };

  // The Teentaal theka, one bol per beat (4 vibhags of 4).
  // Beats 10–13 (Tin Tin Ta | Ta) are the "empty" khali side: no bass (bayan) stroke.
  var THEKA = ['Dha', 'Dhin', 'Dhin', 'Dha', 'Dha', 'Dhin', 'Dhin', 'Dha',
               'Dha', 'Tin', 'Tin', 'Ta', 'Ta', 'Dhin', 'Dhin', 'Dha'];
  var BOLS = ['Dha', 'Dhin', 'Tin', 'Ta'];

  // --------------------------------------------------------------------------
  // 2. RAGA SCALES (data tables)
  // semitones = steps above Sa. 0 = Sa, 12 = Sa one octave up, 24 = two octaves up.
  // Names follow Bhatkhande notation:
  //   lower case = komal (flat), e.g. r = komal Re
  //   M′ = tivra (sharp) Ma (Bhatkhande writes a small line above the M)
  //   one dot above = the upper octave (taar saptak), e.g. Ṡ ; two dots = the octave above that.
  // Example: in Bhupali, row 5 is Ṡ = 12 semitones = exactly twice the frequency of Sa.
  // --------------------------------------------------------------------------
  var DOT = '\u0307';   // combining dot above
  var DOTS = '\u0308';  // combining two dots above
  var TIVRA = '\u2032'; // prime mark: M′ = tivra Ma

  function threeOctaveLabels(base) {
    // base = names in one octave, e.g. ['S','R','G','P','D']
    var out = base.slice();
    for (var i = 0; i < base.length; i++) out.push(base[i] + DOT);
    out.push('S' + DOTS);
    return out;
  }

  var SCALES = [
    { id: 'bhupali', name: 'Bhupali', time: 'Evening', andolan: [], semitones: [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24],
      labels: threeOctaveLabels(['S', 'R', 'G', 'P', 'D']) },
    { id: 'yaman', name: 'Yaman', time: 'Evening', andolan: [], semitones: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21, 23, 24],
      labels: threeOctaveLabels(['S', 'R', 'G', 'M' + TIVRA, 'P', 'D', 'N']) },
    { id: 'bhairav', name: 'Bhairav', time: 'Morning', andolan: [1, 8], semitones: [0, 1, 4, 5, 7, 8, 11, 12, 13, 16, 17, 19, 20, 23, 24],
      labels: threeOctaveLabels(['S', 'r', 'G', 'm', 'P', 'd', 'N']) }
  ];

  // time = when the raga is traditionally performed (shown in the header).
  // andolan = notes (semitones within one octave) played with a slow, wide sway.
  // Example: Bhairav's komal Re (1) and komal Dha (8) sway; its Ga (4) is held steady.

  // Sa is tuned to Mohit's own tabla: his Tin/Dhin ring at about 525 Hz (a high C), so Sa = half of that.
  // Any note: frequency = SA_HZ × 2^(semitones ÷ 12). Example: Pa (7) = 262.6 × 1.498 = 393 Hz.
  var SA_HZ = 262.6;

  var PRESETS = [
    { id: 'straight', name: 'Straight line', short: 'Straight' },
    { id: 'wave', name: 'Wave', short: 'Wave' },
    { id: 'mountain', name: 'Mountain', short: 'Mountain' },
    { id: 'skyline', name: 'Mumbai skyline', short: 'Skyline' }
  ];

  // --------------------------------------------------------------------------
  // 3. STATE
  // --------------------------------------------------------------------------
  var state = {
    width: 0, height: 0,
    scaleIndex: 0,
    activePresetId: 'wave',
    bpm: 100,
    mix: 50,               // 0 = melody only, 50 = both full, 100 = tabla only
    playheadBeat: 0,       // 0..16, where the playhead is drawn
    lastTime: null,
    lastBeatNumber: -1,    // 1..16
    activeRowIndex: null,
    activeGliding: false,
    activeEvent: null,
    points: [],            // the one line, as {u, v} from 0 to 1
    maxU: -1,
    melody: { events: [], phrases: [] },   // the "score" read from the line (section 6)
    dragMode: null,        // null | 'draw' | 'tempo' | 'mix'
    layout: null,
    noteCallback: null,
    beatCallback: null
  };

  // --------------------------------------------------------------------------
  // 4. HELPERS
  // --------------------------------------------------------------------------
  function clamp(value, min, max) { return value < min ? min : value > max ? max : value; }
  function getCurrentScale() { return SCALES[state.scaleIndex]; }
  function pointInRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function normalizePointerType(type) {
    var t = String(type || '').toLowerCase();
    if (t.indexOf('down') !== -1 || t.indexOf('start') !== -1) return 'down';
    if (t.indexOf('move') !== -1) return 'move';
    if (t.indexOf('up') !== -1 || t.indexOf('end') !== -1 || t.indexOf('cancel') !== -1) return 'up';
    return t;
  }
  function wrapBeat(b) { return ((b % TOTAL_BEATS) + TOTAL_BEATS) % TOTAL_BEATS; }

  // --------------------------------------------------------------------------
  // 5. PRESETS (Gemini) — each makes one left-to-right list of {u, v} points
  // --------------------------------------------------------------------------
  function loadPreset(presetId) {
    var pts = [], i, steps = 160;
    if (presetId === 'straight') {
      pts.push({ u: 0, v: 0.5 }, { u: 1, v: 0.5 });
    } else if (presetId === 'wave') {
      for (i = 0; i <= steps; i++) {
        var uw = i / steps;
        pts.push({ u: uw, v: clamp(0.5 + 0.38 * Math.sin(uw * Math.PI * 2), 0.05, 0.95) });
      }
    } else if (presetId === 'mountain') {
      for (i = 0; i <= steps; i++) {
        var um = i / steps;
        pts.push({ u: um, v: clamp(0.08 + 0.84 * Math.sin(um * Math.PI), 0.05, 0.95) });
      }
    } else if (presetId === 'skyline') {
      // [start beat, end beat, height]: flat rooftops joined by sheer walls
      var b = [[0, 2, 0.2], [2, 4, 0.5], [4, 5.5, 0.8], [5.5, 7, 0.35], [7, 9.5, 0.92],
               [9.5, 11, 0.6], [11, 13, 0.25], [13, 14.5, 0.72], [14.5, 16, 0.4]];
      for (i = 0; i < b.length; i++) {
        var s = b[i][0] / TOTAL_BEATS, e = b[i][1] / TOTAL_BEATS;
        pts.push({ u: i === 0 ? s : s + 0.0005, v: b[i][2] });
        pts.push({ u: e, v: b[i][2] });
      }
    }
    state.points = pts;
    state.maxU = pts.length ? pts[pts.length - 1].u : -1;
    state.activePresetId = presetId;
    lineChanged();
  }

  // --------------------------------------------------------------------------
  // 6. READING THE LINE AS MUSIC
  // --------------------------------------------------------------------------

  // Height of the line at a beat (0..16), or null where nothing is drawn. (Gemini)
  // Example: points (u 0, v 0.2) and (u 0.5, v 0.6); at beat 4 (u 0.25) we are halfway, so v = 0.4.
  function sampleLineAtBeat(beat) {
    var pts = state.points;
    if (!pts.length) return null;
    var u = beat / TOTAL_BEATS;
    if (pts.length === 1) return Math.abs(u - pts[0].u) <= 0.25 / TOTAL_BEATS ? pts[0].v : null;
    if (u < pts[0].u || u > pts[pts.length - 1].u) return null;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      if (u >= a.u && u <= b.u) {
        var span = b.u - a.u;
        return span <= 1e-6 ? b.v : a.v + (b.v - a.v) * (u - a.u) / span;
      }
    }
    return pts[pts.length - 1].v;
  }

  // Snapping: height -> nearest row. (Gemini)
  // Example (Bhupali, 11 rows = 10 gaps): v = 0.47 -> 0.47 × 10 = 4.7 -> rounds to 5 -> Ṡ.
  function snapHeightToRow(v, scale) {
    return Math.round(clamp(v, 0, 1) * (scale.semitones.length - 1));
  }

  // Claude: "sticky" snapping, so a shaky hand near the border of two rows doesn't flicker.
  // The note only changes once the line is 0.62 of a row away from the current one (not 0.5).
  // Example: holding G (row 2), the line wobbles to 2.55 -> still G; it reaches 2.65 -> now P (row 3).
  var STICK = 0.62;
  var RES = 32;   // the line is read 32 times per beat

  // Builds the "score": a list of notes {row, start, end, glide} for one 16-beat cycle,
  // then groups notes joined by glides into phrases (one breath of the flute each).
  function buildMelody() {
    var scale = getCurrentScale(), maxRow = scale.semitones.length - 1;
    var events = [], cur = null, i, b, v, exact;
    for (i = 0; i <= TOTAL_BEATS * RES; i++) {
      b = i / RES;
      v = sampleLineAtBeat(b);
      if (v === null) { if (cur) { events.push(cur); cur = null; } continue; }
      exact = clamp(v, 0, 1) * maxRow;
      if (cur && Math.abs(exact - cur.row) < STICK) { cur.end = b; continue; }
      var row = Math.round(exact);
      if (cur && row === cur.row) { cur.end = b; continue; }
      if (cur) { cur.end = b; events.push(cur); }
      cur = { row: row, start: b, end: b };
    }
    if (cur) events.push(cur);
    events = events.filter(function (e) { return e.end - e.start > 0.02; });
    // A single tap = one dot: give it a short note.
    if (state.points.length === 1 && !events.length) {
      var p = state.points[0], c = p.u * TOTAL_BEATS;
      events.push({ row: snapHeightToRow(p.v, scale), start: Math.max(0, c - 0.25), end: Math.min(16, c + 0.25) });
    }

    // Meend or jump? (Gemini's rule) Compare the line just before and after the border.
    // If it moved less than 0.65 of a row in 0.12 beats it is a gentle slope -> glide.
    // The skyline's walls jump many rows at once -> a clean step, no glide.
    var rowH = 1 / maxRow;
    for (i = 0; i < events.length; i++) {
      var e = events[i], n = events[i + 1];
      e.semis = scale.semitones[e.row];
      e.label = scale.labels[e.row];
      e.glide = false;
      if (n && Math.abs(n.start - e.end) < 1e-6 && e.end - e.start >= 0.15) {
        var vb = sampleLineAtBeat(Math.max(0, e.end - 0.06)), va = sampleLineAtBeat(Math.min(16, e.end + 0.06));
        if (vb !== null && va !== null && Math.abs(va - vb) / rowH < 0.65) e.glide = true;
      }
    }
    // Phrases: a new breath starts after a gap, a jump, or at sam.
    var phrases = [], ph = null;
    for (i = 0; i < events.length; i++) {
      if (!ph || !events[i - 1].glide) { ph = { start: events[i].start, events: [] }; phrases.push(ph); }
      ph.events.push(events[i]);
      ph.end = events[i].end;
    }
    state.melody = { events: events, phrases: phrases };
  }

  function eventAt(beat) {
    var ev = state.melody.events;
    for (var i = 0; i < ev.length; i++) if (beat >= ev[i].start && beat < ev[i].end) return ev[i];
    return null;
  }

  // --------------------------------------------------------------------------
  // 7. SOUND (Claude) — made in Web Audio, started by a tap
  // --------------------------------------------------------------------------
  var LOOKAHEAD = 0.25;   // seconds of music booked ahead on the sound card's clock
  var A = { ctx: null, playing: false, loading: false, buffers: {}, onset: {}, voices: [], strokes: [],
            anchorTime: 0, anchorBeat: 0, nextBeat: 0, melCursor: 0 };

  var spb = function () { return 60 / state.bpm; };                       // seconds per beat
  var beatToTime = function (b) { return A.anchorTime + (b - A.anchorBeat) * spb(); };
  var timeToBeat = function (t) { return A.anchorBeat + (t - A.anchorTime) / spb(); };
  var hz = function (semis) { return SA_HZ * Math.pow(2, semis / 12); };

  function ensureAudio() {
    if (A.ctx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    var c = A.ctx = new AC({ latencyHint: 'interactive' });
    // master: a gentle compressor so flute + tabla never crackle
    var comp = c.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    A.master = c.createGain(); A.master.gain.value = 0.9;
    A.master.connect(comp).connect(c.destination);
    // a small room: reverb made from 1.8 s of fading noise (no file needed)
    var len = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, len, c.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    A.verb = c.createConvolver(); A.verb.buffer = ir;
    var wet = c.createGain(); wet.gain.value = 0.22;
    A.verb.connect(wet).connect(A.master);
    // two buses = the two sides of the MIX slider
    A.melBus = c.createGain(); A.melBus.connect(A.master);
    A.tabBus = c.createGain(); A.tabBus.connect(A.master);
    var melSend = c.createGain(); melSend.gain.value = 0.9; A.melBus.connect(melSend).connect(A.verb);
    var tabSend = c.createGain(); tabSend.gain.value = 0.25; A.tabBus.connect(tabSend).connect(A.verb);
    // the flute's tone colour: a strong fundamental and a few faint overtones
    // (amounts 1, 0.20, 0.07, 0.04, 0.015: much purer than a violin, which is why a flute sounds "round")
    A.wave = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.2, 0.07, 0.04, 0.015]));
    // one second of white noise, reused for the breath
    var nb = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
    for (var k = 0; k < nd.length; k++) nd[k] = Math.random() * 2 - 1;
    A.noise = nb;
    applyMix();
  }

  // MIX: 0 = melody only, 50 = both at full, 100 = tabla only.
  // Example: mix 25 -> melody 1.0, tabla 0.5 × 0.5 = 0.25 (ears hear loudness on a curve, so we square it).
  function applyMix() {
    if (!A.ctx) return;
    var m = state.mix / 100;
    var mel = Math.pow(Math.min(1, 2 * (1 - m)), 2) * 0.42;
    var tab = Math.pow(Math.min(1, 2 * m), 2) * 0.95;
    A.melBus.gain.setTargetAtTime(mel, A.ctx.currentTime, 0.03);
    A.tabBus.gain.setTargetAtTime(tab, A.ctx.currentTime, 0.03);
  }

  // Finds where the stroke really starts (an MP3 begins with a little silence).
  function findOnset(buf) {
    var d = buf.getChannelData(0), peak = 0, i;
    for (i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    for (i = 0; i < d.length; i++) if (Math.abs(d[i]) > peak * 0.08) return Math.max(0, i / buf.sampleRate - 0.002);
    return 0;
  }

  var loadPromise = null;
  function loadBols() {
    if (loadPromise) return loadPromise;
    A.loading = true;
    loadPromise = Promise.all(BOLS.map(function (name) {
      return fetch(BOL_BASE + name + '.mp3')
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(function (ab) { return new Promise(function (ok, no) { A.ctx.decodeAudioData(ab, ok, no); }); })
        .then(function (buf) { A.buffers[name] = buf; A.onset[name] = findOnset(buf); })
        .catch(function (err) { console.warn('Bol not loaded:', name, err); });
    })).then(function () { A.loading = false; });
    return loadPromise;
  }

  // One tabla stroke at an exact time. Sam is played a little stronger.
  function playBol(bol, when, accent) {
    var buf = A.buffers[bol];
    if (!buf) return;
    var src = A.ctx.createBufferSource(), g = A.ctx.createGain();
    src.buffer = buf; g.gain.value = accent;
    src.connect(g).connect(A.tabBus);
    src.start(when, A.onset[bol] || 0);
    A.strokes.push({ src: src, when: when });
  }

  // One phrase = one breath of the bansuri. Its pitch is written on the sound card's timeline:
  // hold each note, then slide (meend) into the next one in the last part of the note.
  // Example at 100 BPM (0.6 s per beat): G held 1.5 beats then gliding to P ->
  //   0.00 s  G (330 Hz)  …  0.45 s start sliding  …  0.90 s arrive at P (393 Hz)
  // fromBeat lets a phrase start part-way through (after you redraw or change the raga).
  function playPhrase(ph, cycleStart, fromBeat) {
    var c = A.ctx, evs = ph.events.filter(function (e) { return e.end > fromBeat; });
    if (!evs.length) return;
    var t0 = Math.max(beatToTime(cycleStart + Math.max(ph.start, fromBeat)), c.currentTime + 0.01);
    var tEnd = beatToTime(cycleStart + ph.end);
    if (tEnd - t0 < 0.03) return;

    var osc = c.createOscillator(); osc.setPeriodicWave(A.wave);
    var f = osc.frequency;
    f.setValueAtTime(hz(evs[0].semis), t0);
    for (var i = 0; i < evs.length; i++) {
      var e = evs[i], n = evs[i + 1];
      if (!n) break;
      var eEnd = beatToTime(cycleStart + e.end);
      if (e.glide) {
        var gl = Math.min((e.end - Math.max(e.start, fromBeat)) * 0.5, 0.75) * spb();   // slide over the last half, at most ¾ beat
        f.setValueAtTime(hz(e.semis), Math.max(t0, eEnd - gl));
        f.exponentialRampToValueAtTime(hz(n.semis), Math.max(t0 + 0.005, eEnd));
      } else {
        f.setValueAtTime(hz(n.semis), eEnd);
      }
    }
    // Two kinds of wobble, chosen note by note:
    //  - vibrato: 5.2 times a second, ±12 cents, fading in after 0.35 s (on most notes, as a player does)
    //  - andolan: a slow, wide sway, 1.5 times a second, ±25 cents (only on the raga's andolan notes)
    // Example in Bhairav: G gets vibrato; komal r right after it switches to the slow andolan sway.
    // (A cent is 1/100 of a semitone, so ±25 cents = a quarter of the way to the next semitone.)
    var lfo = c.createOscillator(), lfoAmt = c.createGain();
    var andLfo = c.createOscillator(), andAmt = c.createGain();
    lfo.frequency.value = 5.2; andLfo.frequency.value = 1.5;
    lfoAmt.gain.setValueAtTime(0, t0); andAmt.gain.setValueAtTime(0, t0);
    var swayNotes = getCurrentScale().andolan || [];
    evs.forEach(function (e, j) {
      var s = j === 0 ? t0 : beatToTime(cycleStart + e.start);
      var en = beatToTime(cycleStart + e.end);
      if (swayNotes.indexOf(e.semis % 12) !== -1) {
        lfoAmt.gain.setTargetAtTime(0, s, 0.05);
        andAmt.gain.setTargetAtTime(25, s + 0.1, 0.18);      // the sway grows in
        andAmt.gain.setTargetAtTime(0, en - 0.05, 0.05);
      } else {
        andAmt.gain.setTargetAtTime(0, s, 0.05);
        lfoAmt.gain.setTargetAtTime(0, s, 0.03);
        lfoAmt.gain.setTargetAtTime(12, s + 0.35, 0.2);
      }
    });
    lfo.connect(lfoAmt).connect(osc.detune);
    andLfo.connect(andAmt).connect(osc.detune);

    // soft tone filter + breath envelope
    var tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200; tone.Q.value = 0.5;
    var env = c.createGain(), rel = 0.09, dur = tEnd - t0;
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(1, t0 + 0.045);                         // the "tu" of the tongue
    env.gain.setTargetAtTime(0.82, t0 + 0.06, Math.max(0.2, dur * 0.6));          // the breath slowly eases
    env.gain.setTargetAtTime(0.0001, tEnd, rel / 3);                              // release

    // breath noise: a constant hiss plus a short "chiff" at the start
    var nz = c.createBufferSource(); nz.buffer = A.noise; nz.loop = true;
    var bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = hz(evs[0].semis) * 3; bp.Q.value = 1.2;
    var ng = c.createGain();
    ng.gain.setValueAtTime(0.0001, t0);
    ng.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
    ng.gain.exponentialRampToValueAtTime(0.05, t0 + 0.12);
    ng.gain.setTargetAtTime(0.0001, tEnd, rel / 3);

    osc.connect(tone).connect(env).connect(A.melBus);
    nz.connect(bp).connect(ng).connect(A.melBus);
    var stopAt = tEnd + rel * 3;
    [osc, lfo, andLfo, nz].forEach(function (s) { s.start(t0); s.stop(stopAt); });
    A.voices.push({ start: t0, end: stopAt, nodes: [osc, lfo, andLfo, nz], env: env, ng: ng });

    // tell the host page (onNote), one call per note, with its exact sound-card time
    if (typeof state.noteCallback === 'function') {
      evs.forEach(function (e, j) {
        var s = j === 0 ? t0 : beatToTime(cycleStart + e.start);
        var nxt = evs[j + 1];
        state.noteCallback(e.semis, Number((e.end - Math.max(e.start, fromBeat)).toFixed(3)),
                           e.glide && nxt ? nxt.semis : null, s);
      });
    }
  }

  // Quickly fades notes already sounding and cancels everything booked for later.
  // Used when the line, the raga or the tempo changes, so old music never plays over new.
  // withTabla = true only for Sound off; otherwise the theka keeps going untouched.
  function cancelFuture(withTabla) {
    if (!A.ctx) return;
    var now = A.ctx.currentTime;
    A.voices.forEach(function (v) {
      if (v.end <= now) return;
      try {
        [v.env.gain, v.ng.gain].forEach(function (g) { g.cancelScheduledValues(now); g.setTargetAtTime(0.0001, now, 0.03); });
        v.nodes.forEach(function (s) { s.stop(now + 0.15); });
      } catch (err) { /* already stopped */ }
    });
    A.voices = [];
    if (!withTabla) return;
    A.strokes.forEach(function (s) { if (s.when > now) try { s.src.stop(); } catch (err) { /* ended */ } });
    A.strokes = [];
  }

  // Re-reads the music from "now": the phrase under the playhead restarts from where we are.
  function resync() {
    if (!A.playing || !A.ctx) return;
    cancelFuture(false);
    A.melCursor = timeToBeat(A.ctx.currentTime + 0.03); A.resumeMid = true;
  }

  // Called every frame: books every tabla stroke and phrase that starts in the next 0.25 s.
  function schedule() {
    if (!A.playing || !A.ctx || A.loading || A.ctx.state !== 'running') return;
    var now = A.ctx.currentTime;
    var horizon = timeToBeat(now + LOOKAHEAD);
    if (beatToTime(A.nextBeat) < now - 0.1) {             // back from a hidden tab: skip, don't burst
      var b = timeToBeat(now + 0.05);
      A.anchorBeat = b; A.anchorTime = now + 0.05; A.nextBeat = Math.ceil(b); A.melCursor = b; A.resumeMid = false;
      horizon = timeToBeat(now + LOOKAHEAD);
    }
    // tabla: one bol per beat
    while (A.nextBeat < horizon) {
      var idx = wrapBeat(A.nextBeat);
      var when = beatToTime(A.nextBeat);
      playBol(THEKA[idx], when, idx === 0 ? 1.0 : (idx >= 9 && idx <= 12 ? 0.72 : 0.82));
      if (typeof state.beatCallback === 'function') state.beatCallback(idx + 1, when);
      A.nextBeat++;
    }
    // melody: phrases whose start falls between melCursor and horizon
    var phrases = state.melody.phrases;
    for (var cyc = Math.floor(A.melCursor / TOTAL_BEATS) * TOTAL_BEATS; cyc < horizon; cyc += TOTAL_BEATS) {
      for (var i = 0; i < phrases.length; i++) {
        var ph = phrases[i], s = cyc + ph.start;
        if (s >= A.melCursor && s < horizon) playPhrase(ph, cyc, ph.start);
        else if (A.resumeMid && s < A.melCursor && cyc + ph.end > A.melCursor + 0.05) {
          playPhrase(ph, cyc, A.melCursor - cyc);    // join a phrase part-way through
        }
      }
    }
    A.resumeMid = false;
    A.melCursor = Math.max(A.melCursor, horizon);
    if (A.voices.length > 40) A.voices = A.voices.filter(function (v) { return v.end > now; });
    if (A.strokes.length > 64) A.strokes = A.strokes.filter(function (s) { return s.when > now - 1; });
  }

  // Sound on: starts from sam (beat 1), the way a theka begins.
  function startSound() {
    ensureAudio();
    if (!A.ctx) return;
    A.ctx.resume();
    A.playing = true;
    loadBols().then(function () {
      if (!A.playing) return;
      cancelFuture(true);
      A.anchorTime = A.ctx.currentTime + 0.12; A.anchorBeat = 0;
      A.nextBeat = 0; A.melCursor = 0; A.resumeMid = false;
    });
  }
  function stopSound() {
    A.playing = false;
    cancelFuture(true);
  }

  // Tempo change: keep the current place in the cycle, only later beats come faster or slower.
  function setTempo(bpm) {
    bpm = clamp(Math.round(bpm), MIN_BPM, MAX_BPM);
    if (bpm === state.bpm) return;
    if (A.playing && A.ctx) { var now = A.ctx.currentTime; A.anchorBeat = timeToBeat(now); A.anchorTime = now; }
    state.bpm = bpm;
  }

  // Pause (the page's Pause button) freezes the sound card's clock, so music and picture stop together.
  function setPaused(p) {
    if (!A.ctx) return;
    if (p) A.ctx.suspend(); else if (A.playing) A.ctx.resume();
  }
  document.addEventListener('visibilitychange', function () {
    if (!A.ctx || !A.playing) return;
    if (document.hidden) A.ctx.suspend(); else A.ctx.resume();
  });

  function lineChanged() {
    buildMelody();
    resync();
  }

  // --------------------------------------------------------------------------
  // 8. LAYOUT (Gemini's engine, extended for the Sound button and the MIX slider)
  // Phone: vertical stack (draw area on top, 4 rows of controls below). Laptop: 2 rows of controls.
  // --------------------------------------------------------------------------
  function computeLayout(w, h) {
    state.width = w; state.height = h;
    var isPhone = w < 640 || h > w;
    var pad = isPhone ? 12 : Math.max(18, Math.floor(w * 0.025));
    var gap = isPhone ? 8 : 12;
    var headerH = isPhone ? 32 : 38;
    var taalBarH = isPhone ? 48 : 52;
    var btnH = isPhone ? 40 : 38, sliderH = isPhone ? 40 : 40;
    var controlsH = isPhone ? btnH * 2 + sliderH * 2 + gap * 3 : btnH + gap + sliderH;
    var labelColW = isPhone ? 26 : 34;
    var header = { x: pad, y: pad, w: w - pad * 2, h: headerH };
    var gridTop = header.y + header.h + 6;
    var gridBottom = h - pad - controlsH - gap - taalBarH;
    var grid = { x: pad + labelColW, y: gridTop, w: Math.max(160, w - pad * 2 - labelColW), h: Math.max(120, gridBottom - gridTop) };
    var taalBar = { x: grid.x, y: grid.y + grid.h + 4, w: grid.w, h: taalBarH };
    var cy = taalBar.y + taalBar.h + gap, fullW = w - pad * 2;
    var scaleButtons = [], presetButtons = [], sound, sliders = [], i, bw;

    if (isPhone) {
      var soundW = Math.round(fullW * 0.27);
      sound = { x: pad, y: cy, w: soundW, h: btnH };
      bw = (fullW - soundW - gap * 3) / 3;
      for (i = 0; i < 3; i++) scaleButtons.push({ index: i, label: SCALES[i].name, x: pad + soundW + gap + i * (bw + gap), y: cy, w: bw, h: btnH });
      var r2 = cy + btnH + gap, pg = 6;
      bw = (fullW - pg * 3) / 4;
      for (i = 0; i < 4; i++) presetButtons.push({ id: PRESETS[i].id, label: PRESETS[i].short, x: pad + i * (bw + pg), y: r2, w: bw, h: btnH });
      var r3 = r2 + btnH + gap;
      sliders.push({ id: 'tempo', x: pad, y: r3, w: fullW, h: sliderH });
      sliders.push({ id: 'mix', x: pad, y: r3 + sliderH + gap, w: fullW, h: sliderH });
    } else {
      sound = { x: pad, y: cy, w: 120, h: btnH };
      var sx = pad + 120 + gap * 2, scaleAreaW = (fullW - 120 - gap * 2) * 0.4;
      bw = (scaleAreaW - gap * 2) / 3;
      for (i = 0; i < 3; i++) scaleButtons.push({ index: i, label: SCALES[i].name, x: sx + i * (bw + gap), y: cy, w: bw, h: btnH });
      var px = sx + scaleAreaW + gap * 2, presetW = pad + fullW - px;
      bw = (presetW - gap * 3) / 4;
      for (i = 0; i < 4; i++) presetButtons.push({ id: PRESETS[i].id, label: PRESETS[i].name, short: PRESETS[i].short, x: px + i * (bw + gap), y: cy, w: bw, h: btnH });
      var sy = cy + btnH + gap, half = (fullW - gap) / 2;
      sliders.push({ id: 'tempo', x: pad, y: sy, w: half, h: sliderH });
      sliders.push({ id: 'mix', x: pad + half + gap, y: sy, w: half, h: sliderH });
    }
    // each slider's track sits between its two labels
    sliders.forEach(function (s) {
      var l = s.id === 'tempo' ? 62 : 74, r = s.id === 'tempo' ? 70 : 60;
      s.trackX = s.x + l; s.trackW = Math.max(60, s.w - l - r); s.trackY = s.y + s.h / 2;
    });
    state.layout = { isPhone: isPhone, header: header, grid: grid, taalBar: taalBar, sound: sound,
                     scaleButtons: scaleButtons, presetButtons: presetButtons, sliders: sliders };
  }

  // --------------------------------------------------------------------------
  // 9. PLAYHEAD
  // With sound on, the picture follows the sound card's clock (minus the speaker delay),
  // so the glow lands exactly when you hear the note. Before the first tap it runs silently.
  // --------------------------------------------------------------------------
  function updatePlayback(t) {
    if (state.lastTime === null) state.lastTime = t;
    var dt = clamp(t - state.lastTime, 0, 0.1);
    state.lastTime = t;
    if (A.playing && A.ctx && !A.loading) {
      var lat = A.ctx.outputLatency || A.ctx.baseLatency || 0;
      state.playheadBeat = wrapBeat(Math.max(0, timeToBeat(A.ctx.currentTime - lat)));
      if (timeToBeat(A.ctx.currentTime - lat) < 0) state.playheadBeat = 0;
    } else if (!A.playing) {
      state.playheadBeat = wrapBeat(state.playheadBeat + dt * state.bpm / 60);
    }
    state.lastBeatNumber = Math.floor(state.playheadBeat) + 1;
    var e = eventAt(state.playheadBeat);
    state.activeEvent = e;
    state.activeRowIndex = e ? e.row : null;
    state.activeGliding = !!(e && e.glide);
    schedule();
  }

  // --------------------------------------------------------------------------
  // 10. INPUT: drawing the one line, and the canvas controls
  // --------------------------------------------------------------------------
  function sliderValueFromX(s, x) { return clamp((x - s.trackX) / s.trackW, 0, 1); }
  function moveSlider(id, x) {
    var s = state.layout.sliders.filter(function (q) { return q.id === id; })[0];
    var r = sliderValueFromX(s, x);
    if (id === 'tempo') setTempo(MIN_BPM + r * (MAX_BPM - MIN_BPM));
    else { state.mix = Math.round(r * 100); if (Math.abs(state.mix - 50) <= 3) state.mix = 50; applyMix(); }   // clicks to centre
  }

  function addStrokePoint(x, y, isStart) {
    var g = state.layout.grid;
    var u = clamp((x - g.x) / g.w, 0, 1), v = clamp(1 - (y - g.y) / g.h, 0, 1);
    if (isStart) {   // a new stroke replaces the old line completely
      state.points = [{ u: u, v: v }];
      state.maxU = u;
      state.activePresetId = null;
      return;
    }
    // Going backwards (right to left) is ignored: only points further right are kept,
    // so each column of the grid has exactly one height.
    if (u > state.maxU + 0.001) { state.points.push({ u: u, v: v }); state.maxU = u; }
  }

  function handlePointer(x, y, rawType) {
    var type = normalizePointerType(rawType), lay = state.layout, i;
    if (!lay) return;
    if (type === 'down') {
      if (pointInRect(x, y, lay.sound)) { if (A.playing) stopSound(); else startSound(); return; }
      for (i = 0; i < lay.sliders.length; i++) {
        if (pointInRect(x, y, lay.sliders[i])) { state.dragMode = lay.sliders[i].id; moveSlider(state.dragMode, x); return; }
      }
      for (i = 0; i < lay.scaleButtons.length; i++) {
        if (pointInRect(x, y, lay.scaleButtons[i])) { state.scaleIndex = lay.scaleButtons[i].index; lineChanged(); return; }
      }
      for (i = 0; i < lay.presetButtons.length; i++) {
        if (pointInRect(x, y, lay.presetButtons[i])) { loadPreset(lay.presetButtons[i].id); return; }
      }
      if (pointInRect(x, y, lay.grid)) {
        state.dragMode = 'draw';
        if (A.playing) cancelFuture(false);     // silence the old line while you draw the new one
        state.melody = { events: [], phrases: [] };
        addStrokePoint(x, y, true);
      }
    } else if (type === 'move') {
      if (state.dragMode === 'tempo' || state.dragMode === 'mix') moveSlider(state.dragMode, x);
      else if (state.dragMode === 'draw') addStrokePoint(x, y, false);
    } else if (type === 'up') {
      var was = state.dragMode;
      state.dragMode = null;
      if (was === 'draw' || was === 'tempo') lineChanged();   // read the new line (or re-time it) and play from here
    }
  }

  // --------------------------------------------------------------------------
  // 11. DRAWING — neon glow without blur: each line is drawn 3 times on top of itself
  //   wide + faint, medium, thin + bright. Example for the white line (2.5 px):
  //   17 px violet at 12 %, then 8 px blue at 30 %, then the 2.5 px white core.
  //   (shadowBlur would look similar but is slow on phones; 3 plain strokes are cheap.)
  // --------------------------------------------------------------------------
  function glowPath(ctx, width, halo, mid, core, energy) {
    energy = energy === undefined ? 1 : energy;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.12 * energy; ctx.strokeStyle = halo; ctx.lineWidth = width * 7; ctx.stroke();
    ctx.globalAlpha = 0.3 * energy; ctx.strokeStyle = mid; ctx.lineWidth = width * 3.2; ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = core; ctx.lineWidth = width; ctx.stroke();
  }
  function glowDot(ctx, x, y, r, color, energy) {
    if (energy > 0.01) {
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.14 * energy; ctx.beginPath(); ctx.arc(x, y, r * (2.4 + 2.2 * energy), 0, 7); ctx.fill();
      ctx.globalAlpha = 0.32 * energy; ctx.beginPath(); ctx.arc(x, y, r * (1.5 + 1.1 * energy), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (energy > 0.35) {
      ctx.fillStyle = '#fff'; ctx.globalAlpha = (energy - 0.35) / 0.65;
      ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
  }
  function glowText(ctx, text, x, y, color, energy) {
    if (energy > 0.01) {
      ctx.globalAlpha = 0.35 * energy; ctx.fillStyle = color;
      ctx.fillText(text, x - 0.8, y); ctx.fillText(text, x + 0.8, y); ctx.fillText(text, x, y - 0.8); ctx.fillText(text, x, y + 0.8);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = color; ctx.fillText(text, x, y);
  }
  var FONT = 'Geist, system-ui, -apple-system, sans-serif';

  function drawRoundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function drawHeader(ctx) {
    var h = state.layout.header, scale = getCurrentScale(), phone = state.layout.isPhone;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = (phone ? '600 16px ' : '600 20px ') + FONT;
    glowText(ctx, 'Ek Lakeer', h.x, h.y + h.h / 2, COLORS.textMain, 0.6);
    var note = state.activeEvent ? state.activeEvent.label + (state.activeGliding ? ' ~' : '') : '—';
    ctx.textAlign = 'right';
    ctx.font = (phone ? '700 15px ' : '700 18px ') + FONT;
    var nw = Math.max(ctx.measureText('S\u0307 ~').width, 34);
    glowText(ctx, note, h.x + h.w, h.y + h.h / 2, state.activeEvent ? COLORS.pink : COLORS.textDim, state.activeEvent ? 1 : 0);
    ctx.font = (phone ? '500 11px ' : '500 13px ') + FONT;
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(scale.name + ' · ' + scale.time + ' · Teentaal' + (phone ? '' : ' · ' + state.bpm + ' BPM') + '  ', h.x + h.w - nw - 6, h.y + h.h / 2);
  }

  function rowY(i, n) { var g = state.layout.grid; return g.y + (1 - i / (n - 1)) * g.h; }

  function drawGrid(ctx) {
    var g = state.layout.grid, scale = getCurrentScale(), n = scale.semitones.length, i;
    ctx.fillStyle = COLORS.panelBg; ctx.fillRect(g.x, g.y, g.w, g.h);
    var band = g.h / (n - 1);
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (i = 0; i < n; i++) {
      var y = rowY(i, n), isSa = scale.semitones[i] % 12 === 0, active = state.activeRowIndex === i;
      if (active) {   // the row being played lights up
        ctx.fillStyle = 'rgba(255, 79, 216, 0.10)'; ctx.fillRect(g.x, y - band / 2, g.w, band);
        ctx.fillStyle = 'rgba(255, 79, 216, 0.22)'; ctx.fillRect(g.x, y - band * 0.18, g.w, band * 0.36);
      }
      ctx.beginPath(); ctx.moveTo(g.x, y); ctx.lineTo(g.x + g.w, y);
      ctx.strokeStyle = active ? 'rgba(255,79,216,0.6)' : isSa ? COLORS.gridAccent : COLORS.gridFaint;
      ctx.lineWidth = isSa || active ? 1.2 : 1; ctx.stroke();
      ctx.font = (active ? '700 ' : '500 ') + (state.layout.isPhone ? '11px ' : '12px ') + FONT;
      glowText(ctx, scale.labels[i], g.x - 7, y, active ? COLORS.pink : isSa ? COLORS.textMain : COLORS.textDim, active ? 1 : 0);
    }
    for (i = 0; i <= TOTAL_BEATS; i++) {
      var x = g.x + (i / TOTAL_BEATS) * g.w, vib = i % 4 === 0;
      ctx.beginPath(); ctx.moveTo(x, g.y); ctx.lineTo(x, g.y + g.h);
      ctx.strokeStyle = vib ? COLORS.gridAccent : COLORS.gridFaint; ctx.lineWidth = vib ? 1.2 : 1; ctx.stroke();
    }
    ctx.strokeStyle = COLORS.panelBorder; ctx.lineWidth = 1; ctx.strokeRect(g.x, g.y, g.w, g.h);
    if (!state.points.length) {
      ctx.textAlign = 'center'; ctx.font = '500 14px ' + FONT; ctx.fillStyle = COLORS.textDim;
      ctx.fillText('Draw one line, left to right', g.x + g.w / 2, g.y + g.h / 2);
    }
  }

  // Under the grid: tali/khali sign, beat number, and the bol of the theka. The current beat glows.
  function drawTaalBar(ctx) {
    var bar = state.layout.taalBar, colW = bar.w / TOTAL_BEATS, cur = state.lastBeatNumber, phone = state.layout.isPhone;
    var frac = state.playheadBeat % 1, hit = Math.exp(-frac * 4);   // glow fades through each beat
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var beat = 1; beat <= TOTAL_BEATS; beat++) {
      var cx = bar.x + (beat - 0.5) * colW, mk = TEENTAAL_MARKERS[beat], on = beat === cur;
      if (mk) {
        ctx.font = '700 ' + (phone ? 12 : 13) + 'px ' + FONT;
        glowText(ctx, mk.symbol, cx, bar.y + 9, on ? '#fff' : mk.color, on ? hit : 0.4);
      }
      ctx.font = (on ? '700 ' : '500 ') + (phone ? 9 : 10) + 'px ' + FONT;
      ctx.fillStyle = on ? '#fff' : COLORS.textDim;
      ctx.fillText(String(beat), cx, bar.y + 23);
      ctx.font = (on ? '700 ' : '500 ') + (phone ? 8 : 11) + 'px ' + FONT;
      var bol = THEKA[beat - 1], khali = beat >= 10 && beat <= 13;
      glowText(ctx, phone && bol === 'Dhin' ? 'Dhi' : bol, cx, bar.y + 39,
               on ? COLORS.teal : khali ? 'rgba(106,92,255,0.85)' : 'rgba(46,230,200,0.55)', on ? hit : 0);
    }
    // vibhag dividers |
    ctx.strokeStyle = COLORS.gridAccent; ctx.lineWidth = 1;
    for (var v = 4; v < 16; v += 4) {
      var x = bar.x + v * colW; ctx.beginPath(); ctx.moveTo(x, bar.y + 16); ctx.lineTo(x, bar.y + bar.h - 2); ctx.stroke();
    }
  }

  function lineXY(u, v) { var g = state.layout.grid; return [g.x + u * g.w, g.y + (1 - v) * g.h]; }

  function traceLine(ctx, fromBeat, toBeat) {
    // path through the drawn points between two beats (whole line if no range)
    var pts = state.points, started = false, i, p;
    ctx.beginPath();
    var fu = fromBeat === undefined ? -1 : fromBeat / TOTAL_BEATS, tu = toBeat === undefined ? 2 : toBeat / TOTAL_BEATS;
    if (fromBeat !== undefined) { var v0 = sampleLineAtBeat(fromBeat); if (v0 !== null) { p = lineXY(fu, v0); ctx.moveTo(p[0], p[1]); started = true; } }
    for (i = 0; i < pts.length; i++) {
      if (pts[i].u <= fu || pts[i].u >= tu) continue;
      p = lineXY(pts[i].u, pts[i].v);
      if (!started) { ctx.moveTo(p[0], p[1]); started = true; } else ctx.lineTo(p[0], p[1]);
    }
    if (toBeat !== undefined) { var v1 = sampleLineAtBeat(toBeat); if (v1 !== null) { p = lineXY(tu, v1); ctx.lineTo(p[0], p[1]); } }
    return started;
  }

  function drawUserLine(ctx) {
    var pts = state.points;
    if (!pts.length) return;
    if (pts.length === 1) { var p = lineXY(pts[0].u, pts[0].v); glowDot(ctx, p[0], p[1], 3.5, '#fff', 0.5); return; }
    traceLine(ctx);
    glowPath(ctx, 2.5, COLORS.violet, COLORS.blue, '#ffffff', 1);
    // the stretch of line that is sounding now glows pink
    var e = state.activeEvent;
    if (e && traceLine(ctx, e.start, e.end)) glowPath(ctx, 3, COLORS.pink, COLORS.pink, '#ffd6f6', 1);
    // a dot where each note begins; it flashes as the note is played
    state.melody.events.forEach(function (ev) {
      var since = wrapBeat(state.playheadBeat - ev.start);
      var energy = since < 1.2 ? Math.exp(-since * 2.5) : 0;
      var lv = sampleLineAtBeat(Math.min(ev.start + 0.01, TOTAL_BEATS));
      if (lv === null) return;
      var p = lineXY(ev.start / TOTAL_BEATS, lv);
      glowDot(ctx, p[0], p[1], state.layout.isPhone ? 2.6 : 3.2, energy > 0.05 ? COLORS.pink : 'rgba(255,79,216,0.55)', energy);
    });
  }

  function drawPlayhead(ctx) {
    var g = state.layout.grid, x = g.x + (state.playheadBeat / TOTAL_BEATS) * g.w;
    ctx.beginPath(); ctx.moveTo(x, g.y); ctx.lineTo(x, g.y + g.h);
    glowPath(ctx, 1.6, COLORS.blue, COLORS.blue, '#cfe9ff', 0.9);
    var v = sampleLineAtBeat(state.playheadBeat);
    if (v === null || state.activeRowIndex === null) return;
    var rawY = g.y + (1 - v) * g.h, snapY = rowY(state.activeRowIndex, getCurrentScale().semitones.length);
    ctx.beginPath(); ctx.moveTo(x, rawY); ctx.lineTo(x, snapY);
    ctx.globalAlpha = 0.8; ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]); ctx.stroke();
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    glowDot(ctx, x, snapY, 5, COLORS.pink, 0.8);
  }

  function drawButton(ctx, r, label, active, color) {
    drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 9);
    if (active) {
      ctx.globalAlpha = 0.18; ctx.strokeStyle = color; ctx.lineWidth = 8; ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = color; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1;
    } else { ctx.fillStyle = COLORS.panelBg; ctx.fill(); }
    ctx.strokeStyle = active ? color : COLORS.panelBorder; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = active ? '#fff' : COLORS.textDim;
    ctx.font = (state.layout.isPhone ? '600 11px ' : '600 12px ') + FONT;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (r.short && ctx.measureText(label).width > r.w - 12) label = r.short;   // too narrow? use the short name
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
  }

  function drawSlider(ctx, s) {
    drawRoundedRect(ctx, s.x, s.y, s.w, s.h, 9);
    ctx.fillStyle = COLORS.panelBg; ctx.fill(); ctx.strokeStyle = COLORS.panelBorder; ctx.lineWidth = 1; ctx.stroke();
    var tempo = s.id === 'tempo', ratio = tempo ? (state.bpm - MIN_BPM) / (MAX_BPM - MIN_BPM) : state.mix / 100;
    ctx.font = '600 11px ' + FONT; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillStyle = tempo ? COLORS.textDim : (state.mix <= 50 ? '#fff' : COLORS.textDim);
    ctx.fillText(tempo ? 'TEMPO' : 'MELODY', s.x + 10, s.trackY);
    ctx.textAlign = 'right'; ctx.fillStyle = tempo ? '#fff' : (state.mix >= 50 ? '#fff' : COLORS.textDim);
    ctx.fillText(tempo ? state.bpm + ' BPM' : 'TABLA', s.x + s.w - 10, s.trackY);
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.trackX, s.trackY); ctx.lineTo(s.trackX + s.trackW, s.trackY);
    ctx.strokeStyle = COLORS.gridAccent; ctx.lineWidth = 4; ctx.stroke();
    var tx = s.trackX + ratio * s.trackW;
    if (tempo) {
      ctx.beginPath(); ctx.moveTo(s.trackX, s.trackY); ctx.lineTo(tx, s.trackY);
      ctx.strokeStyle = COLORS.violet; ctx.lineWidth = 4; ctx.stroke();
    } else {   // mix: a centre tick; both sides full there
      var mx = s.trackX + s.trackW / 2;
      ctx.beginPath(); ctx.moveTo(mx, s.trackY - 7); ctx.lineTo(mx, s.trackY + 7); ctx.strokeStyle = COLORS.gridAccent; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(mx, s.trackY); ctx.lineTo(tx, s.trackY);
      ctx.strokeStyle = state.mix < 50 ? COLORS.pink : COLORS.teal; ctx.lineWidth = 4; ctx.stroke();
    }
    glowDot(ctx, tx, s.trackY, 7, tempo ? COLORS.pink : (state.mix < 50 ? COLORS.pink : state.mix > 50 ? COLORS.teal : '#fff'), 0.3);
  }

  function drawControls(ctx) {
    var lay = state.layout;
    var label = !A.playing ? '\u25B6 Sound on' : A.loading ? 'Loading\u2026' : '\u25A0 Sound off';
    drawButton(ctx, lay.sound, label, A.playing, COLORS.pink);
    if (!A.playing) {   // a soft pulse invites the first tap
      var pulse = 0.5 + 0.5 * Math.sin(state.lastTime * 3);
      drawRoundedRect(ctx, lay.sound.x, lay.sound.y, lay.sound.w, lay.sound.h, 9);
      ctx.globalAlpha = 0.15 + 0.35 * pulse; ctx.strokeStyle = COLORS.pink; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = 1;
    }
    lay.scaleButtons.forEach(function (b) { drawButton(ctx, b, b.label, b.index === state.scaleIndex, COLORS.violet); });
    lay.presetButtons.forEach(function (b) { drawButton(ctx, b, b.label, b.id === state.activePresetId, COLORS.blue); });
    lay.sliders.forEach(function (s) { drawSlider(ctx, s); });
  }

  // --------------------------------------------------------------------------
  // 12. PUBLIC INTERFACE (window.ART) — used by the shared Genuary runner
  // --------------------------------------------------------------------------
  window.ART = {
    setup: function (ctx, w, h) {
      computeLayout(w, h);
      if (!state.points.length && state.activePresetId) loadPreset(state.activePresetId);
      state.lastTime = null;
    },
    draw: function (ctx, t, w, h) {
      if (w !== state.width || h !== state.height || !state.layout) computeLayout(w, h);
      updatePlayback(t);
      ctx.fillStyle = COLORS.bg; ctx.fillRect(0, 0, w, h);
      drawHeader(ctx);
      drawGrid(ctx);
      drawTaalBar(ctx);
      drawUserLine(ctx);
      drawPlayhead(ctx);
      drawControls(ctx);
    },
    pointer: function (x, y, type) { handlePointer(x, y, type); },
    onNote: function (cb) { state.noteCallback = cb; },
    onBeat: function (cb) { state.beatCallback = cb; },
    setPaused: setPaused,
    // for tests and screenshots: ?preset=skyline&scale=yaman&beat=6.4
    _debug: { state: state, loadPreset: loadPreset, A: A }
  };

  // Optional start settings from the address bar (handy for sharing and for screenshots).
  // Example: /genuary-2027/day-10/?scale=yaman&preset=mountain&bpm=80
  (function () {
    var q = new URLSearchParams(location.search);
    var sc = SCALES.map(function (s) { return s.id; }).indexOf(q.get('scale'));
    if (sc >= 0) state.scaleIndex = sc;
    if (PRESETS.some(function (p) { return p.id === q.get('preset'); })) state.activePresetId = q.get('preset');
    if (q.get('bpm')) state.bpm = clamp(parseInt(q.get('bpm'), 10) || 100, MIN_BPM, MAX_BPM);
    if (q.get('beat')) state.playheadBeat = wrapBeat(parseFloat(q.get('beat')) || 0);
  })();
})();
