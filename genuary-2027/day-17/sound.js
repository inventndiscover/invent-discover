/* Beat Map sound engine (Claude). Every drum is made in code with Web Audio; no samples.
   Only the tabla uses Mohit's own recorded bols (files in ./bols/), with a code-made
   stand-in if a file can't load.

   How it plugs in: art.js calls onStep(step, hits, time) a little BEFORE each step is due.
   We "book" every sound at that exact time on the sound card's clock.
   Example: hits = [{part:'kick', vel:1}] at time 12.500 → the kick starts at 12.500 s sharp,
   even if the screen is busy at that moment. */
window.BeatSound = (function () {
  let ctx, master, comp, lofiFilter, noiseBuf, crackle, crackleGain, tablaBus;
  const mute = {};                       // for testing balance: BeatSound.mute.bol = true silences the tabla
  const bols = {};                       // "Dha" → AudioBuffer
  let beat = null;                       // the beat now playing (for tempo, lofi, etc.)

  // ---------- 1. Set-up (only after the visitor presses Start: browsers require a tap) ----------
  function init() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Chain: all drums → lofi filter (open unless Lofi plays) → compressor (glues the kit) → master volume → speakers
    lofiFilter = ctx.createBiquadFilter(); lofiFilter.type = "lowpass"; lofiFilter.frequency.value = 18000;
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.15;
    master = ctx.createGain(); master.gain.value = 0.62;
    // A last "limiter" (a very fast, hard compressor) stops peaks from clipping on phone speakers.
    const limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -3; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.001; limiter.release.value = 0.08;
    lofiFilter.connect(comp); comp.connect(master); master.connect(limiter); limiter.connect(ctx.destination);
    // Tabla has its OWN path into the master, skipping the drum compressor. Why: a compressor turns
    // everything down when something loud comes in. If the bols shared it, every Dha would push the
    // kick and snare down ("the beats subside"). Separate paths = neither can duck the other.
    tablaBus = ctx.createGain(); tablaBus.gain.value = 1; tablaBus.connect(master);
    // One second of white noise, reused by snares, claps, hats and cymbals.
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    makeCrackle();
    loadBols();
    return ctx;
  }

  // Vinyl crackle for Lofi: sparse random clicks in a 2-second loop.
  function makeCrackle() {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() < 0.0009 ? (Math.random() * 2 - 1) * 0.8 : 0) + (Math.random() * 2 - 1) * 0.004;
    crackle = ctx.createBufferSource(); crackle.buffer = b; crackle.loop = true;
    crackleGain = ctx.createGain(); crackleGain.gain.value = 0;
    crackle.connect(crackleGain); crackleGain.connect(comp); crackle.start();
  }

  // Mohit's bols. If a file is missing, that bol falls back to the code-made version below.
  function loadBols() {
    // Files are named like the bol, capital first letter, e.g. bols/Dha.mp3 (same files as Day 3 and Day 10).
    ["Dha", "Dhin", "Tin", "Ta", "Na", "Ge", "Ka", "Te"].forEach(name => {
      fetch("/genuary-2027/day-17/bols/" + name + ".mp3")   // full path: works with or without the trailing slash.then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(a => ctx.decodeAudioData(a)).then(buf => { bols[name] = buf; }).catch(() => {});
    });
  }

  // ---------- 2. Small building blocks ----------
  // env(): a volume shape. Example: env(t, 0.9, 0.002, 0.3) = jump to 0.9 in 2 ms, fade to silence over 0.3 s.
  function env(t, peak, attack, decay) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
    return g;
  }
  function noise(t, dur) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.start(t, Math.random() * 0.5); s.stop(t + dur); return s; }
  function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }
  // Note name → frequency. "A4" = 440 Hz; every 12 semitones doubles. Example: "C1" ≈ 32.7 Hz.
  const NOTE = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
  function hz(n) { const m = n.match(/^([A-G]#?)(-?\d)$/); return 440 * Math.pow(2, (NOTE[m[1]] + (+m[2] + 1) * 12 - 69) / 12); }
  const stepSec = () => 60 / (beat ? beat.bpm : 120) / 4;   // one 16th note in seconds

  // ---------- 3. The kit ----------
  function kick(t, v) {                       // a sine wave whose pitch drops fast: 150 Hz → 45 Hz = the "boom"
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.11);
    const g = env(t, v, 0.002, 0.32); o.connect(g).connect(lofiFilter); o.start(t); o.stop(t + 0.4);
    const c = noise(t, 0.01), cg = env(t, v * 0.25, 0.001, 0.01); c.connect(filt("highpass", 3000)).connect(cg).connect(lofiFilter);
  }
  function snare(t, v) {                      // body tone (~190 Hz) + bright noise = the "crack"
    const o = ctx.createOscillator(); o.type = "triangle"; o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(170, t + 0.08);
    o.connect(env(t, v * 0.5, 0.001, 0.1)).connect(lofiFilter); o.start(t); o.stop(t + 0.15);
    noise(t, 0.25).connect(filt("bandpass", 1900, 0.8)).connect(env(t, v * 0.9, 0.001, 0.18)).connect(lofiFilter);
  }
  function clap(t, v, sharp) {                // 3 quick noise bursts + a tail: hands that don't land together
    [0, 0.011, 0.022].forEach((d, i) => noise(t + d, 0.03).connect(filt("bandpass", sharp ? 1600 : 1200, 1.2)).connect(env(t + d, v * (i === 2 ? 0.9 : 0.6), 0.001, 0.02)).connect(lofiFilter));
    noise(t + 0.03, 0.2).connect(filt("bandpass", sharp ? 1600 : 1200, 1)).connect(env(t + 0.03, v * 0.5, 0.002, sharp ? 0.09 : 0.15)).connect(lofiFilter);
  }
  function hat(t, v, open) {                  // very high noise; closed = 40 ms, open = 300 ms
    noise(t, open ? 0.4 : 0.06).connect(filt("highpass", 7500)).connect(env(t, v * 0.45, 0.001, open ? 0.3 : 0.035)).connect(lofiFilter);
  }
  function crash(t, v) { noise(t, 1.6).connect(filt("highpass", 4500)).connect(env(t, v * 0.35, 0.003, 1.4)).connect(lofiFilter); }
  function perc(t, v, kind) {
    if (kind === "squeak") {                  // our own springy squeak, made in code: a quick rising-falling whistle
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2700, t + 0.06); o.frequency.linearRampToValueAtTime(1900, t + 0.14);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 38; lg.gain.value = 120; lfo.connect(lg).connect(o.frequency);
      o.connect(filt("bandpass", 2200, 2)).connect(env(t, v * 0.35, 0.005, 0.14)).connect(lofiFilter); o.start(t); o.stop(t + 0.2); lfo.start(t); lfo.stop(t + 0.2);
    } else {                                  // "dry": a short wooden click
      noise(t, 0.03).connect(filt("bandpass", 2600, 4)).connect(env(t, v * 0.8, 0.001, 0.025)).connect(lofiFilter);
    }
  }
  // 808: a long low sine that can GLIDE to another note. Example: C1 (32.7 Hz) sliding to G1 (49 Hz)
  // over the second half of the note = the drill "slide". Distorted = pushed through a soft clipper.
  function bass(t, h) {
    const len = Math.max(0.15, h.length * stepSec());
    const o = ctx.createOscillator(); o.type = "sine";
    const f0 = hz(h.note); o.frequency.setValueAtTime(f0, t);
    if (h.slideTo) { o.frequency.setValueAtTime(f0, t + len * 0.45); o.frequency.exponentialRampToValueAtTime(hz(h.slideTo), t + len * 0.8); }
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(h.vel * 0.55, t + 0.006);
    g.gain.setValueAtTime(h.vel * 0.48, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len + (h.soft ? 0.12 : 0.05));
    let out = o;
    if (h.distorted) { const ws = ctx.createWaveShaper(); ws.curve = clipCurve(); const pre = ctx.createGain(); pre.gain.value = 3; out.connect(pre).connect(ws); out = ws; }
    out.connect(g).connect(lofiFilter);
    // Overtone one octave up (soft triangle) so the 808 is heard on phone and laptop speakers,
    // which can't play the deep fundamental. Example: C1 = 32.7 Hz (inaudible on a laptop) → C2 = 65 Hz + its bright edges.
    const o2 = ctx.createOscillator(); o2.type = "triangle"; o2.frequency.setValueAtTime(f0 * 2, t);
    if (h.slideTo) { o2.frequency.setValueAtTime(f0 * 2, t + len * 0.45); o2.frequency.exponentialRampToValueAtTime(hz(h.slideTo) * 2, t + len * 0.8); }
    const g2 = ctx.createGain(); g2.gain.value = 0.22; o2.connect(g2).connect(g);
    o.start(t); o.stop(t + len + 0.2); o2.start(t); o2.stop(t + len + 0.2);
  }
  let curve;
  function clipCurve() { if (curve) return curve; curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 2.2) * 0.75; } return curve; }

  // Tabla: Mohit's recording if loaded, else a code-made stand-in.
  // Dayan (right drum) rings near 525 Hz (his tuning); bayan (left drum) gives the deep Ge.
  // Set by measuring 6 fusions (2 Jan 2027): with 0.5 the tabla was within ±1 dB of the drums on a
  // phone speaker but 2–3.5 dB quieter on headphones (the drums' deep 808 only shows on headphones).
  // 0.55 splits the difference. Lofi's drums are filtered dull, so its tabla is trimmed a little.
  let TABLA_LEVEL = 0.42;   // ek gun = far fewer bols, so each can be a little louder;    // lowered after Mohit's test (2 Jan 2027): tabla still covered the beat on laptop speakers
  function bol(t, h) {
    // Keherwa and Dadra write "Dhi" and "Ti": these are Mohit's Dhin and Te recordings.
    const name = ({ Dhi: "Dhin", Ti: "Te" })[h.bol] || h.bol, buf = bols[name], v = h.vel;
    if (mute.bol) return;
    if (buf) {
      const s = ctx.createBufferSource(); s.buffer = buf; const g = ctx.createGain();
      const lofiTrim = beat && (beat.sourceB === "lofi" || beat.sourceA === "lofi") ? 0.7 : 1;
      const lvl = v * TABLA_LEVEL * lofiTrim; g.gain.setValueAtTime(lvl, t);
      // In a fusion a new bol comes every 8th note, so let each one ring only until the next
      // (plus a short fade). Example at 142 BPM: 8th note = 0.21 s, so Dhin rings 0.21 s + 0.12 s fade
      // instead of its full 1.5 s. Tabla on its own keeps the full natural ring.
      if (beat && beat.fusionType === "tabla") {   // fusion: ring until the next bol
        const hold = Math.min(1.3, (h.holdSteps || 2) * stepSec()); g.gain.setValueAtTime(lvl, t + hold);   // ring until the next matra g.gain.linearRampToValueAtTime(0.0001, t + hold + 0.12);
        s.start(t); s.stop(t + hold + 0.15);
      } else s.start(t);
      s.connect(g).connect(tablaBus); return;
    }
    const ring = (f, d, a) => { const o = ctx.createOscillator(); o.frequency.value = f; o.connect(env(t, v * a, 0.002, d)).connect(comp); o.start(t); o.stop(t + d + 0.05);
      const o2 = ctx.createOscillator(); o2.frequency.value = f * 2.01; o2.connect(env(t, v * a * 0.3, 0.002, d * 0.5)).connect(comp); o2.start(t); o2.stop(t + d); };
    const ge = (d) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(82, t + 0.25); o.connect(env(t, v * 0.8, 0.004, d)).connect(comp); o.start(t); o.stop(t + d + 0.05); };
    if (name === "Ge") ge(0.4);
    else if (name === "Ka") noise(t, 0.05).connect(filt("bandpass", 700, 2)).connect(env(t, v * 0.6, 0.001, 0.04)).connect(comp);
    else if (name === "Dha") { ge(0.35); ring(525, 0.5, 0.35); }
    else if (name === "Dhin") { ge(0.45); ring(525, 0.7, 0.3); }
    else if (name === "Tin") ring(525, 0.6, 0.3);
    else if (name === "Na" || name === "Ta" || name === "Te") ring(525, 0.25, 0.4);
  }

  // ---------- 4. Called by art.js for every step ----------
  function playStep(step, hits, time) {
    if (!ctx || ctx.state !== "running") return;
    const t = Math.max(time, ctx.currentTime + 0.005);
    // DUCKING: when a kick, snare or clap lands, the tabla dips to 45% for a moment and comes
    // back over 0.18 s. Example: Tabla × Drill, step 9 (snare): the bol on step 9 is softer,
    // so the snare's crack comes through clearly. The ear still hears both.
    if (!mute.drums && beat && beat.fusionType === "tabla" && hits.some(h => h.part === "kick" || h.part === "snare" || h.part === "clap")) {
      const g = tablaBus.gain; g.cancelScheduledValues(t); g.setValueAtTime(0.45, t); g.linearRampToValueAtTime(1, t + 0.18);
    }
    hits.forEach(h => {
      if (mute.drums && h.part !== "bol") return;
      if (h.part === "kick") kick(t, h.vel);
      else if (h.part === "snare") snare(t, h.vel);
      else if (h.part === "clap") clap(t, h.vel, h.sharp);
      else if (h.part === "hat") {
        if (h.roll) for (let i = 0; i < h.roll.count; i++) hat(t + i * h.roll.intervalSec, h.vel * (0.75 + 0.25 * (i / h.roll.count)));
        else hat(t, h.vel);
      }
      else if (h.part === "openHat") hat(t, h.vel, true);
      else if (h.part === "crash") crash(t, h.vel);
      else if (h.part === "perc") perc(t, h.vel, h.kind);
      else if (h.part === "bass808") bass(t, h);
      else if (h.part === "bol") bol(t, h);
    });
  }

  // A new beat: short volume dip (crossfade), and Lofi turns on its dull filter + crackle.
  function setBeat(b) {
    beat = b; if (!ctx) return;
    const now = ctx.currentTime, isLofi = b && (b.id === "lofi" || b.sourceA === "lofi" || b.sourceB === "lofi");
    master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(b ? 0.35 : 0, now + 0.08); if (b) master.gain.linearRampToValueAtTime(isLofi ? 0.72 : 0.62, now + 0.35);
    // Lofi = warm, rounded top end (6 kHz) but NO crackle: Mohit heard the crackle as a disturbance (2 Jan 2027).
    lofiFilter.frequency.setTargetAtTime(isLofi ? 6000 : 18000, now, 0.1);
    crackleGain.gain.setTargetAtTime(0, now, 0.2);
  }

  return { init, playStep, setBeat, now: () => (ctx ? ctx.currentTime : 0), get ctx() { return ctx; }, get out() { return master; }, mute, setTablaLevel(x) { TABLA_LEVEL = x; } };
})();
