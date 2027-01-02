/*
 * Beat Map — Genuary 2027, Day 17: "Two different systems meet."
 * Clean structure, beat data, radial layout, breathing motion, drag-to-fuse
 * logic, and a replaceable lookahead clock. No sound, no samples, no external
 * assets, no glow/blur/shadows.
 */

(function () {
  "use strict";

  // ---------------------------------------------------------------------------
  // 1. COLOUR PALETTE (plain flat fills; shader/glow finish is added later)
  // ---------------------------------------------------------------------------
  var COLORS = {
    bg: "#05060A",
    grid: "rgba(255, 255, 255, 0.04)",
    linkSolid: "rgba(255, 255, 255, 0.16)",
    linkDashed: "rgba(255, 255, 255, 0.28)",
    violet: "#6a5cff",
    blue: "#3fa9ff",
    pink: "#ff4fd8",
    saffron: "#ff9a3c",
    text: "#eef0f8",
    textMuted: "#9ea3be",
    textDim: "#686e8a",
    panelBg: "rgba(255, 255, 255, 0.03)",
    panelBorder: "rgba(255, 255, 255, 0.10)"
  };

  // ---------------------------------------------------------------------------
  // 2. HELPERS FOR STEP ARRAYS & TABLA TEENTAAL
  // ---------------------------------------------------------------------------
  var EIGHTHS = [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31];
  var SIXTEENTHS = [
    1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
    17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32
  ];

  // Builds an empty parts object so every style shares the exact same shape.
  function emptyParts(overrides) {
    var base = {
      kick: [],
      snare: [],
      clap: [],
      hat: [],
      openHat: [],
      crash: [],
      perc: [],
      bass808: [],
      hatRolls: []
    };
    if (overrides) {
      var keys = Object.keys(overrides);
      for (var i = 0; i < keys.length; i++) {
        base[keys[i]] = overrides[keys[i]];
      }
    }
    return base;
  }

  // Deep-copies a parts object so fusions never mutate the original data table.
  function cloneParts(parts) {
    return {
      kick: parts.kick.slice(),
      snare: parts.snare.slice(),
      clap: parts.clap.slice(),
      hat: parts.hat.slice(),
      openHat: parts.openHat.slice(),
      crash: parts.crash.slice(),
      perc: parts.perc.slice(),
      bass808: parts.bass808.map(function (n) {
        var copy = {
          step: n.step,
          note: n.note,
          slideTo: n.slideTo,
          length: n.length
        };
        if (n.distorted) copy.distorted = true;
        if (n.soft) copy.soft = true;
        if (n.round) copy.round = true;
        return copy;
      }),
      hatRolls: (parts.hatRolls || []).map(function (r) {
        return {
          start: r.start,
          count: r.count,
          division: r.division
        };
      })
    };
  }

  // Copies a bols array (used by Tabla and Tabla fusions).
  function cloneBols(bols) {
    return (bols || []).map(function (b) {
      return {
        matra: b.matra,
        step: b.step,
        bol: b.bol,
        tala: b.tala
      };
    });
  }

  // 16 matras of Teentaal. Each matra = one 8th note, so matra N sits at step 2N - 1.
  // Tala markers: sam = "X" (1), tali = "2" (5) and "3" (13), khali = "0" (9).
  var TEENTAAL_NAMES = [
    "Dha", "Dhin", "Dhin", "Dha",
    "Dha", "Dhin", "Dhin", "Dha",
    "Dha", "Tin", "Tin", "Ta",
    "Ta", "Dhin", "Dhin", "Dha"
  ];
  var TEENTAAL_TALA = {
    1: "X",
    5: "2",
    9: "0",
    13: "3"
  };
  // [Claude] More taals (Mohit, 3 Jan 2027). All play EK GUN. Common thekas (bols vary a little by gharana).
  //   Keherwa 8: Dha Ge Na Ti | Na Ka Dhi Na   → 4/4 like hip-hop: one cycle = 2 bars in normal styles.
  //   Dadra   6: Dha Dhi Na | Dha Ti Na        → counts in 3s against hip-hop's 4s: the sams meet a
  //   bar line again only every 3 bars (12 beats = 2 Dadra cycles = 3 bars). That drift is the polyrhythm.
  var TAALS = {
    teentaal: { label: "Teentaal", bols: TEENTAAL_NAMES, tala: { 1: "X", 5: "2", 9: "0", 13: "3" }, fill: ["Ka", "Ge", "Na", "Dha"] },
    keherwa:  { label: "Keherwa", bols: ["Dha", "Ge", "Na", "Ti", "Na", "Ka", "Dhi", "Na"], tala: { 1: "X", 5: "0" }, fill: null },
    dadra:    { label: "Dadra", bols: ["Dha", "Dhi", "Na", "Dha", "Ti", "Na"], tala: { 1: "X", 4: "0" }, fill: null }
  };
  var currentTaal = "teentaal";
  var tablaBase = 0;          // the step where the current taal's count started (a new taal enters on a bar line)

  var TEENTAAL_BOLS = TEENTAAL_NAMES.map(function (name, idx) {
    var matra = idx + 1;
    return {
      matra: matra,
      step: (2 * matra) - 1,
      bol: name,
      tala: TEENTAAL_TALA[matra] || null
    };
  });

  // ---------------------------------------------------------------------------
  // 3. BEAT DATA TABLE (single source of truth for all 17 nodes)
  // Step numbers are 1–32 (bar 1 = 1–16, bar 2 = 17–32).
  // ---------------------------------------------------------------------------
  var BOOM_BAP_PARTS = emptyParts({
    // Base bar 2 kick is 17, 23, 27; varied one kick (27 -> 26) for organic bounce.
    kick: [1, 7, 11, 17, 23, 26],
    snare: [5, 13, 21, 29],
    hat: EIGHTHS.slice()
  });

  var PLUGG_PARTS = emptyParts({
    kick: [1, 17],
    // Main snares on 9, 25; accent snares on half-beats 11, 27.
    snare: [9, 11, 25, 27],
    // Sparse hats (5 hits across 2 bars).
    hat: [3, 7, 13, 19, 23],
    crash: [1, 17],
    // Soft, round 808s finishing before step 29 so steps 29–32 are silent.
    bass808: [
      { step: 1, note: "F1", slideTo: null, length: 6, soft: true, round: true },
      { step: 9, note: "G1", slideTo: null, length: 4, soft: true, round: true },
      { step: 17, note: "D#1", slideTo: null, length: 6, soft: true, round: true },
      { step: 25, note: "C1", slideTo: null, length: 3, soft: true, round: true }
    ]
  });

  var STYLES = [
    {
      id: "hiphop",
      label: "Hip-Hop",
      family: "hiphop",
      bpm: 90,
      halfTime: false,
      swing: 0.58,
      steps: 32,
      // Centre node plays a 1-bar sample of its first child (Boom Bap).
      sampleSteps: 16,
      sampleOf: "boombap",
      parts: cloneParts(BOOM_BAP_PARTS),
      bols: [],
      signature: "Root pulse — loops a one-bar sample of Boom Bap."
    },
    {
      id: "boombap",
      label: "Boom Bap",
      family: "boombap",
      bpm: 90,
      halfTime: false,
      swing: 0.58,
      steps: 32,
      parts: cloneParts(BOOM_BAP_PARTS),
      bols: [],
      signature: "Swung backbeat, dusty eighth hats, and a shifted bar-two kick."
    },
    {
      id: "lofi",
      label: "Lofi",
      family: "boombap",
      bpm: 75,
      halfTime: false,
      swing: 0.62,
      steps: 32,
      snareVel: 0.52,
      hatVel: 0.45,
      // [Claude] warmer groove: a lazy kick pickup (8, 24), soft "ghost" snare taps (dry perc,
      // very quiet) and a soft round bass note, so Lofi alone has body, not just a thin click.
      percKind: "dry",
      percVel: 0.28,
      parts: emptyParts({
        kick: [1, 8, 11, 17, 24, 27],
        snare: [5, 13, 21, 29],
        hat: [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31],
        perc: [16, 31],
        bass808: [
          { step: 1, note: "D2", slideTo: null, length: 6, soft: true, round: true },
          { step: 11, note: "A1", slideTo: null, length: 5, soft: true, round: true },
          { step: 17, note: "F1", slideTo: null, length: 6, soft: true, round: true },
          { step: 27, note: "C2", slideTo: null, length: 5, soft: true, round: true }
        ]
      }),
      bols: [],
      signature: "Deep sleepy swing, soft snares, and relaxed sparse hats."
    },
    {
      id: "trap",
      label: "Trap",
      family: "trap",
      bpm: 140,
      halfTime: true,
      swing: 0,
      steps: 32,
      parts: emptyParts({
        kick: [1, 8, 17, 20, 27],
        snare: [9, 25],
        clap: [9, 25],
        hat: EIGHTHS.slice(),
        // One triplet roll ('8T') spanning 13–16 plus 16th rolls on 23–24 and 29–32.
        hatRolls: [
          { start: 13, count: 3, division: "8T" },
          { start: 23, count: 2, division: "16" },
          { start: 29, count: 4, division: "16" }
        ],
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 6 },
          { step: 8, note: "C1", slideTo: null, length: 6 },
          { step: 17, note: "G#0", slideTo: null, length: 3 },
          { step: 20, note: "A#0", slideTo: null, length: 6 },
          { step: 27, note: "C1", slideTo: null, length: 5 }
        ]
      }),
      bols: [],
      signature: "Half-time snap, rattling hat rolls, and sustained low 808s."
    },
    {
      id: "detroit",
      label: "Detroit",
      family: "trap",
      bpm: 96,
      halfTime: false,
      swing: 0,
      steps: 32,
      clapVel: 1.0,
      clapSharp: true,
      hatVel: 0.32,
      parts: emptyParts({
        kick: [1, 4, 7, 11, 17, 20, 23, 27],
        clap: [5, 13, 21, 29],
        hat: SIXTEENTHS.slice(),
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 3 },
          { step: 4, note: "C1", slideTo: null, length: 3 },
          { step: 7, note: "D#1", slideTo: null, length: 3 },
          { step: 11, note: "C1", slideTo: null, length: 4 },
          { step: 17, note: "C1", slideTo: null, length: 3 },
          { step: 20, note: "F1", slideTo: null, length: 3 },
          { step: 23, note: "D#1", slideTo: null, length: 3 },
          { step: 27, note: "A#0", slideTo: null, length: 4 }
        ]
      }),
      bols: [],
      signature: "Driving off-grid kicks, sharp claps, and tucked sixteenth hats."
    },
    {
      id: "westcoast",
      label: "West Coast",
      family: "trap",
      bpm: 95,
      halfTime: false,
      swing: 0.5,
      steps: 32,
      hatVel: 0.22,
      openHatVel: 0.72,
      parts: emptyParts({
        kick: [1, 7, 10, 17, 23, 26],
        clap: [5, 13, 21, 29],
        hat: EIGHTHS.slice(),
        openHat: [3, 7, 11, 15, 19, 23, 27, 31]
      }),
      bols: [],
      signature: "Bouncy swing, crisp claps, and airy open-hat lift."
    },
    {
      id: "drill",
      label: "Drill",
      family: "drill",
      bpm: 142,
      halfTime: true,
      swing: 0,
      steps: 32,
      parts: emptyParts({
        kick: [1, 11, 17, 23, 27],
        snare: [9, 29],
        hat: [1, 4, 7, 9, 12, 15, 17, 20, 23, 25, 28, 31],
        // Two 808 slides per 2 bars.
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 6 },
          { step: 11, note: "D#1", slideTo: "G1", length: 4 },
          { step: 17, note: "C1", slideTo: null, length: 5 },
          { step: 23, note: "G#0", slideTo: null, length: 3 },
          { step: 27, note: "C1", slideTo: "A#1", length: 5 }
        ]
      }),
      bols: [],
      signature: "Skipping three-step hats, late bar-two snare, and sliding subs."
    },
    {
      id: "chicagodrill",
      label: "Chicago Drill",
      family: "drill",
      bpm: 140,
      halfTime: true,
      swing: 0,
      steps: 32,
      parts: emptyParts({
        kick: [1, 11, 17, 27],
        snare: [9, 25],
        hat: EIGHTHS.slice(),
        hatRolls: [
          { start: 13, count: 3, division: "8T" },
          { start: 21, count: 3, division: "16T" },
          { start: 29, count: 3, division: "8T" }
        ],
        // Long, unbent 808 notes (no slides).
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 8 },
          { step: 11, note: "G#0", slideTo: null, length: 6 },
          { step: 17, note: "C1", slideTo: null, length: 8 },
          { step: 27, note: "A#0", slideTo: null, length: 5 }
        ]
      }),
      bols: [],
      signature: "Stark half-time snares, triplet hat rolls, and straight long 808s."
    },
    {
      id: "nyukdrill",
      label: "NY/UK Drill",
      family: "drill",
      bpm: 144,
      halfTime: true,
      swing: 0,
      steps: 32,
      bassDistorted: true,
      parts: emptyParts({
        kick: [1, 11, 17, 23, 27],
        snare: [9, 29],
        hat: [1, 4, 7, 9, 12, 15, 17, 20, 23, 25, 28, 31],
        // Three distorted 808 slides per 2 bars.
        bass808: [
          { step: 1, note: "C1", slideTo: "D#1", length: 6, distorted: true },
          { step: 11, note: "G#0", slideTo: null, length: 4, distorted: true },
          { step: 17, note: "C1", slideTo: "G1", length: 5, distorted: true },
          { step: 23, note: "D#1", slideTo: null, length: 3, distorted: true },
          { step: 27, note: "C1", slideTo: "C2", length: 5, distorted: true }
        ]
      }),
      bols: [],
      signature: "Distorted triple-sliding 808s locking into sharp drill hats."
    },
    {
      id: "phillydrill",
      label: "Philly Drill",
      family: "drill",
      bpm: 146,
      halfTime: true,
      swing: 0,
      steps: 32,
      parts: emptyParts({
        kick: [1, 5, 9, 12, 15, 17, 21, 25, 28, 31],
        snare: [9, 29],
        hat: [1, 4, 7, 9, 12, 15, 17, 20, 23, 25, 28, 31],
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 4 },
          { step: 5, note: "C1", slideTo: "G1", length: 3 },
          { step: 9, note: "G#0", slideTo: null, length: 3 },
          { step: 17, note: "C1", slideTo: null, length: 4 },
          { step: 25, note: "A#0", slideTo: "D#2", length: 4 }
        ]
      }),
      bols: [],
      signature: "Heavy stomping five-kick cadence under gliding bass and drill hats."
    },
    {
      id: "jerseyclub",
      label: "Jersey Club",
      family: "jerseyclub",
      bpm: 140,
      halfTime: false,
      swing: 0,
      steps: 32,
      percKind: "squeak",
      percVel: 0.85,
      parts: emptyParts({
        kick: [1, 5, 9, 12, 15, 17, 21, 25, 28, 31],
        clap: [9, 25],
        // Synthesised in code by the audio layer; no sample is used.
        perc: [7, 15, 23, 31]
      }),
      bols: [],
      signature: "Galloping five-kick bounce cut with rhythmic squeak hits."
    },
    {
      id: "jerseydrill",
      label: "Jersey Drill",
      family: "drill",
      bpm: 148,
      halfTime: true,
      swing: 0,
      steps: 32,
      parts: emptyParts({
        kick: [1, 5, 9, 12, 15, 17, 21, 25, 28, 31],
        snare: [9, 29],
        hat: [1, 4, 7, 9, 12, 15, 17, 20, 23, 25, 28, 31],
        bass808: [
          { step: 1, note: "C1", slideTo: null, length: 4 },
          { step: 12, note: "D#1", slideTo: "G1", length: 3 },
          { step: 17, note: "C1", slideTo: null, length: 4 },
          { step: 28, note: "G#0", slideTo: "C2", length: 4 }
        ]
      }),
      bols: [],
      signature: "Club five-kick momentum wired to drill hats and bending bass."
    },
    {
      id: "underground",
      label: "Underground",
      family: "underground",
      bpm: 140,
      halfTime: true,
      swing: 0,
      steps: 32,
      // Family node plays a 1-bar sample of its first child (Plugg / PluggnB).
      sampleSteps: 16,
      sampleOf: "plugg",
      bassSoft: true,
      accentSnares: [11, 27],
      silenceSteps: [29, 30, 31, 32],
      parts: cloneParts(PLUGG_PARTS),
      bols: [],
      signature: "Left-field edge — loops a one-bar sample of Plugg / PluggnB."
    },
    {
      id: "plugg",
      label: "Plugg / PluggnB",
      family: "underground",
      bpm: 140,
      halfTime: true,
      swing: 0,
      steps: 32,
      bassSoft: true,
      accentSnares: [11, 27],
      silenceSteps: [29, 30, 31, 32],
      parts: cloneParts(PLUGG_PARTS),
      bols: [],
      signature: "Sparse hats, bright crashes, round 808s, and a beat-four silence."
    },
    {
      id: "jerk",
      label: "Jerk",
      family: "underground",
      bpm: 150,
      halfTime: false,
      swing: 0,
      steps: 32,
      kickVel: 0.45,
      percKind: "dry",
      percVel: 0.65,
      parts: emptyParts({
        kick: [1, 17],
        snare: [5, 9, 13, 14, 21, 25, 29, 31],
        // Dry percussion hits on off-beats ("and" of every beat).
        perc: [3, 7, 11, 15, 19, 23, 27, 31]
      }),
      bols: [],
      signature: "Whisper-soft kick, restless snare runs, and dry off-beat snaps."
    },
    {
      id: "jerkdrill",
      label: "Jerk Drill",
      family: "drill",
      bpm: 146,
      halfTime: true,
      swing: 0,
      steps: 32,
      kickVel: 0.55,
      parts: emptyParts({
        kick: [1, 17],
        snare: [5, 9, 13, 14, 21, 25, 29, 31],
        hat: [1, 4, 7, 9, 12, 15, 17, 20, 23, 25, 28, 31],
        bass808: [
          { step: 1, note: "C1", slideTo: "G1", length: 6 },
          { step: 11, note: "D#1", slideTo: null, length: 4 },
          { step: 17, note: "C1", slideTo: "A#1", length: 6 },
          { step: 27, note: "G#0", slideTo: "C1", length: 4 }
        ]
      }),
      bols: [],
      signature: "Rapid jerk snares darting over drill hats and sliding 808s."
    },
    {
      id: "tabla",
      label: "Tabla",
      family: "tabla",
      bpm: 100,
      halfTime: false,
      swing: 0,
      steps: 32,
      parts: emptyParts({}),
      bols: [],
      tablaSPM: 4,   // [Claude] ek gun
      signature: "Sixteen-matra Teentaal cycle marking sam, tali, and khali."
    }
  ];

  // Quick lookup dictionary by style id.
  var STYLES_BY_ID = {};
  for (var si = 0; si < STYLES.length; si++) {
    STYLES_BY_ID[STYLES[si].id] = STYLES[si];
  }

  // ---------------------------------------------------------------------------
  // 4. MAP GRAPH (nodes, solid family links, dashed meeting links, fusions)
  // ---------------------------------------------------------------------------
  var NODE_DEFS = [
    // Centre node
    { id: "hiphop", tier: "centre", color: COLORS.violet, angleDeg: 0, ring: 0 },

    // Family nodes (inner ring)
    { id: "drill", tier: "family", color: COLORS.pink, angleDeg: -90, ring: 1 },
    { id: "jerseyclub", tier: "family", color: COLORS.blue, angleDeg: -24, ring: 1 },
    { id: "tabla", tier: "family", color: COLORS.saffron, angleDeg: 32, ring: 1 },
    { id: "trap", tier: "family", color: COLORS.blue, angleDeg: 90, ring: 1 },
    { id: "boombap", tier: "family", color: COLORS.violet, angleDeg: 152, ring: 1 },
    { id: "underground", tier: "family", color: COLORS.violet, angleDeg: -162, ring: 1 },

    // Style nodes (outer ring, staggered slightly under Drill for clean spacing)
    { id: "jerkdrill", tier: "style", color: COLORS.pink, angleDeg: -128, ring: 2.12 },
    { id: "chicagodrill", tier: "style", color: COLORS.pink, angleDeg: -109, ring: 1.70 },
    { id: "nyukdrill", tier: "style", color: COLORS.pink, angleDeg: -90, ring: 2.14 },
    { id: "phillydrill", tier: "style", color: COLORS.pink, angleDeg: -71, ring: 1.70 },
    { id: "jerseydrill", tier: "style", color: COLORS.pink, angleDeg: -52, ring: 2.12 },

    { id: "detroit", tier: "style", color: COLORS.blue, angleDeg: 68, ring: 1.95 },
    { id: "westcoast", tier: "style", color: COLORS.blue, angleDeg: 112, ring: 1.95 },

    { id: "lofi", tier: "style", color: COLORS.violet, angleDeg: 154, ring: 1.95 },

    { id: "plugg", tier: "style", color: COLORS.violet, angleDeg: -178, ring: 1.95 },
    { id: "jerk", tier: "style", color: COLORS.violet, angleDeg: -146, ring: 1.95 }
  ];

  // Solid lineage links (centre -> families, families -> styles).
  var SOLID_LINKS = [
    { from: "hiphop", to: "boombap" },
    { from: "hiphop", to: "trap" },
    { from: "hiphop", to: "drill" },
    { from: "hiphop", to: "jerseyclub" },
    { from: "hiphop", to: "underground" },
    { from: "hiphop", to: "tabla" },

    { from: "boombap", to: "lofi" },
    { from: "trap", to: "detroit" },
    { from: "trap", to: "westcoast" },

    { from: "drill", to: "chicagodrill" },
    { from: "drill", to: "nyukdrill" },
    { from: "drill", to: "phillydrill" },
    { from: "drill", to: "jerseydrill" },
    { from: "drill", to: "jerkdrill" },

    { from: "underground", to: "plugg" },
    { from: "underground", to: "jerk" }
  ];

  // Dashed "meeting" links showing known fusions on the map.
  var DASHED_LINKS = [
    { from: "chicagodrill", to: "nyukdrill" },
    { from: "jerseyclub", to: "jerseydrill" },
    { from: "nyukdrill", to: "jerseydrill" },
    { from: "jerk", to: "jerkdrill" },
    { from: "nyukdrill", to: "jerkdrill" }
  ];

  // Known fusion pairs (order independent). Dropping A on B or B on A yields result.
  var KNOWN_FUSIONS = [
    { a: "jerk", b: "drill", result: "jerkdrill" },
    { a: "jerseyclub", b: "drill", result: "jerseydrill" },
    { a: "chicagodrill", b: "drill", result: "nyukdrill" },
    { a: "jerseyclub", b: "nyukdrill", result: "jerseydrill" },
    { a: "jerk", b: "nyukdrill", result: "jerkdrill" },
    { a: "chicagodrill", b: "nyukdrill", result: "nyukdrill" },
    { a: "jerseyclub", b: "jerseydrill", result: "jerseydrill" },
    { a: "nyukdrill", b: "jerseydrill", result: "jerseydrill" },
    { a: "jerk", b: "jerkdrill", result: "jerkdrill" },
    { a: "nyukdrill", b: "jerkdrill", result: "jerkdrill" }
  ];

  // Live node objects with coordinates populated by computeLayout().
  var NODES = NODE_DEFS.map(function (def, idx) {
    var style = STYLES_BY_ID[def.id];
    return {
      id: def.id,
      label: style.label,
      tier: def.tier,
      color: def.color,
      angleDeg: def.angleDeg,
      ring: def.ring,
      baseX: 0,
      baseY: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      r: 12,
      phase: idx * 1.17 // unique breathing phase per node
    };
  });

  var NODES_BY_ID = {};
  for (var ni = 0; ni < NODES.length; ni++) {
    NODES_BY_ID[NODES[ni].id] = NODES[ni];
  }

  // ---------------------------------------------------------------------------
  // 5. FUSION RULES (Rule 1: known, Rule 2: Tabla, Rule 3: hybrid)
  // ---------------------------------------------------------------------------
  function findKnownFusion(idA, idB) {
    for (var i = 0; i < KNOWN_FUSIONS.length; i++) {
      var kf = KNOWN_FUSIONS[i];
      if ((kf.a === idA && kf.b === idB) || (kf.a === idB && kf.b === idA)) {
        return kf.result;
      }
    }
    return null;
  }

  // Rule 1 helper: returns a playable copy of the known child style.
  function buildKnownFusion(styleA, styleB, resultId) {
    var target = STYLES_BY_ID[resultId];
    return {
      id: target.id,
      label: target.label,
      family: target.family,
      bpm: target.bpm,
      halfTime: target.halfTime,
      swing: target.swing,
      steps: 32,
      parts: cloneParts(target.parts),
      bols: cloneBols(target.bols),
      kickVel: target.kickVel,
      snareVel: target.snareVel,
      clapVel: target.clapVel,
      clapSharp: target.clapSharp,
      hatVel: target.hatVel,
      openHatVel: target.openHatVel,
      percKind: target.percKind,
      percVel: target.percVel,
      bassDistorted: target.bassDistorted,
      bassSoft: target.bassSoft,
      accentSnares: target.accentSnares ? target.accentSnares.slice() : null,
      silenceSteps: target.silenceSteps ? target.silenceSteps.slice() : null,
      signature: target.signature,
      isFusion: true,
      fusionType: "known",
      sourceA: styleA.id,
      sourceB: styleB.id,
      targetNodeId: resultId,
      fusionNote: styleA.label + " meets " + styleB.label + ": forms " + target.label
    };
  }

  // Rule 2 helper: Tabla replaces hats and perc with the 16-matra Teentaal theka
  // at the partner style's BPM while keeping the partner's kick, 808, and snare/clap.
  function buildTablaFusion(partner) {
    var partnerParts = cloneParts(partner.parts);
    var mergedParts = emptyParts({
      kick: partnerParts.kick,
      snare: partnerParts.snare,
      clap: partnerParts.clap,
      bass808: partnerParts.bass808
      // hat, openHat, crash, perc, hatRolls stay empty; Tabla theka replaces them.
    });
    return {
      id: "tabla_x_" + partner.id,
      label: "Tabla \u00d7 " + partner.label,
      family: "fusion",
      bpm: partner.bpm,
      halfTime: partner.halfTime,
      swing: partner.swing,
      steps: 32,
      parts: mergedParts,
      bols: [],
      tablaSPM: partner.halfTime ? 8 : 4,   // [Claude] ek gun against the FELT beat
      kickVel: partner.kickVel,
      snareVel: partner.snareVel,
      clapVel: partner.clapVel,
      clapSharp: partner.clapSharp,
      bassDistorted: partner.bassDistorted,
      bassSoft: partner.bassSoft,
      accentSnares: partner.accentSnares ? partner.accentSnares.slice() : null,
      signature: "Tabla meets " + partner.label + ": kick/808/snare from " + partner.label + ", theka from Tabla.",
      isFusion: true,
      fusionType: "tabla",
      sourceA: "tabla",
      sourceB: partner.id,
      targetNodeId: null,
      fusionNote: "Tabla meets " + partner.label + ": kick/808/snare from " + partner.label + ", Teentaal from Tabla"
    };
  }

  // Rule 3 helper: drag node A onto drop target B.
  // B contributes: bpm, halfTime feel, swing, kick, bass808.
  // A contributes: snare, clap, hat, openHat, hatRolls, perc, crash.
  function buildHybridStyle(styleA, styleB) {
    var partsA = cloneParts(styleA.parts);
    var partsB = cloneParts(styleB.parts);
    var mergedParts = emptyParts({
      kick: partsB.kick,
      bass808: partsB.bass808,
      snare: partsA.snare,
      clap: partsA.clap,
      hat: partsA.hat,
      openHat: partsA.openHat,
      hatRolls: partsA.hatRolls,
      perc: partsA.perc,
      crash: partsA.crash
    });
    return {
      id: styleA.id + "_x_" + styleB.id,
      label: styleA.label + " \u00d7 " + styleB.label,
      family: "fusion",
      bpm: styleB.bpm,
      halfTime: styleB.halfTime,
      swing: styleB.swing,
      steps: 32,
      parts: mergedParts,
      bols: [],
      kickVel: styleB.kickVel,
      bassDistorted: styleB.bassDistorted,
      bassSoft: styleB.bassSoft,
      snareVel: styleA.snareVel,
      clapVel: styleA.clapVel,
      clapSharp: styleA.clapSharp,
      hatVel: styleA.hatVel,
      openHatVel: styleA.openHatVel,
      percKind: styleA.percKind,
      percVel: styleA.percVel,
      accentSnares: styleA.accentSnares ? styleA.accentSnares.slice() : null,
      signature: styleA.label + " meets " + styleB.label + ": kick from " + styleB.label + ", hats from " + styleA.label,
      isFusion: true,
      fusionType: "hybrid",
      sourceA: styleA.id,
      sourceB: styleB.id,
      targetNodeId: null,
      fusionNote: styleA.label + " meets " + styleB.label + ": kick from " + styleB.label + ", hats from " + styleA.label
    };
  }

  // Main fusion dispatcher: given dragged idA and target idB, returns a beat object.
  function fuseStyles(idA, idB) {
    var styleA = STYLES_BY_ID[idA];
    var styleB = STYLES_BY_ID[idB];
    if (!styleA || !styleB || idA === idB) return null;

    // 1. Check known fusion pairings (either order).
    var knownResultId = findKnownFusion(idA, idB);
    if (knownResultId) {
      return buildKnownFusion(styleA, styleB, knownResultId);
    }

    // 2. Tabla + any style (either order).
    if (idA === "tabla") {
      return buildTablaFusion(styleB);
    }
    if (idB === "tabla") {
      return buildTablaFusion(styleA);
    }

    // 3. Any other pair becomes a new hybrid ("A × B").
    return buildHybridStyle(styleA, styleB);
  }

  // Helper to return a plain copy of a single style for playback.
  function getPlayableStyle(id) {
    var s = STYLES_BY_ID[id];
    if (!s) return null;
    return {
      id: s.id,
      label: s.label,
      family: s.family,
      bpm: s.bpm,
      halfTime: s.halfTime,
      swing: s.swing,
      steps: 32,
      sampleSteps: s.sampleSteps || null,
      sampleOf: s.sampleOf || null,
      parts: cloneParts(s.parts),
      bols: cloneBols(s.bols),
      tablaSPM: s.tablaSPM || 0,
      kickVel: s.kickVel,
      snareVel: s.snareVel,
      clapVel: s.clapVel,
      clapSharp: s.clapSharp,
      hatVel: s.hatVel,
      openHatVel: s.openHatVel,
      percKind: s.percKind,
      percVel: s.percVel,
      bassDistorted: s.bassDistorted,
      bassSoft: s.bassSoft,
      accentSnares: s.accentSnares ? s.accentSnares.slice() : null,
      silenceSteps: s.silenceSteps ? s.silenceSteps.slice() : null,
      signature: s.signature,
      isFusion: false,
      fusionType: null,
      sourceA: null,
      sourceB: null,
      targetNodeId: id,
      fusionNote: null
    };
  }

  // ---------------------------------------------------------------------------
  // 6. STEP HIT BUILDER (turns a step 1–32 into hitsArray for onStep)
  // ---------------------------------------------------------------------------
  function getBaseStepDuration(bpm) {
    // 1 sixteenth note = quarter note / 4 = (60 / bpm) / 4 seconds.
    return 60 / bpm / 4;
  }

  function getRollTiming(division, bpm) {
    var stepDur = getBaseStepDuration(bpm);
    // Returns spacing in seconds and span in sixteenth-note steps.
    if (division === "32") return { intervalSec: stepDur / 2, stepSpan: 0.5 };
    if (division === "8T") return { intervalSec: (stepDur * 4) / 3, stepSpan: 4 / 3 };
    if (division === "16T") return { intervalSec: (stepDur * 2) / 3, stepSpan: 2 / 3 };
    return { intervalSec: stepDur, stepSpan: 1 };
  }

  function arrayContains(arr, val) {
    if (!arr) return false;
    for (var i = 0; i < arr.length; i++) {
      if (arr[i] === val) return true;
    }
    return false;
  }

  function getHitsForStep(beat, step) {
    var hits = [];
    if (!beat) return hits;

    // Respect explicit silence steps (e.g. Plugg steps 29–32).
    if (arrayContains(beat.silenceSteps, step)) {
      return hits;
    }

    var p = beat.parts;

    if (arrayContains(p.kick, step)) {
      hits.push({
        part: "kick",
        vel: (beat.kickVel !== undefined) ? beat.kickVel : 1.0
      });
    }

    if (arrayContains(p.snare, step)) {
      var isAccent = arrayContains(beat.accentSnares, step);
      var baseSnareVel = (beat.snareVel !== undefined) ? beat.snareVel : 0.9;
      var snareHit = {
        part: "snare",
        vel: isAccent ? baseSnareVel * 0.72 : baseSnareVel
      };
      if (isAccent) snareHit.accent = true;
      hits.push(snareHit);
    }

    if (arrayContains(p.clap, step)) {
      var clapHit = {
        part: "clap",
        vel: (beat.clapVel !== undefined) ? beat.clapVel : 0.88
      };
      if (beat.clapSharp) clapHit.sharp = true;
      hits.push(clapHit);
    }

    // Check if a hat roll starts on or spans this step so base hats never double-trigger.
    var activeRoll = null;
    var coveredByRoll = false;
    var rolls = p.hatRolls || [];
    for (var ri = 0; ri < rolls.length; ri++) {
      var r = rolls[ri];
      var timing = getRollTiming(r.division, beat.bpm);
      var endStep = r.start + (r.count * timing.stepSpan);
      if (step === r.start) {
        activeRoll = {
          start: r.start,
          count: r.count,
          division: r.division,
          intervalSec: timing.intervalSec
        };
        coveredByRoll = true;
        break;
      }
      if (step > r.start && step < endStep - 0.001) {
        coveredByRoll = true;
      }
    }

    if (activeRoll) {
      hits.push({
        part: "hat",
        vel: (beat.hatVel !== undefined) ? Math.max(beat.hatVel, 0.55) : 0.7,
        roll: activeRoll
      });
    } else if (!coveredByRoll && arrayContains(p.hat, step)) {
      hits.push({
        part: "hat",
        vel: (beat.hatVel !== undefined) ? beat.hatVel : 0.6
      });
    }

    if (arrayContains(p.openHat, step)) {
      hits.push({
        part: "openHat",
        vel: (beat.openHatVel !== undefined) ? beat.openHatVel : 0.7
      });
    }

    if (arrayContains(p.crash, step)) {
      hits.push({
        part: "crash",
        vel: 0.78
      });
    }

    if (arrayContains(p.perc, step)) {
      var percHit = {
        part: "perc",
        vel: (beat.percVel !== undefined) ? beat.percVel : 0.75
      };
      if (beat.percKind) percHit.kind = beat.percKind;
      hits.push(percHit);
    }

    // Emit any 808 notes starting on this step.
    for (var bi = 0; bi < p.bass808.length; bi++) {
      var note = p.bass808[bi];
      if (note.step === step) {
        var bHit = {
          part: "bass808",
          note: note.note,
          slideTo: note.slideTo,
          length: note.length,
          vel: (note.soft || beat.bassSoft) ? 0.68 : 0.92
        };
        if (note.distorted || beat.bassDistorted) bHit.distorted = true;
        if (note.soft || beat.bassSoft) bHit.soft = true;
        if (note.round) bHit.round = true;
        hits.push(bHit);
      }
    }

    // Emit Tabla bol if one sits on this step (always odd steps: 1, 3, 5, ..., 31).
    if (beat.bols && beat.bols.length > 0) {
      for (var ti = 0; ti < beat.bols.length; ti++) {
        var bolEntry = beat.bols[ti];
        if (bolEntry.step === step) {
          var bolVel = 0.8;
          if (bolEntry.tala === "X") bolVel = 1.0;
          else if (bolEntry.tala === "2" || bolEntry.tala === "3") bolVel = 0.9;
          else if (bolEntry.tala === "0") bolVel = 0.72;
          hits.push({
            part: "bol",
            bol: bolEntry.bol,
            matra: bolEntry.matra,
            tala: bolEntry.tala,
            vel: bolVel
          });
        }
      }
    }

    return hits;
  }

  // ---------------------------------------------------------------------------
  // 6b. [Claude] TABLA EXTRAS, RIPPLES, TYPICAL TEMPO RANGES
  // ---------------------------------------------------------------------------
  // Every 4th loop the last 4 matras become a short fill, so the theka doesn't get boring.
  // Matras 13–16 sit on steps 25, 27, 29, 31 (matra N = step 2N − 1).
  // Example: loop 4 ends "Ka Ge Na Dha" instead of "Ta Dhin Dhin Dha". (Ka = the closed stroke, also said "Ke".)
  var TABLA_FILL = { 25: "Ka", 27: "Ge", 29: "Na", 31: "Dha" };

  // [Claude] EK GUN (Mohit, 2 Jan 2027): one matra per FELT beat, not per 8th note.
  // tablaSPM = steps per matra: 4 (a quarter note) in normal styles, 8 (half a bar) in half-time
  // styles, whose pulse the ear feels at half speed. Examples:
  //   Boom Bap 90 BPM → a bol every beat → 90 bols a minute, one Teentaal cycle = 4 bars.
  //   Drill 142 BPM (feels ~71) → a bol every half bar → 71 bols a minute, one cycle = 8 bars.
  // The cycle is longer than the 32-step drum loop, so it keeps its own counter (absStep).
  // Every other cycle ends on a short fill: "Ka Ge Na Dha" instead of "Ta Dhin Dhin Dha".
  var TABLA_FILL_BOLS = ["Ka", "Ge", "Na", "Dha"];
  function addTablaExtras(beat, step, hits) {
    if (!beat.tablaSPM) return;
    var spm = beat.tablaSPM;
    var T = TAALS[currentTaal], n = T.bols.length, rel = absStep - tablaBase;
    if (rel < 0 || rel % spm !== 0) return;            // before the new taal's entry, or between matras
    var m = Math.floor(rel / spm) % n;                  // matra 0 … n−1
    var cycle = Math.floor(rel / (spm * n));
    var name = (T.fill && cycle % 2 === 1 && m >= n - 4) ? T.fill[m - (n - 4)] : T.bols[m];
    var tala = T.tala[m + 1] || null;
    var vel = tala === "X" ? 1 : (tala === "2" || tala === "3") ? 0.9 : tala === "0" ? 0.72 : 0.8;
    hits.push({ part: "bol", bol: name, matra: m + 1, tala: tala, vel: vel, holdSteps: spm, taal: currentTaal });
  }

  // A ring of light leaves the playing node on each strong hit.
  var ripples = [];
  function addRipples(hits) {
    var strong = 0;
    for (var i = 0; i < hits.length; i++) {
      var p = hits[i].part;
      if (p === "kick" || p === "snare" || p === "clap" || (p === "bol" && !hits[i].ghost)) strong = Math.max(strong, hits[i].vel || 0.8);
    }
    if (!strong) return;
    var src = fusedTempNode || (activeNodeId ? NODES_BY_ID[activeNodeId] : null);
    if (!src) return;
    ripples.push({ node: src, t0: getNowSeconds(), power: strong });
    if (ripples.length > 10) ripples.shift();
  }

  // Shown in the panel so no BPM looks more exact than the sources are.
  var TYPICAL = {
    hiphop: "85–95", boombap: "85–95", lofi: "60–90", trap: "130–160", detroit: "90–110",
    westcoast: "90–100", drill: "138–145", chicagodrill: "130–150", nyukdrill: "140–148",
    phillydrill: "135–150", jerseyclub: "130–140", jerseydrill: "140–160", underground: "130–145",
    plugg: "130–145", jerk: "130–190, sources vary", jerkdrill: "132–146", tabla: "any tempo"
  };

  // ---------------------------------------------------------------------------
  // 7. RUNTIME STATE & REPLACEABLE LOOKAHEAD CLOCK
  // ---------------------------------------------------------------------------
  var stepCallback = null;
  var playCallback = null;

  var playingBeat = null;
  var activeNodeId = null;     // regular or known-fusion target node id
  var activeFusion = null;     // { sourceA, sourceB, targetNodeId, fusionType }
  var fusedTempNode = null;    // spawned between A & B for Tabla / hybrid fusions

  var crossfadeStart = 0;
  var CROSSFADE_SEC = 0.35;
  var pulseAmount = 0;
  var lastTriggeredStep = 0;

  // Clock state (in seconds).
  var clockTimeSec = 0;
  var lastRawT = null;
  var gridStepStartTime = 0;
  var currentStep = 1;
  var LOOKAHEAD_SEC = 0.05; // 50 ms schedule-ahead window (frame clock)

  // [Claude] External clock. The page calls ART.setClock(() => audioCtx.currentTime).
  // Why: the sound card's clock never stutters, screen frames do. Example: if one frame
  // takes 80 ms instead of 16 ms, the frame clock is late; the sound card's clock is not.
  // With the real clock we can also book sounds further ahead (120 ms) so nothing drops.
  var externalClock = null;
  var loopCount = 0;          // [Claude] how many times the 2-bar loop has come round
  var absStep = 0;           // [Claude] steps since the beat started (the tabla cycle counts on this)

  function getNowSeconds() {
    return externalClock ? externalClock() : clockTimeSec;
  }

  /*
   * LOOKAHEAD CLOCK: nextStepTime()
   * Returns the exact timestamp (in seconds) when the next 16th-note step plays.
   * Swing pushes every even 16th (2, 4, 6, ..., 32) later by swing * half a step.
   * The underlying gridStepStartTime advances evenly so tempo never drifts.
   *
   * To lock this directly to Web Audio later:
   *   1. Have getNowSeconds() return audioCtx.currentTime.
   *   2. Schedule each drum hit in your onStep(step, hits, time) callback at `time`.
   *   3. Optionally replace this body if you want a custom tempo curve or clock.
   */
  function nextStepTime() {
    if (!playingBeat) return null;
    var stepDur = getBaseStepDuration(playingBeat.bpm);
    var isEvenStep = (currentStep % 2 === 0);
    var swingOffset = isEvenStep ? (playingBeat.swing * 0.5 * stepDur) : 0;
    return gridStepStartTime + swingOffset;
  }

  function advanceClock(rawT) {
    if (typeof rawT !== "number" || isNaN(rawT)) return;
    if (lastRawT === null) {
      lastRawT = rawT;
      return;
    }
    var delta = rawT - lastRawT;
    lastRawT = rawT;
    if (delta <= 0) return;

    // Supports callers passing either seconds (dt ~ 0.016) or ms (dt ~ 16.6).
    var dtSec = (delta > 2 && delta < 2000) ? (delta / 1000) : delta;
    // Clamp large jumps (tab switch / pause resume) to avoid firing a burst of steps.
    if (dtSec > 0.1) dtSec = 0.1;
    clockTimeSec += dtSec;
  }

  function runScheduler() {
    if (!playingBeat) return;
    var now = getNowSeconds();
    var guard = 0;
    var ahead = externalClock ? 0.12 : LOOKAHEAD_SEC;

    // [Claude] If the tab was hidden, the grid falls far behind "now". Jump forward instead
    // of firing a burst of old steps. Example: back after 10 s = skip, don't play 80 steps at once.
    if (nextStepTime() !== null && nextStepTime() < now - 0.25) {
      gridStepStartTime = now + 0.02;
    }

    while (playingBeat && guard < 8) {
      var stepTime = nextStepTime();
      if (stepTime === null || stepTime > now + ahead) {
        break;
      }

      var hits = getHitsForStep(playingBeat, currentStep);
      addTablaExtras(playingBeat, currentStep, hits);
      logHits(hits, stepTime);
      addRipples(hits);
      lastTriggeredStep = currentStep;
      if (hits.length > 0) {
        pulseAmount = 1;
      }

      if (stepCallback) {
        stepCallback(currentStep, hits, stepTime);
      }

      // 1-bar sample nodes wrap at step 16; all other beats run the full 32 steps.
      var maxSteps = playingBeat.sampleSteps ? playingBeat.sampleSteps : 32;
      gridStepStartTime += getBaseStepDuration(playingBeat.bpm);
      absStep += 1;
      if (currentStep >= maxSteps) loopCount += 1;
      currentStep = (currentStep >= maxSteps) ? 1 : (currentStep + 1);
      guard += 1;
    }
  }

  function spawnTempFusionNode(idA, idB, beatObj) {
    var nodeA = NODES_BY_ID[idA];
    var nodeB = NODES_BY_ID[idB];
    var midX = (nodeA.baseX + nodeB.baseX) * 0.5;
    var midY = (nodeA.baseY + nodeB.baseY) * 0.5;

    // [Claude] Find the clearest spot near the midpoint. We try points in rings around it
    // (every 10 px out to 90 px, 16 directions) and keep the one farthest from every node,
    // with a small preference for staying close to the middle. Example: Tabla × Drill's midpoint
    // sits on Hip-Hop, so it moves to open space beside the line instead of onto Drill.
    var best = { x: midX, y: midY, score: -Infinity };
    for (var rad = 0; rad <= 90; rad += 10) {
      for (var k = 0; k < (rad ? 16 : 1); k++) {
        var ang = k / 16 * Math.PI * 2, px = midX + Math.cos(ang) * rad, py = midY + Math.sin(ang) * rad;
        if (py < 24 || py > mapBounds.h - 40 || px < 30 || px > layoutW - 30) continue;
        var clear = Infinity;
        for (var i = 0; i < NODES.length; i++) {
          var n = NODES[i];
          clear = Math.min(clear, Math.hypot(px - n.baseX, py - n.baseY) - n.r);
        }
        var score = Math.min(clear, 60) - rad * 0.25;
        if (score > best.score) best = { x: px, y: py, score: score };
      }
    }
    midX = best.x; midY = best.y;

    fusedTempNode = {
      label: beatObj.label,
      color: (beatObj.fusionType === "tabla") ? COLORS.saffron : blendHex(nodeA.color, nodeB.color, 0.5),
      sourceA: idA,
      sourceB: idB,
      x: midX,
      y: midY,
      r: Math.max(12, Math.round(NODES_BY_ID.hiphop.r * 0.72)),
      scale: 0.25
    };
  }

  function blendHex(hexA, hexB, amt) {
    var a = parseInt(hexA.slice(1), 16);
    var b = parseInt(hexB.slice(1), 16);
    var r = Math.round(((a >> 16) & 255) * (1 - amt) + ((b >> 16) & 255) * amt);
    var g = Math.round(((a >> 8) & 255) * (1 - amt) + ((b >> 8) & 255) * amt);
    var bl = Math.round((a & 255) * (1 - amt) + (b & 255) * amt);
    return "rgb(" + r + ", " + g + ", " + bl + ")";
  }

  // ---------------------------------------------------------------------------
  // [Claude] GLOW HELPERS (no shadowBlur: layered strokes and radial gradients)
  // ---------------------------------------------------------------------------
  // rgbaOf("#ff4fd8", 0.5) -> "rgba(255,79,216,0.5)". Also accepts "rgb(r, g, b)".
  function rgbaOf(c, a) {
    var r, g, b;
    if (c.charAt(0) === "#") { var v = parseInt(c.slice(1), 16); r = v >> 16 & 255; g = v >> 8 & 255; b = v & 255; }
    else { var m = c.match(/\d+/g); r = +m[0]; g = +m[1]; b = +m[2]; }
    return "rgba(" + r + "," + g + "," + b + "," + Math.max(0, Math.min(1, a)).toFixed(3) + ")";
  }
  // Point on the same curve drawCurvedLink draws, at u = 0 (start) … 1 (end).
  function curvePoint(x1, y1, x2, y2, curveSign, u) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    var bend = Math.min(24, len * 0.14) * curveSign;
    var cx = (x1 + x2) / 2 + (-dy / len) * bend, cy = (y1 + y2) / 2 + (dx / len) * bend;
    var iu = 1 - u;
    return { x: iu * iu * x1 + 2 * iu * u * cx + u * u * x2, y: iu * iu * y1 + 2 * iu * u * cy + u * u * y2 };
  }
  function neonLink(ctx, x1, y1, x2, y2, curveSign, color, power, dash, dashOffset) {
    var layers = [[7, 0.06], [3, 0.2], [1.2, 0.7]];
    for (var i = 0; i < layers.length; i++) {
      ctx.save();
      if (dash) { ctx.setLineDash(dash); ctx.lineDashOffset = dashOffset || 0; }
      ctx.lineCap = "round";
      drawCurvedLink(ctx, x1, y1, x2, y2, curveSign, rgbaOf(color, layers[i][1] * power), layers[i][0], dash);
      ctx.restore();
    }
  }
  function neonRing(ctx, x, y, r, color, power) {
    var layers = [[8, 0.08], [3.5, 0.22], [1.3, 0.8]];
    for (var i = 0; i < layers.length; i++) {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.strokeStyle = rgbaOf(color, layers[i][1] * power); ctx.lineWidth = layers[i][0]; ctx.stroke();
    }
  }
  function glowDot(ctx, x, y, r, color, power) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r * 4);
    g.addColorStop(0, rgbaOf("#ffffff", power)); g.addColorStop(0.2, rgbaOf(color, power));
    g.addColorStop(1, rgbaOf(color, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 4, 0, Math.PI * 2); ctx.fill();
  }
  // A node looks like a small lit glass bulb: wide soft halo, then a body whose
  // centre is nearly white (hottest), turning to full colour and a darker rim.
  function neonNode(ctx, x, y, r, color, energy) {
    var halo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 3.6);
    halo.addColorStop(0, rgbaOf(color, 0.42 * energy)); halo.addColorStop(0.35, rgbaOf(color, 0.12 * energy));
    halo.addColorStop(1, rgbaOf(color, 0));
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, r * 3.6, 0, Math.PI * 2); ctx.fill();
    var body = ctx.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.05, x, y, r);
    body.addColorStop(0, rgbaOf("#ffffff", 0.55 + 0.4 * energy));
    body.addColorStop(0.35, rgbaOf(color, 0.95));
    body.addColorStop(1, rgbaOf(color, 0.55));
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = rgbaOf(color, 0.9); ctx.lineWidth = 1.2; ctx.stroke();
  }

  function startBeat(beatObj, fusionMeta) {
    if (!beatObj) return;
    var hadPrevious = (playingBeat !== null);
    playingBeat = beatObj;
    playingBeat.crossfadeMs = hadPrevious ? Math.round(CROSSFADE_SEC * 1000) : 0;
    playingBeat.isCrossfade = hadPrevious;

    crossfadeStart = getNowSeconds();
    currentStep = 1;
    loopCount = 0;
    absStep = 0;
    tablaBase = 0;
    lastTriggeredStep = 0;
    gridStepStartTime = getNowSeconds() + 0.03;
    pulseAmount = 1;

    ringGrow = 0;
    strands = null;
    if (fusionMeta) {
      activeFusion = fusionMeta;
      makeStrands(fusionMeta);
      if (fusionMeta.fusionType === "known") {
        activeNodeId = fusionMeta.targetNodeId;
        fusedTempNode = null;
      } else {
        activeNodeId = null;
        spawnTempFusionNode(fusionMeta.sourceA, fusionMeta.sourceB, beatObj);
      }
    } else {
      activeFusion = null;
      fusedTempNode = null;
      activeNodeId = beatObj.id;
    }

    if (playCallback) {
      playCallback(playingBeat);
    }
  }

  function stopBeat() {
    if (!playingBeat && !activeNodeId && !fusedTempNode) return;
    playingBeat = null;
    activeNodeId = null;
    activeFusion = null;
    fusedTempNode = null;
    strands = null;
    lastTriggeredStep = 0;
    pulseAmount = 0;
    if (playCallback) {
      playCallback(null);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. LAYOUT (portrait phone first, wider radial spread on laptop)
  // Force simulation runs to settle overlaps, then freezes.
  // ---------------------------------------------------------------------------
  var layoutW = 0;
  var layoutH = 0;
  var isPortrait = true;
  var mapBounds = { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 };
  var layoutSettled = false;

  function computeLayout(w, h) {
    layoutW = w;
    layoutH = h;
    isPortrait = h >= w;

    // Phone portrait: map takes the top ~70% of height; panel sits below.
    // Laptop landscape: map fills the canvas; label floats bottom-left.
    // [Claude] readout strip below the map on laptops too, so the panel never covers a node
    var mapH = isPortrait ? Math.round(h * 0.70) : Math.round(h * 0.79);
    mapBounds = {
      x: 0,
      y: 0,
      w: w,
      h: mapH,
      cx: w * 0.5,
      cy: mapH * 0.5
    };

    var minDim = Math.min(w, mapH);
    var padX = Math.max(isPortrait ? 44 : 70, Math.round(w * (isPortrait ? 0.1 : 0.06)));
    var padTop = Math.max(38, Math.round(mapH * 0.10));
    var padBot = Math.max(40, Math.round(mapH * (isPortrait ? 0.11 : 0.15)));

    var rxInner = (w * 0.5 - padX) * 0.52;
    var ryInner = (mapH * 0.5 - (padTop + padBot) * 0.5) * 0.50;
    var rxOuter = (w * 0.5 - padX) * 0.96;
    var ryOuter = (mapH * 0.5 - (padTop + padBot) * 0.5) * 0.96;

    // Scale node radii gently for screen size.
    var centreR = Math.max(18, Math.min(26, Math.round(minDim * 0.056)));
    var familyR = Math.max(12, Math.min(18, Math.round(minDim * 0.039)));
    var styleR = Math.max(9, Math.min(14, Math.round(minDim * 0.029)));

    // [Claude] SECTOR LAYOUT ("slices of a wheel"). Each family gets a slice of the oval, sized by
    // how many styles it has (Drill has 5, so the biggest slice). Families sit on the inner oval at
    // the middle of their slice; their styles spread evenly along the outer oval inside the slice.
    // The order puts fusion partners side by side: Jerk next to Jerk Drill, Jersey Club next to
    // Jersey Drill. Example: 12.6 "units" in all, Drill gets 5 → 5/12.6 of 360° ≈ 143°.
    var PLAN = [
      { fam: "drill", kids: ["jerkdrill", "chicagodrill", "nyukdrill", "phillydrill", "jerseydrill"], w: 5 },
      { fam: "jerseyclub", kids: [], w: 1.3 },
      { fam: "tabla", kids: [], w: 1.3 },
      { fam: "trap", kids: ["detroit", "westcoast"], w: 2 },
      { fam: "boombap", kids: ["lofi"], w: 1.2 },
      { fam: "underground", kids: ["plugg", "jerk"], w: 2 }
    ];
    var totalW = 0; PLAN.forEach(function (p) { totalW += p.w; });
    var a0 = -90 - (PLAN[0].w / totalW) * 180;          // Drill's slice is centred at the top (−90°)
    PLAN.forEach(function (p) {
      var span = p.w / totalW * 360, mid = a0 + span / 2;
      var fam = NODES_BY_ID[p.fam]; fam.angleDeg = mid; fam.ring = p.kids.length ? 1 : 1.45;   // families without styles sit further out
      p.kids.forEach(function (k, i) {
        var n = NODES_BY_ID[k];
        n.angleDeg = a0 + span * (i + 0.5) / p.kids.length;
        // On a phone the 5 Drill styles alternate high/low so their names don't touch.
        n.ring = (isPortrait && p.kids.length > 3) ? (i % 2 ? 1.78 : 2) : 2;
      });
      a0 += span;
    });

    // Step A: Place nodes at clean initial radial targets.
    var targets = {};
    for (var i = 0; i < NODES.length; i++) {
      var n = NODES[i];
      if (n.tier === "centre") n.r = centreR;
      else if (n.tier === "family") n.r = familyR;
      else n.r = styleR;

      var rad = (n.angleDeg * Math.PI) / 180;
      var tx = mapBounds.cx;
      var ty = mapBounds.cy;
      if (n.ring === 1) {
        tx += Math.cos(rad) * rxInner;
        ty += Math.sin(rad) * ryInner;
      } else if (n.ring > 1) {
        var factor = n.ring / 2;
        tx += Math.cos(rad) * rxOuter * factor;
        ty += Math.sin(rad) * ryOuter * factor;
      }
      n.x = tx;
      n.y = ty;
      n.vx = 0;
      n.vy = 0;
      targets[n.id] = { x: tx, y: ty };
    }

    // Step B: Run a short, deterministic force layout to clear all overlaps.
    var labelPadX = isPortrait ? 24 : 34;
    var labelPadY = 22;
    var iterations = 220;

    for (var iter = 0; iter < iterations; iter++) {
      var maxMove = 0;

      // Pairwise repulsion (accounts for node circle plus label footprint).
      for (var a = 0; a < NODES.length; a++) {
        for (var b = a + 1; b < NODES.length; b++) {
          var na = NODES[a];
          var nb = NODES[b];
          var dx = nb.x - na.x;
          var dy = nb.y - na.y;
          var dist = Math.hypot(dx, dy);
          if (dist < 0.01) {
            dx = 0.5;
            dy = 0.5;
            dist = Math.hypot(dx, dy);
          }

          var minXDist = na.r + nb.r + labelPadX;
          var minYDist = na.r + nb.r + labelPadY;
          // Elliptical clearance check so wide text labels don't collide sideways.
          var normDist = Math.hypot(dx / minXDist, dy / minYDist);
          if (normDist < 1) {
            var push = (1 - normDist) * 0.45;
            var ux = dx / dist;
            var uy = dy / dist;
            var fx = ux * push * 18;
            var fy = uy * push * 18;
            if (na.tier !== "centre") {
              na.vx -= fx;
              na.vy -= fy;
            }
            if (nb.tier !== "centre") {
              nb.vx += fx;
              nb.vy += fy;
            }
          }
        }
      }

      // Gentle pull back toward radial target so the graph keeps its balanced shape.
      for (var k = 0; k < NODES.length; k++) {
        var nk = NODES[k];
        if (nk.tier === "centre") {
          nk.x = mapBounds.cx;
          nk.y = mapBounds.cy;
          continue;
        }
        var tpos = targets[nk.id];
        nk.vx += (tpos.x - nk.x) * 0.08;
        nk.vy += (tpos.y - nk.y) * 0.08;

        // Soft damping so velocities settle rapidly.
        nk.vx *= 0.72;
        nk.vy *= 0.72;
        nk.x += nk.vx;
        nk.y += nk.vy;

        // Keep strictly inside the map frame with room for labels.
        var minX = padX * 0.72;
        var maxX = w - padX * 0.72;
        var minY = padTop;
        var maxY = mapH - padBot;
        if (nk.x < minX) nk.x = minX;
        if (nk.x > maxX) nk.x = maxX;
        if (nk.y < minY) nk.y = minY;
        if (nk.y > maxY) nk.y = maxY;

        var stepMag = Math.hypot(nk.vx, nk.vy);
        if (stepMag > maxMove) maxMove = stepMag;
      }

      if (maxMove < 0.05) break;
    }

    // Step C: Freeze final resting positions (draw() only adds gentle breathing).
    for (var fi = 0; fi < NODES.length; fi++) {
      var nf = NODES[fi];
      // Outer nodes in the top part of the oval put their name ABOVE the dot, away from the links.
      nf.labelAbove = nf.ring >= 1.95 && nf.y < mapBounds.cy - (mapBounds.h * 0.22);
      nf.baseX = nf.x;
      nf.baseY = nf.y;
      nf.vx = 0;
      nf.vy = 0;
    }

    // Refresh temporary fused node midpoint if layout changed (e.g. phone rotation).
    if (fusedTempNode && activeFusion && playingBeat) {
      spawnTempFusionNode(activeFusion.sourceA, activeFusion.sourceB, playingBeat);
    }

    layoutSettled = true;
  }

  // ---------------------------------------------------------------------------
  // 9. POINTER INPUT (tap < 8 px, drag >= 8 px)
  // ---------------------------------------------------------------------------
  var TAP_THRESHOLD_PX = 8;
  var pointerState = {
    down: false,
    downX: 0,
    downY: 0,
    curX: 0,
    curY: 0,
    dragSourceId: null,
    downOnFused: false,
    isDragging: false,
    hoverTargetId: null
  };

  function findNodeAt(x, y, excludeId) {
    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < NODES.length; i++) {
      var n = NODES[i];
      if (n.id === excludeId) continue;
      // Generous hit padding makes touch tapping and dropping effortless on phones.
      var hitR = n.r + 14;
      var d = Math.hypot(x - n.x, y - n.y);
      if (d <= hitR && d < bestDist) {
        best = n;
        bestDist = d;
      }
    }
    return best;
  }

  function isPointOnTempFused(x, y) {
    if (!fusedTempNode) return false;
    var d = Math.hypot(x - fusedTempNode.x, y - fusedTempNode.y);
    return d <= fusedTempNode.r + 16;
  }

  function handlePointer(x, y, type) {
    if (type === "down") {
      pointerState.down = true;
      pointerState.downX = x;
      pointerState.downY = y;
      pointerState.curX = x;
      pointerState.curY = y;
      pointerState.isDragging = false;
      pointerState.hoverTargetId = null;

      if (isPointOnTempFused(x, y)) {
        pointerState.downOnFused = true;
        pointerState.dragSourceId = null;
      } else {
        pointerState.downOnFused = false;
        var hit = findNodeAt(x, y, null);
        pointerState.dragSourceId = hit ? hit.id : null;
      }
      return;
    }

    if (type === "move") {
      if (!pointerState.down) return;
      pointerState.curX = x;
      pointerState.curY = y;

      if (pointerState.dragSourceId) {
        var moved = Math.hypot(x - pointerState.downX, y - pointerState.downY);
        if (moved >= TAP_THRESHOLD_PX) {
          pointerState.isDragging = true;
        }
        if (pointerState.isDragging) {
          var target = findNodeAt(x, y, pointerState.dragSourceId);
          pointerState.hoverTargetId = target ? target.id : null;
        }
      }
      return;
    }

    if (type === "up") {
      if (!pointerState.down) return;

      if (pointerState.downOnFused && !pointerState.isDragging) {
        // Tapping the glowing temporary fused node stops playback.
        stopBeat();
      } else if (pointerState.isDragging && pointerState.dragSourceId) {
        if (pointerState.hoverTargetId && pointerState.hoverTargetId !== pointerState.dragSourceId) {
          var fused = fuseStyles(pointerState.dragSourceId, pointerState.hoverTargetId);
          if (fused) {
            startBeat(fused, {
              sourceA: pointerState.dragSourceId,
              sourceB: pointerState.hoverTargetId,
              targetNodeId: fused.targetNodeId,
              fusionType: fused.fusionType
            });
          }
        }
      } else if (!pointerState.isDragging && pointerState.dragSourceId) {
        var tappedId = pointerState.dragSourceId;
        // Tapping the currently playing node stops it; tapping another starts/crossfades.
        if (activeNodeId === tappedId && playingBeat) {
          stopBeat();
        } else {
          var styleBeat = getPlayableStyle(tappedId);
          if (styleBeat) {
            startBeat(styleBeat, null);
          }
        }
      }

      pointerState.down = false;
      pointerState.dragSourceId = null;
      pointerState.downOnFused = false;
      pointerState.isDragging = false;
      pointerState.hoverTargetId = null;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. DRAWING (plain flat geometry; ready for light/glow pass later)
  // ---------------------------------------------------------------------------
  function drawCurvedLink(ctx, x1, y1, x2, y2, curveSign, stroke, lineWidth, dash) {
    var mx = (x1 + x2) * 0.5;
    var my = (y1 + y2) * 0.5;
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy) || 1;
    var bend = Math.min(24, len * 0.14) * curveSign;
    var cx = mx + (-dy / len) * bend;
    var cy = my + (dx / len) * bend;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    if (dash && dash.length > 0) {
      ctx.setLineDash(dash);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawGrid(ctx, w, h) {
    var spacing = isPortrait ? 36 : 44;
    ctx.save();
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var gx = spacing; gx < w; gx += spacing) {
      ctx.moveTo(gx + 0.5, 0);
      ctx.lineTo(gx + 0.5, h);
    }
    for (var gy = spacing; gy < h; gy += spacing) {
      ctx.moveTo(0, gy + 0.5);
      ctx.lineTo(w, gy + 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    var words = String(text || "").split(" ");
    var line = "";
    var lines = [];
    for (var i = 0; i < words.length; i++) {
      var test = line ? (line + " " + words[i]) : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = words[i];
        if (lines.length === maxLines - 1) {
          break;
        }
      } else {
        line = test;
      }
    }
    // Append remaining words onto the last line cleanly.
    var consumed = lines.reduce(function (acc, l) {
      return acc + l.split(" ").length;
    }, 0);
    if (consumed < words.length) {
      lines.push(words.slice(consumed).join(" "));
    } else if (line) {
      lines.push(line);
    }

    for (var li = 0; li < lines.length; li++) {
      ctx.fillText(lines[li], x, y + li * lineHeight);
    }
  }

  // [Claude] READOUT STRIP under the map: name, BPM + typical range, one line on what you hear,
  // and a mini drum grid that lights up as the beat plays (a lesson you can watch).
  // Grid example, Trap: the Snare row has only 2 lit cells (steps 9 and 25) = half-time feel.
  var GRID_ROWS = [
    { label: "Kick", parts: ["kick"], color: "#3fa9ff" },
    { label: "Snare", parts: ["snare", "clap"], color: "#ff4fd8" },
    { label: "Hats", parts: ["hat", "openHat", "perc", "crash"], color: "#c9c4ff" },
    { label: "808", parts: ["bass808"], color: "#6a5cff" },
    { label: "Tabla", parts: ["bol"], color: "#ff9a3c" }
  ];
  function rowHas(beat, row, step) {
    var p = beat.parts;
    for (var i = 0; i < row.parts.length; i++) {
      var k = row.parts[i];
      if (k === "bass808") { for (var b = 0; b < p.bass808.length; b++) if (p.bass808[b].step === step) return true; }
      else if (k === "bol") { if (beat.tablaSPM && (step - 1) % beat.tablaSPM === 0) return true; for (var t = 0; t < (beat.bols || []).length; t++) if (beat.bols[t].step === step) return true; }
      else if (p[k] && arrayContains(p[k], step)) return true;
    }
    if (row.label === "Hats") { var rolls = p.hatRolls || []; for (var r = 0; r < rolls.length; r++) if (rolls[r].start === step) return true; }
    return false;
  }

  function drawLabelPanel(ctx, w, h) {
    var pad = isPortrait ? 16 : 20;
    var boxX = pad, boxW = w - pad * 2, boxY = mapBounds.h + 8, boxH = Math.max(90, h - mapBounds.h - 8 - pad * 0.75);
    ctx.save();
    ctx.fillStyle = "rgba(11,13,22,0.72)"; ctx.strokeStyle = "rgba(106,92,255,0.28)"; ctx.lineWidth = 1;
    roundRect(ctx, boxX, boxY, boxW, boxH, 12); ctx.fill(); ctx.stroke();

    var innerX = boxX + 16, innerW = boxW - 32, topY = boxY + 14;
    ctx.textBaseline = "top"; ctx.textAlign = "left";

    if (!playingBeat) {
      ctx.fillStyle = COLORS.text; ctx.font = "600 16px Geist, system-ui, sans-serif";
      ctx.fillText("Beat Map", innerX, topY);
      ctx.fillStyle = COLORS.textMuted; ctx.font = "13.5px Geist, system-ui, sans-serif";
      drawWrappedText(ctx, "Tap a style to hear its beat. Drag one style onto another and the two systems meet.", innerX, topY + 26, innerW, 19, 3);
      ctx.restore(); return;
    }

    // Text block: full width on phones; left 44% on laptops (grid on the right).
    var textW = isPortrait ? innerW : innerW * 0.44;
    var accent = (playingBeat.fusionType === "tabla" || playingBeat.id === "tabla") ? COLORS.saffron : COLORS.blue;
    ctx.fillStyle = COLORS.text; ctx.font = "600 16px Geist, system-ui, sans-serif";
    ctx.fillText(playingBeat.label, innerX, topY);
    var bpmX = innerX + textW;
    ctx.textAlign = "right"; ctx.fillStyle = accent; ctx.font = "600 14px Geist, system-ui, sans-serif";
    ctx.fillText(playingBeat.bpm + " BPM", bpmX, topY + 1);
    var typ = TYPICAL[playingBeat.isFusion ? (playingBeat.targetNodeId || "") : playingBeat.id];
    if (typ) { ctx.fillStyle = COLORS.textDim; ctx.font = "11px Geist, system-ui, sans-serif"; ctx.fillText("typical " + typ, bpmX, topY + 19); }
    ctx.textAlign = "left";
    var sub = playingBeat.isFusion && playingBeat.fusionNote ? playingBeat.fusionNote : playingBeat.signature;
    // [Claude] name the taal actually playing, e.g. "…, Dadra from Tabla"
    if (playingBeat.fusionType === "tabla" || playingBeat.id === "tabla") sub = sub.replace("Sixteen-matra Teentaal", TAALS[currentTaal].bols.length + "-matra " + TAALS[currentTaal].label).replace("Teentaal", TAALS[currentTaal].label);
    ctx.fillStyle = COLORS.textMuted; ctx.font = "13px Geist, system-ui, sans-serif";
    drawWrappedText(ctx, sub, innerX, topY + 36, textW, 17, 2);

    // Drum grid: rows this beat actually uses, 32 columns (16 or 32 for 1-bar samples).
    var rows = GRID_ROWS.filter(function (r) { for (var s = 1; s <= 32; s++) if (rowHas(playingBeat, r, s)) return true; return false; });
    var total = playingBeat.sampleSteps || 32;
    var gX, gY, gW, gH;
    if (isPortrait) { gX = innerX + 38; gW = innerW - 38; gY = topY + 74; gH = boxY + boxH - 12 - gY; }
    else { gX = innerX + textW + 64; gW = innerW - textW - 64; gY = topY + 2; gH = boxH - 30; }
    var rowH = Math.max(5, Math.min(11, (gH - (rows.length - 1) * 3) / Math.max(1, rows.length)));
    var cellW = gW / total;
    for (var ri = 0; ri < rows.length; ri++) {
      var row = rows[ri], y = gY + ri * (rowH + 3);
      ctx.fillStyle = COLORS.textDim; ctx.font = "9.5px Geist, system-ui, sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "right";
      ctx.fillText(row.label, gX - 6, y + rowH / 2); ctx.textAlign = "left";
      for (var st = 1; st <= total; st++) {
        var cx = gX + (st - 1) * cellW, on = rowHas(playingBeat, row, st), now = st === lastTriggeredStep;
        var barStart = (st - 1) % 16 === 0 && st > 1;
        if (barStart) { ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(cx - 1, y - 1, 1, rowH + 2); }
        if (on) {
          ctx.fillStyle = rgbaOf(row.color, now ? 1 : 0.62); ctx.fillRect(cx + 0.6, y, cellW - 1.2, rowH);
          if (now) { ctx.fillStyle = rgbaOf(row.color, 0.28); ctx.fillRect(cx - 2, y - 2, cellW + 4, rowH + 4); }
        } else {
          ctx.fillStyle = (st - 1) % 4 === 0 ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.045)";
          ctx.fillRect(cx + 0.6, y, cellW - 1.2, rowH);
        }
      }
    }
    // Playhead: a thin bright line over the current column.
    if (lastTriggeredStep && rows.length) {
      var px = gX + (lastTriggeredStep - 0.5) * cellW;
      ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(px - 0.5, gY - 3, 1, rows.length * (rowH + 3) + 3);
    }
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // ===========================================================================
  // [Claude] ART LAYERS (from Mohit's reference images; our own versions)
  //   A. Peaks: faint mountains of light at the bottom of the map that move with the sound.
  //   B. Strands: a fusion becomes a bundle of fine curved light strands between the two styles.
  //   C. Rings: the playing beat drawn as rings around its node (a round drum grid).
  // ===========================================================================

  // Hit events, so the art can react at the moment a sound is HEARD (not when it was booked).
  // Example: a kick booked for 12.50 s makes the low peaks jump at 12.50 s, not at 12.38 s.
  var hitEvents = [];
  function logHits(hits, time) {
    for (var i = 0; i < hits.length; i++) hitEvents.push({ part: hits[i].part, t: time, v: hits[i].vel || 0.8 });
    if (hitEvents.length > 80) hitEvents.splice(0, hitEvents.length - 80);
  }
  // energy("kick") = how loud the kick "feels" right now: 1 just after a hit, fading over ~0.2 s.
  function energy(parts, decay) {
    var now = getNowSeconds(), e = 0;
    for (var i = 0; i < hitEvents.length; i++) {
      var h = hitEvents[i], age = now - h.t;
      if (age < 0 || parts.indexOf(h.part) < 0) continue;
      e += h.v * Math.exp(-age / decay);
    }
    return Math.min(1.4, e);
  }

  // ---- A. Peaks --------------------------------------------------------------
  // Three layers of peaks. Each point's height = a slow wobble (so it's alive in silence)
  // + bass energy on the wide low hills + snare and hat energy on the thin tall spikes.
  function drawPeaks(ctx, w, t) {
    var baseY = mapBounds.h - 6, maxH = mapBounds.h * (isPortrait ? 0.16 : 0.2);
    var eLow = energy(["kick", "bass808"], 0.22), eMid = energy(["snare", "clap", "bol"], 0.16), eHigh = energy(["hat", "openHat", "perc", "crash"], 0.09);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (var layer = 0; layer < 3; layer++) {
      var step = isPortrait ? 13 : 16, pts = [];
      for (var x = -step, i = 0; x <= w + step; x += step, i++) {
        var seed = Math.sin(i * 12.9898 + layer * 78.233) * 43758.5453; seed -= Math.floor(seed);     // fixed random 0–1 per point
        var spike = seed > 0.72 ? 1 : 0.35;                                                            // some points are tall spikes
        var wob = 0.22 + 0.18 * Math.sin(t * (0.4 + layer * 0.13) + i * 0.7 + layer);
        var hill = Math.exp(-Math.pow((x - w * (0.3 + layer * 0.2)) / (w * 0.28), 2));                  // a broad hill shape
        var hgt = maxH * (wob * (0.5 + seed * 0.6) + hill * eLow * 0.55 + spike * (eMid * 0.35 + eHigh * 0.45) * seed);
        pts.push([x, baseY - hgt * (1 - layer * 0.22)]);
      }
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var p = 1; p < pts.length; p++) ctx.lineTo(pts[p][0], pts[p][1]);
      ctx.strokeStyle = rgbaOf(layer === 1 ? "#9fe8ff" : "#c9c4ff", 0.07 + 0.05 * (1 - layer / 3) + eLow * 0.04);
      ctx.lineWidth = 1; ctx.stroke();
      // a few glowing dots on the peak tips, coloured like the site's palette
      for (var d = 0; d < pts.length; d += 3) {
        var cols = ["#3fa9ff", "#ff4fd8", "#ff9a3c", "#e8e9ff"];
        var c = cols[(d + layer) % 4];
        ctx.fillStyle = rgbaOf(c, 0.22 + eHigh * 0.3);
        ctx.beginPath(); ctx.arc(pts[d][0], pts[d][1], 1.3 + layer * 0.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // ---- B. Strands ------------------------------------------------------------
  // On a fusion we make ~170 strands. Each is a curve from A (or B) to the result, with its
  // own random bend. They draw in over 0.8 s, then "settle": the bends shrink to 35% and the
  // bundle breathes. Colours blend from A's colour to B's colour across the bundle.
  var strands = null;
  function makeStrands(fusionMeta) {
    var A = NODES_BY_ID[fusionMeta.sourceA], B = NODES_BY_ID[fusionMeta.sourceB];
    var count = isPortrait ? 130 : 180, list = [];
    for (var i = 0; i < count; i++) {
      var fromA = i % 2 === 0;
      list.push({ fromA: fromA, bend: (Math.random() - 0.5) * 2, bend2: (Math.random() - 0.5) * 2,
        mix: Math.random(), delay: Math.random() * 0.35, width: 0.5 + Math.random() * 0.7 });
    }
    strands = { list: list, t0: getNowSeconds(), colA: A.color, colB: B.color, tabla: fusionMeta.fusionType === "tabla" };
  }
  function mixColor(a, b, m) { return blendHex(a.charAt(0) === "#" ? a : "#ffffff", b.charAt(0) === "#" ? b : "#ffffff", m); }
  function drawStrands(ctx) {
    if (!strands || !activeFusion || !playingBeat) return;
    var A = NODES_BY_ID[activeFusion.sourceA], B = NODES_BY_ID[activeFusion.sourceB];
    var D = activeFusion.fusionType === "known" ? NODES_BY_ID[activeFusion.targetNodeId] : fusedTempNode;
    if (!D) return;
    var age = getNowSeconds() - strands.t0, pulse = energy(["kick", "snare", "clap", "bol"], 0.18);
    ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    for (var i = 0; i < strands.list.length; i++) {
      var s = strands.list[i], S = s.fromA ? A : B;
      if (S.x === D.x && S.y === D.y) continue;
      var grow = Math.max(0, Math.min(1, (age - s.delay) / 0.8));
      if (grow <= 0) continue;
      var settle = 0.35 + 0.65 * Math.exp(-Math.max(0, age - 0.8) / 1.6);                   // bends shrink after the burst
      var breathe = 1 + 0.08 * Math.sin(age * 1.7 + i);
      var dx = D.x - S.x, dy = D.y - S.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
      var spread = Math.min(70, len * 0.45) * settle * breathe;
      var c1x = S.x + dx * 0.33 + nx * s.bend * spread, c1y = S.y + dy * 0.33 + ny * s.bend * spread;
      var c2x = S.x + dx * 0.66 + nx * s.bend2 * spread, c2y = S.y + dy * 0.66 + ny * s.bend2 * spread;
      // draw only the grown part: split the curve at "grow" (de Casteljau, done by sampling)
      var col = strands.tabla ? mixColor(COLORS.saffron, s.fromA ? strands.colB : strands.colA, s.mix * 0.5) : mixColor(strands.colA, strands.colB, s.mix);
      ctx.strokeStyle = rgbaOf(col, (0.05 + 0.06 * (1 - settle) + pulse * 0.05) * (s.width + 0.3));
      ctx.lineWidth = s.width;
      ctx.beginPath(); ctx.moveTo(S.x, S.y);
      var seg = 14;
      for (var k = 1; k <= seg; k++) {
        var u = (k / seg) * grow, iu = 1 - u;
        ctx.lineTo(iu * iu * iu * S.x + 3 * iu * iu * u * c1x + 3 * iu * u * u * c2x + u * u * u * D.x,
                   iu * iu * iu * S.y + 3 * iu * iu * u * c1y + 3 * iu * u * u * c2y + u * u * u * D.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // ---- C. Rings --------------------------------------------------------------
  // The beat as rings of short bars around the playing node: 32 slices = 32 steps (the clock
  // face), inner ring = kick, then snare, hats, 808, tabla outside. A hand sweeps round with
  // the playhead. Example, Trap: the snare ring has just 2 bars, at "4 o'clock" and "10 o'clock"
  // (steps 9 and 25), which is exactly why trap feels half-time.
  var ringGrow = 0;
  function drawRings(ctx) {
    if (!playingBeat) { ringGrow = 0; return; }
    var N = fusedTempNode || (activeNodeId ? NODES_BY_ID[activeNodeId] : null);
    if (!N) return;
    ringGrow += (1 - ringGrow) * 0.12;
    var rows = GRID_ROWS.filter(function (r) { for (var s = 1; s <= 32; s++) if (rowHas(playingBeat, r, s)) return true; return false; });
    var total = playingBeat.sampleSteps || 32;
    var r0 = (N.r * (N.scale || 1)) + 9, band = isPortrait ? 5 : 6, gap = 2;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (var ri = 0; ri < rows.length; ri++) {
      var row = rows[ri], rin = r0 + ri * (band + gap), rout = rin + band * ringGrow;
      for (var st = 1; st <= total; st++) {
        var a0 = -Math.PI / 2 + (st - 1) / total * Math.PI * 2 + 0.018, a1 = a0 + Math.PI * 2 / total - 0.036;
        var on = rowHas(playingBeat, row, st), now = st === lastTriggeredStep;
        ctx.beginPath(); ctx.arc(N.x, N.y, rout, a0, a1); ctx.arc(N.x, N.y, rin, a1, a0, true); ctx.closePath();
        ctx.fillStyle = on ? rgbaOf(row.color, now ? 1 : 0.72) : rgbaOf("#ffffff", (st - 1) % 4 === 0 ? 0.1 : 0.045);
        ctx.fill();
      }
    }
    if (lastTriggeredStep && rows.length) {            // the clock hand
      var ah = -Math.PI / 2 + (lastTriggeredStep - 0.5) / total * Math.PI * 2, rEnd = r0 + rows.length * (band + gap) + 3;
      ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(N.x + Math.cos(ah) * (r0 - 2), N.y + Math.sin(ah) * (r0 - 2));
      ctx.lineTo(N.x + Math.cos(ah) * rEnd, N.y + Math.sin(ah) * rEnd); ctx.stroke();
    }
    ctx.restore();
  }

  function renderFrame(ctx, t, w, h) {
    // Advance internal clock and trigger scheduled beat steps.
    advanceClock(t);
    runScheduler();

    // Re-layout automatically if canvas size or orientation changed.
    if (!layoutSettled || Math.abs(w - layoutW) > 1 || Math.abs(h - layoutH) > 1) {
      computeLayout(w, h);
    }

    // Decay step pulse smoothly for subtle active-node scaling.
    pulseAmount *= 0.86;
    if (pulseAmount < 0.01) pulseAmount = 0;

    // Gentle breathing drift around each node's frozen base position.
    var breathTime = getNowSeconds();
    var amp = isPortrait ? 2.2 : 3.2;
    for (var i = 0; i < NODES.length; i++) {
      var n = NODES[i];
      if (n.tier === "centre") {
        n.x = n.baseX + Math.sin(breathTime * 0.65) * 1.1;
        n.y = n.baseY + Math.cos(breathTime * 0.55) * 1.1;
      } else {
        n.x = n.baseX + Math.sin(breathTime * 0.72 + n.phase) * amp;
        n.y = n.baseY + Math.cos(breathTime * 0.58 + n.phase * 1.3) * amp;
      }
    }

    if (fusedTempNode) {
      fusedTempNode.scale += (1 - fusedTempNode.scale) * 0.16;
    }

    // 1. Background and faint grid.
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, w, h);
    drawGrid(ctx, w, h);
    drawPeaks(ctx, w, getNowSeconds());

    // Subtle divider line on portrait phone separating map and bottom label strip.
    if (isPortrait) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mapBounds.h + 0.5);
      ctx.lineTo(w, mapBounds.h + 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // 2–8. [Claude] NEON DRAWING
    // Glow without shadowBlur (slow on phones): each line is drawn 3 times,
    // wide + faint, medium, then thin + bright. Example: a link = 7 px at 6% opacity,
    // 3 px at 20%, then 1.2 px at 70%. The eye reads the stack as light spilling out.
    var nowT = getNowSeconds();

    // Links: solid lineage first, then dashed "meeting" links.
    for (var sl = 0; sl < SOLID_LINKS.length; sl++) {
      var l1 = SOLID_LINKS[sl], f1 = NODES_BY_ID[l1.from], t1 = NODES_BY_ID[l1.to];
      var lit = (activeNodeId === l1.to || activeNodeId === l1.from) && playingBeat;
      neonLink(ctx, f1.x, f1.y, t1.x, t1.y, (sl % 2 === 0 ? 1 : -1) * 0.75, t1.color, lit ? 1 : 0.38, null, 0);
    }
    for (var dl = 0; false && dl < DASHED_LINKS.length; dl++) {   // [Claude] dotted fusion lines removed (Mohit, 2 Jan 2027); the fusions still work
      var l2 = DASHED_LINKS[dl], f2 = NODES_BY_ID[l2.from], t2 = NODES_BY_ID[l2.to];
      neonLink(ctx, f2.x, f2.y, t2.x, t2.y, (dl % 2 === 0 ? -1 : 1) * 1.15, COLORS.pink, 0.5, [4, 6], nowT * 14);
    }

    // Fusion paths: bright, with dots of light travelling from A and B into the result.
    if (activeFusion && playingBeat) {
      var srcA = NODES_BY_ID[activeFusion.sourceA], srcB = NODES_BY_ID[activeFusion.sourceB];
      var dst = activeFusion.fusionType === "known" ? NODES_BY_ID[activeFusion.targetNodeId] : fusedTempNode;
      if (dst) {
        var pc = activeFusion.fusionType === "tabla" ? COLORS.saffron : dst.color;
        [[srcA, 0.5], [srcB, -0.5]].forEach(function (pair) {
          var s = pair[0];
          if (!s || (s.x === dst.x && s.y === dst.y)) return;
          neonLink(ctx, s.x, s.y, dst.x, dst.y, pair[1], pc, 1, null, 0);
          for (var k = 0; k < 3; k++) {
            var u = ((nowT * playingBeat.bpm / 120) + k / 3) % 1;
            var pt = curvePoint(s.x, s.y, dst.x, dst.y, pair[1], u);
            glowDot(ctx, pt.x, pt.y, 2.2, pc, 0.9);
          }
        });
      }
    }

    // Drag preview.
    if (pointerState.isDragging && pointerState.dragSourceId) {
      var dragNode = NODES_BY_ID[pointerState.dragSourceId];
      var hN = pointerState.hoverTargetId ? NODES_BY_ID[pointerState.hoverTargetId] : null;
      neonLink(ctx, dragNode.x, dragNode.y, hN ? hN.x : pointerState.curX, hN ? hN.y : pointerState.curY,
        0.4, dragNode.color, 0.9, [4, 4], -nowT * 30);
    }

    // Ripples: rings of light that grow and fade (0.9 s).
    for (var rp = ripples.length - 1; rp >= 0; rp--) {
      var R = ripples[rp], age = (nowT - R.t0) / 0.9;
      if (age >= 1 || age < 0) { if (age >= 1) ripples.splice(rp, 1); continue; }
      var rn = R.node, rr = (rn.r || 12) * (1 + age * 2.6);
      neonRing(ctx, rn.x, rn.y, rr, rn.color, (1 - age) * 0.7 * R.power);
    }

    drawStrands(ctx);
    drawRings(ctx);

    // Nodes: halo, then a lit "bulb" (bright core, coloured body, darker rim), then label.
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (var ni2 = 0; ni2 < NODES.length; ni2++) {
      var node = NODES[ni2];
      var isActive = (activeNodeId === node.id && playingBeat !== null);
      var isSource = activeFusion && (activeFusion.sourceA === node.id || activeFusion.sourceB === node.id);
      var isDropHover = (pointerState.isDragging && pointerState.hoverTargetId === node.id);
      var isDragSource = (pointerState.isDragging && pointerState.dragSourceId === node.id);
      var energy = isActive ? 0.75 + pulseAmount * 0.5 : (isSource || isDropHover || isDragSource ? 0.7 : 0.42);
      var drawR = node.r + (isActive ? pulseAmount * 2.5 : 0);
      neonNode(ctx, node.x, node.y, drawR, node.color, energy);
      if (isDropHover) neonRing(ctx, node.x, node.y, drawR + 7, "#ffffff", 0.8);

      var fs = node.tier === "centre" ? 13 : (node.tier === "family" ? 12 : (isPortrait ? 10.5 : 11.5));
      ctx.font = (node.tier !== "style" || isActive ? "600 " : "500 ") + fs + "px Geist, system-ui, sans-serif";
      ctx.fillStyle = isActive || isSource || isDropHover ? COLORS.text : COLORS.textMuted;
      ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(5,6,10,0.85)"; ctx.lineJoin = "round";
      if (node.labelAbove) { ctx.textBaseline = "bottom"; ctx.strokeText(node.label, node.x, node.y - drawR - 6); ctx.fillText(node.label, node.x, node.y - drawR - 6); ctx.textBaseline = "top"; }
      else { ctx.strokeText(node.label, node.x, node.y + drawR + 7); ctx.fillText(node.label, node.x, node.y + drawR + 7); }
    }

    // Temporary fused node (Tabla fusion or hybrid): grows in, white rim.
    if (fusedTempNode && playingBeat) {
      var fr = (fusedTempNode.r * fusedTempNode.scale) + pulseAmount * 2.5;
      neonNode(ctx, fusedTempNode.x, fusedTempNode.y, fr, fusedTempNode.color, 0.8 + pulseAmount * 0.4);
      neonRing(ctx, fusedTempNode.x, fusedTempNode.y, fr + 5, "#ffffff", 0.55);
      ctx.font = "600 11.5px Geist, system-ui, sans-serif";
      ctx.fillStyle = COLORS.text; ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(5,6,10,0.85)";
      ctx.strokeText(fusedTempNode.label, fusedTempNode.x, fusedTempNode.y + fr + 8);
      ctx.fillText(fusedTempNode.label, fusedTempNode.x, fusedTempNode.y + fr + 8);
    }

    // Ghost dot under the finger while dragging on empty space.
    if (pointerState.isDragging && pointerState.dragSourceId && !pointerState.hoverTargetId) {
      glowDot(ctx, pointerState.curX, pointerState.curY, 6, NODES_BY_ID[pointerState.dragSourceId].color, 0.9);
    }

    // 9. Label panel & BPM readout.
    drawLabelPanel(ctx, w, h);
  }

  // ---------------------------------------------------------------------------
  // 11. SELF-TESTS (prints checks to console when art.js loads)
  // ---------------------------------------------------------------------------
  function validateStepList(label, arr, errors) {
    for (var i = 0; i < arr.length; i++) {
      var s = arr[i];
      if (!Number.isInteger(s) || s < 1 || s > 32) {
        errors.push(label + " has invalid step: " + s);
      }
    }
  }

  function validateBeatData(beat, errors) {
    if (beat.steps !== 32) {
      errors.push(beat.id + ": steps=" + beat.steps + " (expected 32)");
    }
    var p = beat.parts;
    validateStepList(beat.id + ".kick", p.kick, errors);
    validateStepList(beat.id + ".snare", p.snare, errors);
    validateStepList(beat.id + ".clap", p.clap, errors);
    validateStepList(beat.id + ".hat", p.hat, errors);
    validateStepList(beat.id + ".openHat", p.openHat, errors);
    validateStepList(beat.id + ".crash", p.crash, errors);
    validateStepList(beat.id + ".perc", p.perc, errors);

    for (var bi = 0; bi < p.bass808.length; bi++) {
      var note = p.bass808[bi];
      if (!Number.isInteger(note.step) || note.step < 1 || note.step > 32) {
        errors.push(beat.id + ".bass808[" + bi + "] invalid step: " + note.step);
      }
    }

    var rolls = p.hatRolls || [];
    for (var ri = 0; ri < rolls.length; ri++) {
      var r = rolls[ri];
      if (!Number.isInteger(r.start) || r.start < 1 || r.start > 32) {
        errors.push(beat.id + ".hatRolls[" + ri + "] invalid start: " + r.start);
      }
    }

    var bols = beat.bols || [];
    for (var ti = 0; ti < bols.length; ti++) {
      var b = bols[ti];
      if (!Number.isInteger(b.step) || b.step < 1 || b.step > 32) {
        errors.push(beat.id + ".bols[" + ti + "] invalid step: " + b.step);
      }
    }

    if (beat.silenceSteps) {
      validateStepList(beat.id + ".silenceSteps", beat.silenceSteps, errors);
    }
  }

  function runSelfTests() {
    var errors = [];

    // 1 & 2. Every style has 32 steps and every step number is strictly 1–32.
    for (var i = 0; i < STYLES.length; i++) {
      validateBeatData(STYLES[i], errors);
    }

    // 3. Every link and known fusion points to a real node.
    for (var sl = 0; sl < SOLID_LINKS.length; sl++) {
      var sLink = SOLID_LINKS[sl];
      if (!NODES_BY_ID[sLink.from]) errors.push("Solid link missing node: " + sLink.from);
      if (!NODES_BY_ID[sLink.to]) errors.push("Solid link missing node: " + sLink.to);
    }
    for (var dl = 0; dl < DASHED_LINKS.length; dl++) {
      var dLink = DASHED_LINKS[dl];
      if (!NODES_BY_ID[dLink.from]) errors.push("Dashed link missing node: " + dLink.from);
      if (!NODES_BY_ID[dLink.to]) errors.push("Dashed link missing node: " + dLink.to);
    }
    for (var kf = 0; kf < KNOWN_FUSIONS.length; kf++) {
      var f = KNOWN_FUSIONS[kf];
      if (!NODES_BY_ID[f.a]) errors.push("Known fusion missing node a: " + f.a);
      if (!NODES_BY_ID[f.b]) errors.push("Known fusion missing node b: " + f.b);
      if (!NODES_BY_ID[f.result]) errors.push("Known fusion missing result: " + f.result);
    }

    // 4. Every ordered pair of distinct nodes gives a valid fusion result.
    var pairCount = 0;
    var knownCount = 0;
    var tablaCount = 0;
    var hybridCount = 0;
    for (var a = 0; a < NODES.length; a++) {
      for (var b = 0; b < NODES.length; b++) {
        if (a === b) continue;
        pairCount += 1;
        var res = fuseStyles(NODES[a].id, NODES[b].id);
        if (!res) {
          errors.push("Null fusion result for " + NODES[a].id + " + " + NODES[b].id);
          continue;
        }
        validateBeatData(res, errors);
        if (res.fusionType === "known") knownCount += 1;
        else if (res.fusionType === "tabla") tablaCount += 1;
        else if (res.fusionType === "hybrid") hybridCount += 1;
        else errors.push("Unknown fusionType: " + res.fusionType);
      }
    }

    if (typeof console !== "undefined" && console.log) {
      if (errors.length === 0) {
        console.log("[Beat Map] Self-test PASS — styles checked: " + STYLES.length + " (all steps=32, all step numbers 1–32)");
        console.log("[Beat Map] Links PASS — solid: " + SOLID_LINKS.length + ", dashed: " + DASHED_LINKS.length + ", known fusion rules: " + KNOWN_FUSIONS.length);
        console.log(
          "[Beat Map] Fusion pairs PASS — total: " + pairCount
          + " (known: " + knownCount
          + ", tabla: " + tablaCount
          + ", hybrid: " + hybridCount + ")"
        );
      } else {
        console.error("[Beat Map] Self-test FAIL:", errors);
      }
    }
  }

  runSelfTests();

  // ---------------------------------------------------------------------------
  // 12. PUBLIC INTERFACE
  // ---------------------------------------------------------------------------
  window.ART = {
    setup: function (ctx, w, h) {
      computeLayout(w, h);
    },
    draw: function (ctx, t, w, h) {
      renderFrame(ctx, t, w, h);
    },
    pointer: function (x, y, type) {
      handlePointer(x, y, type);
    },
    onStep: function (callback) {
      stepCallback = (typeof callback === "function") ? callback : null;
    },
    onPlay: function (callback) {
      playCallback = (typeof callback === "function") ? callback : null;
    },
    // [Claude] page passes () => audioCtx.currentTime
    setClock: function (fn) { externalClock = (typeof fn === "function") ? fn : null; },
    // [Claude] for screenshots/tests: play("drill") or play("jerseyclub","drill")
    play: function (idA, idB) {
      if (idB) { var f = fuseStyles(idA, idB); if (f) startBeat(f, { sourceA: idA, sourceB: idB, targetNodeId: f.targetNodeId, fusionType: f.fusionType }); }
      else startBeat(getPlayableStyle(idA), null);
    },
    stop: function () { stopBeat(); },
    // [Claude] switch taal. If a beat is playing, the new taal enters at the next bar line (a
    // multiple of 16 steps), on its sam, so it never starts mid-cycle. Example: switching at
    // step 21 → the new theka starts at step 33, i.e. bar 3, beat 1.
    setTaal: function (id) {
      if (!TAALS[id]) return;
      currentTaal = id;
      tablaBase = playingBeat ? absStep + ((16 - absStep % 16) % 16) : 0;
    },
    getTaal: function () { return currentTaal; }
  };
})();