// art.js — "Dot by Dot" (Genuary 2027, Day 4: Pointillism)
// Also the "Try it" inside the Discover story "Dot by Dot" (Mon 4 Jan 2027).
// Rebuilds one picture out of dots in 4 modes:
//   0: Painter's dots (pure unmixed colours placed side by side; your eye mixes them)
//   1: Halftone (black ink dots on a 45-degree grid, bigger where darker)
//   2: LED board (amber bulbs, each fully on or off, plus optional scrolling "NEXT TRAIN 12:30")
//   3: Pixels (red, green and blue sub-pixel strips, like a screen under a magnifier)
//
// Who did what: shapes, layout, modes and logic drafted with Gemini; area-averaged sampling,
// glow (stacked strokes, no blur), the picture cache, smooth interrupted transitions,
// the page API and testing finished with Claude.
//
// Two ways to use this file:
//   A. Genuary day page: the shared runner calls setup / draw / pointer, and the on-canvas
//      controls (mode buttons, slider, Step back, Train text) are drawn by this file.
//   B. Story page: the page calls ART.config({ controls: false }) and uses its own HTML buttons,
//      which call ART.set({ mode: 2 }) etc. Then the canvas shows only the picture.

(function () {
  // =========================================================================
  // 1. SETTINGS AND COLOURS
  // =========================================================================

  // The picture is sampled once into a hidden 120 x 120 grid. Each frame reads from this
  // small grid instead of the photo, which keeps phones fast.
  var GRID_SIZE = 120;

  // How long the smooth morph lasts when switching modes (seconds).
  var TRANSITION_DURATION = 0.6;

  // "Dot size" slider range: dots across the picture.
  // Example: 14 dots across = big chunky dots; 84 across = tiny dots and the picture appears.
  var MIN_DOTS = 14;
  var MAX_DOTS = 84;

  // How small the picture gets when you "Step back" (0.34 = a third of its size).
  var STEP_BACK_ZOOM = 0.34;

  var COLORS = {
    bg: "#05060A",
    panelBg: "#0d0f18",
    panelBorder: "#25293e",
    text: "#eef1ff",
    textMuted: "#959cb8",
    violet: "#6a5cff",
    blue: "#3fa9ff",
    pink: "#ff4fd8"
  };

  // Each mode has its own "surface" behind the dots: canvas for paint, newsprint for ink,
  // a dark board for LEDs, a black screen for pixels.
  var MODES = [
    { name: "Painter's", shortName: "Painter", bg: [243, 238, 227] }, // warm canvas
    { name: "Halftone",  shortName: "Halftone", bg: [235, 229, 216] }, // newsprint paper
    { name: "LED board", shortName: "LED",      bg: [10, 11, 16] },    // dark train board
    { name: "Pixels",    shortName: "Pixels",   bg: [5, 6, 10] }       // black screen
  ];

  // 8 pure, unmixed paint colours for Painter's dots.
  // Index = (redOn * 4) + (greenOn * 2) + blueOn. Example: red on, green on, blue off = 6 = yellow.
  var PAINTER_PALETTE = [
    [22, 24, 38],     // 0: deep black-indigo
    [36, 86, 224],    // 1: ultramarine blue
    [38, 186, 84],    // 2: viridian green
    [34, 192, 222],   // 3: cerulean cyan
    [234, 52, 46],    // 4: cadmium red
    [222, 54, 162],   // 5: rose magenta
    [248, 216, 40],   // 6: cadmium yellow
    [250, 246, 236]   // 7: titanium white
  ];
  var PAINTER_CSS = PAINTER_PALETTE.map(function (c) {
    return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
  });

  // 4x4 Bayer pattern: spreads the pure colours evenly over neighbouring dots, so an orange sky
  // becomes red dots and yellow dots side by side (about half and half), never an orange dot.
  var BAYER_4X4 = [
     0 / 16,  8 / 16,  2 / 16, 10 / 16,
    12 / 16,  4 / 16, 14 / 16,  6 / 16,
     3 / 16, 11 / 16,  1 / 16,  9 / 16,
    15 / 16,  7 / 16, 13 / 16,  5 / 16
  ].map(function (v) { return v + 1 / 32; }); // centre each step (so pure black stays black, pure white stays white)

  // 5 x 7 dot-matrix font for the scrolling LED message (each "1" is a lit bulb).
  var LED_MESSAGE = "NEXT TRAIN 12:30   ";
  var LED_FONT = {
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
  };

  var HALFTONE_INK = [17, 18, 22];
  var LED_ON_RGB = [255, 170, 0];
  var LED_OFF_RGB = [36, 26, 14];
  var LED_THRESHOLD = 0.39;   // brightness above this = bulb ON

  var REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  // =========================================================================
  // 2. APP STATE (WHAT CHANGES WHILE THE USER PLAYS)
  // =========================================================================

  var state = {
    gridPixels: null,      // RGBA bytes of the 120 x 120 sampled picture
    imageVersion: 0,       // goes up by 1 whenever a new picture is loaded
    usingPhoto: false,
    sampleCanvas: null,
    sampleCtx: null,

    fromMode: 0,
    toMode: 0,
    transitionTime: TRANSITION_DURATION,  // starts "finished"

    dotSlider: 0.48,       // 0 = big dots, 1 = tiny dots
    draggingSlider: false,

    steppedBack: false,
    zoom: 1.0,

    showLedText: false,
    lastT: null,
    scrollClock: 0,

    controls: true,        // draw on-canvas controls (Genuary page). Story page turns this off.
    layout: null,
    lastW: 0,
    lastH: 0,
    ctx: null,             // remembered so we can redraw once after a tap when motion is reduced

    // Cache: the finished picture is kept in a hidden canvas and simply copied each frame,
    // until something changes (mode, dot size, picture, LED scroll...). Example: 84 x 84 pixel
    // mode = about 28,000 rectangles; with the cache we draw them once, not 60 times a second.
    cacheCanvas: null,
    cacheKey: "",
    avgKey: "",
    avg: null              // averaged colour of each dot cell (see section 4)
  };

  var onchange = null;     // the story page can listen for changes to keep its buttons in sync

  // =========================================================================
  // 3. SMALL MATH HELPERS
  // =========================================================================

  function lerp(a, b, p) { return a + (b - a) * p; }
  function clamp(val, min, max) { return val < min ? min : val > max ? max : val; }

  // Smooth S-curve: slow start, fast middle, slow end.
  function easeInOut(p) {
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  }

  // Repeatable pseudo-random number (0 to 1) from a grid position, so Painter's dots get a
  // slight hand-placed wobble that stays the same every frame (no flicker).
  function dotHash(ix, iy, salt) {
    var n = Math.sin(ix * 127.1 + iy * 311.7 + salt * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  function hitRect(x, y, rect) {
    return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }

  // Slider position -> dots across. A gentle curve gives more control over the big dots.
  // Example: slider 0 -> 14, slider 0.48 -> 40, slider 1 -> 84.
  function dotsFromSlider(s) {
    return Math.round(MIN_DOTS + Math.pow(s, 1.35) * (MAX_DOTS - MIN_DOTS));
  }

  // Brightness 0..1 from red, green, blue (green counts most because our eyes see it best).
  // Example: pure red (255,0,0) -> 0.30; white -> 1.0.
  function luminance(r, g, b) { return (0.299 * r + 0.587 * g + 0.114 * b) / 255; }

  // Halftone: dot AREA = darkness x cell area.
  // Area of a circle = pi x r x r, so r = cell x sqrt(darkness / pi).
  // Example: a pixel at 25% brightness is 75% dark -> r = 10 x sqrt(0.75 / 3.14) = 4.9 px in a 10 px cell,
  // and the dot covers about 75% of its cell. Capped at 0.62 so the darkest dots just touch and merge.
  function halftoneRadius(brightness, cellSize) {
    var darkness = clamp(1 - brightness, 0, 1);
    var r = cellSize * Math.sqrt(darkness / Math.PI);
    return Math.min(r, cellSize * 0.62);
  }

  function painterPaletteIndex(r, g, b, ix, iy) {
    var bx = ((ix % 4) + 4) % 4;
    var by = ((iy % 4) + 4) % 4;
    var threshold = BAYER_4X4[by * 4 + bx];
    var pr = r / 255 > threshold ? 1 : 0;
    var pg = g / 255 > threshold ? 1 : 0;
    var pb = b / 255 > threshold ? 1 : 0;
    return (pr << 2) | (pg << 1) | pb;
  }

  // Is the LED at column ix, row iy part of the scrolling text strip?
  // Returns -1 (outside the strip), 0 (strip background = OFF) or 1 (letter dot = ON).
  function sampleLedText(ix, iy, cols) {
    if (!state.showLedText) return -1;
    var scale = Math.max(1, Math.round(cols / 28));  // bigger letters when there are many LEDs
    var textRows = 7 * scale;
    var padRows = scale;
    var bandHeight = textRows + padRows * 2;
    var bandTop = Math.floor(cols * 0.54 - bandHeight * 0.5);
    if (iy < bandTop || iy >= bandTop + bandHeight) return -1;

    var localRow = iy - bandTop - padRows;
    if (localRow < 0 || localRow >= textRows) return 0;

    var fontRow = Math.floor(localRow / scale);
    var scrollCols = Math.floor(state.scrollClock * 11);       // 11 LED columns per second
    var totalCharCols = LED_MESSAGE.length * 6;                // 5 columns + 1 gap per letter
    var fontCol = Math.floor(ix / scale) + scrollCols;
    var wrappedCol = ((fontCol % totalCharCols) + totalCharCols) % totalCharCols;
    var charIndex = Math.floor(wrappedCol / 6);
    var colInChar = wrappedCol % 6;
    if (colInChar === 5) return 0;
    var glyph = LED_FONT[LED_MESSAGE.charAt(charIndex)] || LED_FONT[" "];
    return glyph[fontRow].charAt(colInChar) === "1" ? 1 : 0;
  }

  // =========================================================================
  // 4. PICTURE SAMPLING AND THE DEFAULT MUMBAI SUNSET
  // =========================================================================

  function ensureSampleCanvas() {
    if (!state.sampleCanvas) {
      state.sampleCanvas = document.createElement("canvas");
      state.sampleCanvas.width = GRID_SIZE;
      state.sampleCanvas.height = GRID_SIZE;
      state.sampleCtx = state.sampleCanvas.getContext("2d", { willReadFrequently: true });
    }
  }

  function captureGridPixels() {
    state.gridPixels = state.sampleCtx.getImageData(0, 0, GRID_SIZE, GRID_SIZE).data;
    state.imageVersion++;
    state.cacheKey = "";
  }

  // The default picture, painted in code: twilight sky, setting sun, cloud bands, a skyline of
  // plain blocks (no real buildings), evening sea and the sun's reflection.
  function buildDefaultScene() {
    ensureSampleCanvas();
    var c = state.sampleCtx;
    var s = GRID_SIZE;
    var horizonY = Math.round(s * 0.58);

    var skyGrad = c.createLinearGradient(0, 0, 0, horizonY);
    skyGrad.addColorStop(0.0, "#151946");
    skyGrad.addColorStop(0.32, "#5b2a78");
    skyGrad.addColorStop(0.66, "#e85c38");
    skyGrad.addColorStop(1.0, "#ffd45c");
    c.fillStyle = skyGrad;
    c.fillRect(0, 0, s, horizonY);

    c.fillStyle = "#c94c5b";
    c.fillRect(Math.round(s * 0.08), Math.round(s * 0.22), Math.round(s * 0.34), 4);
    c.fillRect(Math.round(s * 0.58), Math.round(s * 0.16), Math.round(s * 0.30), 4);
    c.fillStyle = "#f28e4b";
    c.fillRect(Math.round(s * 0.50), Math.round(s * 0.34), Math.round(s * 0.40), 4);
    c.fillRect(Math.round(s * 0.04), Math.round(s * 0.38), Math.round(s * 0.24), 3);

    var sunX = Math.round(s * 0.42);
    var sunY = Math.round(s * 0.49);
    var sunR = Math.round(s * 0.145);
    c.fillStyle = "#ffec8a";
    c.beginPath(); c.arc(sunX, sunY, sunR + 3, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff9d6";
    c.beginPath(); c.arc(sunX, sunY, sunR, 0, Math.PI * 2); c.fill();

    var seaGrad = c.createLinearGradient(0, horizonY, 0, s);
    seaGrad.addColorStop(0.0, "#3a2b52");
    seaGrad.addColorStop(0.35, "#1b2042");
    seaGrad.addColorStop(1.0, "#0a1228");
    c.fillStyle = seaGrad;
    c.fillRect(0, horizonY, s, s - horizonY);

    for (var y = horizonY + 1; y < s - 3; y += 3) {
      var depth = (y - horizonY) / (s - horizonY);
      var width = Math.max(4, Math.round((1 - depth * 0.55) * s * 0.26));
      var wobble = Math.round(Math.sin(y * 0.7) * 3);
      c.fillStyle = depth < 0.35 ? "#ffdf6b" : depth < 0.7 ? "#f2873d" : "#c74c44";
      c.fillRect(sunX - Math.floor(width / 2) + wobble, y, width, 2);
    }

    c.fillStyle = "#0b0c16";
    var blocks = [
      [0.00, 0.08, 0.16], [0.07, 0.06, 0.11],
      [0.64, 0.05, 0.09], [0.69, 0.06, 0.17], [0.75, 0.07, 0.27],
      [0.82, 0.05, 0.15], [0.87, 0.06, 0.22], [0.93, 0.07, 0.18]
    ];
    for (var i = 0; i < blocks.length; i++) {
      var bx = Math.round(blocks[i][0] * s);
      var bw = Math.ceil(blocks[i][1] * s);
      var bh = Math.round(blocks[i][2] * s);
      c.fillRect(bx, horizonY - bh + 2, bw, bh);
    }

    c.fillStyle = "#090a12";
    c.beginPath();
    c.moveTo(Math.round(s * 0.62), s);
    c.lineTo(s, Math.round(s * 0.84));
    c.lineTo(s, s);
    c.closePath();
    c.fill();

    state.usingPhoto = false;
    captureGridPixels();
  }

  // A visitor's photo, squeezed into the 120 x 120 grid. It never leaves the device:
  // it is drawn into a hidden canvas in this browser tab, and nothing is uploaded.
  // A centre square crop keeps it from looking stretched.
  function sampleUserImage(img) {
    if (!img) return;
    var iw = img.naturalWidth || img.width;
    var ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    ensureSampleCanvas();
    var c = state.sampleCtx;
    var side = Math.min(iw, ih);
    c.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
    c.fillStyle = "#000";
    c.fillRect(0, 0, GRID_SIZE, GRID_SIZE);        // transparent PNGs become black, not see-through
    c.imageSmoothingQuality = "high";
    c.drawImage(img, (iw - side) / 2, (ih - side) / 2, side, side, 0, 0, GRID_SIZE, GRID_SIZE);
    state.usingPhoto = true;
    captureGridPixels();
  }

  // Average colour of each dot cell (new, Claude).
  // Gemini's version read ONE grid pixel per dot. With 14 big dots, one dot covers about
  // 8 x 8 = 64 grid pixels, so reading just one can miss the sun or catch a single bright stripe.
  // Now each dot uses the average of all the grid pixels under it, the way a real halftone
  // screen or camera sensor gathers all the light that falls on it.
  // Example: a cell half black (0) and half white (255) -> grey 128 -> a half-size halftone dot.
  function ensureAverages(cols) {
    var key = cols + ":" + state.imageVersion;
    if (state.avgKey === key) return;
    var out = new Uint8ClampedArray(cols * cols * 3);
    var px = state.gridPixels;
    for (var cy = 0; cy < cols; cy++) {
      var y0 = Math.floor(cy * GRID_SIZE / cols), y1 = Math.max(y0 + 1, Math.floor((cy + 1) * GRID_SIZE / cols));
      for (var cx = 0; cx < cols; cx++) {
        var x0 = Math.floor(cx * GRID_SIZE / cols), x1 = Math.max(x0 + 1, Math.floor((cx + 1) * GRID_SIZE / cols));
        var r = 0, g = 0, b = 0, n = 0;
        for (var y = y0; y < y1; y++) {
          var row = y * GRID_SIZE;
          for (var x = x0; x < x1; x++) {
            var idx = (row + x) * 4;
            r += px[idx]; g += px[idx + 1]; b += px[idx + 2]; n++;
          }
        }
        var o = (cy * cols + cx) * 3;
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
      }
    }
    state.avg = out;
    state.avgCols = cols;
    state.avgKey = key;
  }

  // Colour at normalized position (u, v) (0..1 across, 0..1 down), from the averaged cells.
  function readGridColor(u, v, out) {
    var cols = state.avgCols;
    var cx = clamp(Math.floor(u * cols), 0, cols - 1);
    var cy = clamp(Math.floor(v * cols), 0, cols - 1);
    var o = (cy * cols + cx) * 3;
    out[0] = state.avg[o];
    out[1] = state.avg[o + 1];
    out[2] = state.avg[o + 2];
  }

  // =========================================================================
  // 5. RESPONSIVE LAYOUT (PHONE VERTICAL / LAPTOP SIDE-BY-SIDE)
  // =========================================================================

  function computeLayout(w, h) {
    // Story page: no on-canvas controls, the picture fills the canvas (a square, centred).
    if (!state.controls) {
      var sz = Math.floor(Math.min(w, h));
      return { isPortrait: true, artArea: { x: Math.floor((w - sz) / 2), y: Math.floor((h - sz) / 2), size: sz }, panel: null, modeButtons: [] };
    }

    var isPortrait = w < h || w < 700;
    var pad = Math.max(12, Math.floor(Math.min(w, h) * 0.028));
    var artArea, panel;

    if (isPortrait) {
      var compactButtons = w < 410;
      var panelH = compactButtons ? 210 : 178;
      panelH = Math.min(panelH, Math.floor(h * 0.42));
      var availW = w - pad * 2;
      var availH = h - panelH - pad * 3;
      var frameSize = Math.max(96, Math.floor(Math.min(availW, availH)));
      artArea = {
        x: Math.floor((w - frameSize) / 2),
        y: Math.floor(pad + (availH - frameSize) / 2),
        size: frameSize
      };
      var panelW = Math.min(w - pad * 2, 460);
      panel = { x: Math.floor((w - panelW) / 2), y: h - panelH - pad, w: panelW, h: panelH };
    } else {
      var sideW = clamp(Math.floor(w * 0.29), 235, 310);
      var gap = Math.max(18, Math.floor(w * 0.025));
      var availW2 = w - sideW - gap - pad * 2;
      var availH2 = h - pad * 2;
      var frameSize2 = Math.max(140, Math.floor(Math.min(availW2, availH2)));
      var totalW = frameSize2 + gap + sideW;
      var startX = Math.floor((w - totalW) / 2);
      artArea = { x: startX, y: Math.floor((h - frameSize2) / 2), size: frameSize2 };
      var sideH = Math.max(Math.min(frameSize2, 390), 290);
      panel = {
        x: startX + frameSize2 + gap,
        y: Math.floor((h - Math.min(sideH, h - pad * 2)) / 2),
        w: sideW,
        h: Math.min(sideH, h - pad * 2)
      };
    }

    var innerPad = 12;
    var ix = panel.x + innerPad;
    var iw = panel.w - innerPad * 2;
    var modeButtons = [];
    var sliderRect, stepBackBtn, ledTextBtn;

    if (isPortrait) {
      var useTwoRows = panel.w < 380;
      var gapB = 8;
      var btnH = useTwoRows ? 34 : 38;
      var curY = panel.y + innerPad;
      if (useTwoRows) {
        var bw2 = (iw - gapB) / 2;
        for (var i = 0; i < 4; i++) {
          modeButtons.push({ x: ix + (i % 2) * (bw2 + gapB), y: curY + Math.floor(i / 2) * (btnH + gapB), w: bw2, h: btnH });
        }
        curY += btnH * 2 + gapB + 14;
      } else {
        var bw4 = (iw - gapB * 3) / 4;
        for (var j = 0; j < 4; j++) modeButtons.push({ x: ix + j * (bw4 + gapB), y: curY, w: bw4, h: btnH });
        curY += btnH + 14;
      }
      var actionH = 38;
      var actionY = panel.y + panel.h - innerPad - actionH;
      var sliderCenterY = curY + Math.floor((actionY - curY) * 0.52);
      sliderRect = { x: ix, y: sliderCenterY - 18, w: iw, h: 36, trackY: sliderCenterY + 4 };
      var halfW = (iw - gapB) / 2;
      stepBackBtn = { x: ix, y: actionY, w: halfW, h: actionH };
      ledTextBtn = { x: ix + halfW + gapB, y: actionY, w: halfW, h: actionH };
    } else {
      var y = panel.y + 18 + 24;   // room for the header line
      var gapV = 8;
      var mBtnH = 36;
      for (var k = 0; k < 4; k++) modeButtons.push({ x: ix, y: y + k * (mBtnH + gapV), w: iw, h: mBtnH });
      y += 4 * (mBtnH + gapV) + 14;
      sliderRect = { x: ix, y: y, w: iw, h: 42, trackY: y + 26 };
      y += 54;
      var aBtnH = 38;
      var bottomSpace = panel.y + panel.h - innerPad - y;
      if (bottomSpace >= aBtnH * 2 + gapV) {
        stepBackBtn = { x: ix, y: y, w: iw, h: aBtnH };
        ledTextBtn = { x: ix, y: y + aBtnH + gapV, w: iw, h: aBtnH };
      } else {
        var splitW = (iw - gapV) / 2;
        stepBackBtn = { x: ix, y: y, w: splitW, h: aBtnH };
        ledTextBtn = { x: ix + splitW + gapV, y: y, w: splitW, h: aBtnH };
      }
    }

    return {
      isPortrait: isPortrait, artArea: artArea, panel: panel, modeButtons: modeButtons,
      slider: sliderRect, stepBackBtn: stepBackBtn, ledTextBtn: ledTextBtn
    };
  }

  // =========================================================================
  // 6. DRAWING THE DOTS (ALL 4 MODES + THE 0.6 s MORPH)
  // =========================================================================

  var tempRGB = [0, 0, 0];
  var tempDotA = [0, 0, 0, 0]; // [radius, r, g, b]
  var tempDotB = [0, 0, 0, 0];
  var TWO_PI = Math.PI * 2;

  // [radius, r, g, b] of one round dot in mode 0, 1 or 2.
  function computeSingleDotMode(mode, ix, iy, r, g, b, cellSize, cols, out) {
    if (mode === 0) {
      var col = PAINTER_PALETTE[painterPaletteIndex(r, g, b, ix, iy)];
      out[0] = cellSize * (0.52 + dotHash(ix, iy, 3) * 0.12);
      out[1] = col[0]; out[2] = col[1]; out[3] = col[2];
    } else if (mode === 1) {
      out[0] = halftoneRadius(luminance(r, g, b), cellSize);
      out[1] = HALFTONE_INK[0]; out[2] = HALFTONE_INK[1]; out[3] = HALFTONE_INK[2];
    } else {
      var textBit = sampleLedText(ix, iy, cols);
      var isOn = textBit !== -1 ? textBit === 1 : luminance(r, g, b) >= LED_THRESHOLD;
      var ledCol = isOn ? LED_ON_RGB : LED_OFF_RGB;
      out[0] = cellSize * 0.37;
      out[1] = ledCol[0]; out[2] = ledCol[1]; out[3] = ledCol[2];
    }
  }

  // --- Mode 0: Painter's dots. Grouped into 8 buckets (one per paint colour), so the canvas
  // fills only 8 times. Paint does not glow, so no glow here on purpose.
  var painterBuckets = [[], [], [], [], [], [], [], []];
  function drawPainterSteady(ctx, left, top, size, cols) {
    var cellSize = size / cols, i;
    for (i = 0; i < 8; i++) painterBuckets[i].length = 0;
    for (var iy = 0; iy < cols; iy++) {
      var v = (iy + 0.5) / cols, baseY = top + v * size;
      for (var ix = 0; ix < cols; ix++) {
        var u = (ix + 0.5) / cols, baseX = left + u * size;
        readGridColor(u, v, tempRGB);
        var pIdx = painterPaletteIndex(tempRGB[0], tempRGB[1], tempRGB[2], ix, iy);
        var jx = (dotHash(ix, iy, 1) - 0.5) * 0.32 * cellSize;   // hand-placed wobble, up to 16% of a cell
        var jy = (dotHash(ix, iy, 2) - 0.5) * 0.32 * cellSize;
        painterBuckets[pIdx].push(baseX + jx, baseY + jy, cellSize * (0.52 + dotHash(ix, iy, 3) * 0.12));   // dabs overlap a little, like paint; little bare canvas shows
      }
    }
    for (i = 0; i < 8; i++) {
      var pts = painterBuckets[i];
      if (!pts.length) continue;
      ctx.fillStyle = PAINTER_CSS[i];
      ctx.beginPath();
      for (var p = 0; p < pts.length; p += 3) {
        ctx.moveTo(pts[p] + pts[p + 2], pts[p + 1]);
        ctx.arc(pts[p], pts[p + 1], pts[p + 2], 0, TWO_PI);
      }
      ctx.fill();
    }
  }

  // --- Mode 1: Halftone at 45 degrees. All ink dots in one path. Ink doesn't glow either.
  function drawHalftoneSteady(ctx, left, top, size, cols) {
    var cellSize = size / cols;
    var halfGrid = (cols - 1) * 0.5;
    var pad = Math.ceil(cols * 0.25);   // extra dots so the corners of the turned grid stay filled
    var cosA = Math.SQRT1_2, sinA = Math.SQRT1_2;
    ctx.fillStyle = "rgb(17,18,22)";
    ctx.beginPath();
    for (var iy = -pad; iy < cols + pad; iy++) {
      var dy = (iy - halfGrid) / cols;
      for (var ix = -pad; ix < cols + pad; ix++) {
        var dx = (ix - halfGrid) / cols;
        // Turn the grid point 45 degrees around the centre of the picture.
        var u = 0.5 + (dx * cosA - dy * sinA);
        var v = 0.5 + (dx * sinA + dy * cosA);
        if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) continue;
        readGridColor(u, v, tempRGB);
        var radius = halftoneRadius(luminance(tempRGB[0], tempRGB[1], tempRGB[2]), cellSize);
        if (radius < 0.35) continue;
        var x = left + u * size, y = top + v * size;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, TWO_PI);
      }
    }
    ctx.fill();
  }

  // --- Mode 2: LED board, with glow (Claude).
  // Glow = stacked strokes: every lit bulb is drawn 3 times on top of itself,
  // wide and faint, then medium, then the small bright bulb, with a hot white-yellow centre.
  // Example for a 10 px bulb: halo 22 px at 9% opacity, 15 px at 20%, bulb 10 px, centre 4 px.
  // The halos are added with "lighter" (light adds up like real light), so two lit neighbours
  // make a brighter glow between them. No shadowBlur, so it stays fast on phones.
  function drawLedSteady(ctx, left, top, size, cols) {
    var cellSize = size / cols;
    var radius = cellSize * 0.37;
    var on = [];
    ctx.fillStyle = "rgb(36,26,14)";        // pass 1: all the unlit bulbs
    ctx.beginPath();
    for (var iy = 0; iy < cols; iy++) {
      var v = (iy + 0.5) / cols, y = top + v * size;
      for (var ix = 0; ix < cols; ix++) {
        var u = (ix + 0.5) / cols, x = left + u * size;
        var textBit = sampleLedText(ix, iy, cols), isOn;
        if (textBit !== -1) isOn = textBit === 1;
        else { readGridColor(u, v, tempRGB); isOn = luminance(tempRGB[0], tempRGB[1], tempRGB[2]) >= LED_THRESHOLD; }
        if (isOn) on.push(x, y);
        else { ctx.moveTo(x + radius, y); ctx.arc(x, y, radius, 0, TWO_PI); }
      }
    }
    ctx.fill();
    // passes 2-5: lit bulbs, glow first, bulb on top
    var layers = [
      { r: 2.2, style: "rgba(255,150,0,0.09)", add: true },
      { r: 1.5, style: "rgba(255,165,20,0.20)", add: true },
      { r: 1.0, style: "rgb(255,170,0)", add: false },
      { r: 0.42, style: "rgba(255,236,170,0.95)", add: false }
    ];
    for (var L = 0; L < layers.length; L++) {
      var rr = radius * layers[L].r;
      ctx.globalCompositeOperation = layers[L].add ? "lighter" : "source-over";
      ctx.fillStyle = layers[L].style;
      ctx.beginPath();
      for (var p = 0; p < on.length; p += 2) {
        ctx.moveTo(on[p] + rr, on[p + 1]);
        ctx.arc(on[p], on[p + 1], rr, 0, TWO_PI);
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // --- Mode 3: RGB sub-pixels, with screen glow (Claude).
  // Each cell = a red, a green and a blue strip, each only as bright as that part of the colour.
  // Example: orange (240, 140, 30) -> red strip bright, green strip half, blue strip almost dark.
  // Glow: one soft, slightly bigger square of the cell's mixed colour is ADDED under the strips
  // ("lighter"), like the light bleeding between real sub-pixels.
  function pixelGeometry(cellSize) {
    var outerGap = cellSize >= 7 ? Math.max(1, cellSize * 0.1) : 0;
    var innerGap = cellSize >= 10 ? 1 : 0;
    var innerW = Math.max(1, cellSize - outerGap);
    return {
      outerGap: outerGap, innerGap: innerGap,
      stripW: Math.max(0.7, (innerW - innerGap * 2) / 3),
      stripH: Math.max(1, cellSize - outerGap)
    };
  }
  function drawPixelsSteady(ctx, left, top, size, cols) {
    var cellSize = size / cols, G = pixelGeometry(cellSize);
    var halo = cellSize * 0.28, iy, ix, u, v;
    // glow pass
    ctx.globalCompositeOperation = "lighter";
    for (iy = 0; iy < cols; iy++) {
      v = (iy + 0.5) / cols;
      for (ix = 0; ix < cols; ix++) {
        u = (ix + 0.5) / cols;
        readGridColor(u, v, tempRGB);
        if (tempRGB[0] + tempRGB[1] + tempRGB[2] < 40) continue;
        ctx.fillStyle = "rgba(" + tempRGB[0] + "," + tempRGB[1] + "," + tempRGB[2] + ",0.16)";
        ctx.fillRect(left + ix * cellSize - halo, top + iy * cellSize - halo, cellSize + halo * 2, cellSize + halo * 2);
      }
    }
    ctx.globalCompositeOperation = "source-over";
    // strips
    for (iy = 0; iy < cols; iy++) {
      v = (iy + 0.5) / cols;
      var cellTop = top + iy * cellSize + G.outerGap * 0.5;
      for (ix = 0; ix < cols; ix++) {
        u = (ix + 0.5) / cols;
        var cellLeft = left + ix * cellSize + G.outerGap * 0.5;
        readGridColor(u, v, tempRGB);
        var r = tempRGB[0], g = tempRGB[1], b = tempRGB[2];
        if (r > 4) { ctx.fillStyle = "rgb(" + r + ",0,0)"; ctx.fillRect(cellLeft, cellTop, G.stripW, G.stripH); }
        if (g > 4) { ctx.fillStyle = "rgb(0," + g + ",0)"; ctx.fillRect(cellLeft + G.stripW + G.innerGap, cellTop, G.stripW, G.stripH); }
        if (b > 4) { ctx.fillStyle = "rgb(0,0," + b + ")"; ctx.fillRect(cellLeft + (G.stripW + G.innerGap) * 2, cellTop, G.stripW, G.stripH); }
      }
    }
  }

  // --- The 0.6 s morph between any two modes.
  // Dots turn (to or from Halftone's 45 degrees), slide, resize, change colour, or split into
  // 3 RGB strips. Example, Painter -> Halftone at the halfway point: the grid has turned 22.5
  // degrees, each dot is halfway between its paint colour and black ink, halfway between sizes.
  function drawTransition(ctx, left, top, size, cols, fromMode, toMode, ease) {
    var cellSize = size / cols;
    var halfGrid = (cols - 1) * 0.5;
    var angle = lerp(fromMode === 1 ? Math.PI / 4 : 0, toMode === 1 ? Math.PI / 4 : 0, ease);
    var cosA = Math.cos(angle), sinA = Math.sin(angle);
    var pad = Math.abs(angle) > 0.001 ? Math.ceil(cols * 0.25) : 0;
    var jitterAmt = (fromMode === 0 ? 1 - ease : 0) + (toMode === 0 ? ease : 0);
    var pixelMix = (fromMode === 3 ? 1 - ease : 0) + (toMode === 3 ? ease : 0);
    var G = pixelGeometry(cellSize);
    var stripOffset = G.stripW + G.innerGap;

    for (var iy = -pad; iy < cols + pad; iy++) {
      var dy = (iy - halfGrid) / cols;
      for (var ix = -pad; ix < cols + pad; ix++) {
        var dx = (ix - halfGrid) / cols;
        var u = 0.5 + (dx * cosA - dy * sinA);
        var v = 0.5 + (dx * sinA + dy * cosA);
        if (u < -0.02 || u > 1.02 || v < -0.02 || v > 1.02) continue;
        readGridColor(u, v, tempRGB);
        var r = tempRGB[0], g = tempRGB[1], b = tempRGB[2];
        var x = left + u * size, y = top + v * size;
        if (jitterAmt > 0.001) {
          x += (dotHash(ix, iy, 1) - 0.5) * 0.32 * cellSize * jitterAmt;
          y += (dotHash(ix, iy, 2) - 0.5) * 0.32 * cellSize * jitterAmt;
        }
        if (pixelMix <= 0.001) {
          computeSingleDotMode(fromMode, ix, iy, r, g, b, cellSize, cols, tempDotA);
          computeSingleDotMode(toMode, ix, iy, r, g, b, cellSize, cols, tempDotB);
          var rad = lerp(tempDotA[0], tempDotB[0], ease);
          if (rad < 0.35) continue;
          ctx.fillStyle = "rgb(" + Math.round(lerp(tempDotA[1], tempDotB[1], ease)) + "," +
            Math.round(lerp(tempDotA[2], tempDotB[2], ease)) + "," + Math.round(lerp(tempDotA[3], tempDotB[3], ease)) + ")";
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, TWO_PI);
          ctx.fill();
        } else {
          var otherMode = fromMode === 3 ? toMode : fromMode;
          computeSingleDotMode(otherMode, ix, iy, r, g, b, cellSize, cols, tempDotA);
          var startDiam = Math.max(0.5, tempDotA[0] * 1.75);
          var wStrip = lerp(startDiam, G.stripW, pixelMix);
          var hStrip = lerp(startDiam, G.stripH, pixelMix);
          var spread = stripOffset * pixelMix;
          ctx.fillStyle = "rgb(" + Math.round(lerp(tempDotA[1], r, pixelMix)) + "," + Math.round(tempDotA[2] * (1 - pixelMix)) + "," + Math.round(tempDotA[3] * (1 - pixelMix)) + ")";
          ctx.fillRect(x - spread - wStrip * 0.5, y - hStrip * 0.5, wStrip, hStrip);
          ctx.fillStyle = "rgb(" + Math.round(tempDotA[1] * (1 - pixelMix)) + "," + Math.round(lerp(tempDotA[2], g, pixelMix)) + "," + Math.round(tempDotA[3] * (1 - pixelMix)) + ")";
          ctx.fillRect(x - wStrip * 0.5, y - hStrip * 0.5, wStrip, hStrip);
          ctx.fillStyle = "rgb(" + Math.round(tempDotA[1] * (1 - pixelMix)) + "," + Math.round(tempDotA[2] * (1 - pixelMix)) + "," + Math.round(lerp(tempDotA[3], b, pixelMix)) + ")";
          ctx.fillRect(x + spread - wStrip * 0.5, y - hStrip * 0.5, wStrip, hStrip);
        }
      }
    }
  }

  // Draws the background of the current mode plus its dots, into any canvas.
  function paintPicture(ctx, left, top, size, cols, rawP, ease) {
    var bgA = MODES[state.fromMode].bg, bgT = MODES[state.toMode].bg;
    ctx.fillStyle = "rgb(" + Math.round(lerp(bgA[0], bgT[0], ease)) + "," +
      Math.round(lerp(bgA[1], bgT[1], ease)) + "," + Math.round(lerp(bgA[2], bgT[2], ease)) + ")";
    ctx.fillRect(left, top, size, size);
    if (rawP >= 1) {
      if (state.toMode === 0) drawPainterSteady(ctx, left, top, size, cols);
      else if (state.toMode === 1) drawHalftoneSteady(ctx, left, top, size, cols);
      else if (state.toMode === 2) drawLedSteady(ctx, left, top, size, cols);
      else drawPixelsSteady(ctx, left, top, size, cols);
    } else {
      drawTransition(ctx, left, top, size, cols, state.fromMode, state.toMode, ease);
    }
  }

  // Neon frame: stacked strokes (wide faint, medium, thin bright), no blur.
  function neonRect(ctx, x, y, w, h, color, widths, alphas) {
    for (var i = 0; i < widths.length; i++) {
      ctx.globalAlpha = alphas[i];
      ctx.strokeStyle = color;
      ctx.lineWidth = widths[i];
      ctx.strokeRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
  }

  function drawPicture(ctx, artArea) {
    var cols = dotsFromSlider(state.dotSlider);
    ensureAverages(cols);
    var rawP = clamp(state.transitionTime / TRANSITION_DURATION, 0, 1);
    var ease = easeInOut(rawP);

    var drawnSize = artArea.size * state.zoom;
    var left = artArea.x + (artArea.size - drawnSize) * 0.5;
    var top = artArea.y + (artArea.size - drawnSize) * 0.5;

    if (state.zoom < 0.98) {   // dashed outline: where the close-up picture was
      ctx.save();
      ctx.strokeStyle = COLORS.panelBorder;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(artArea.x + 0.5, artArea.y + 0.5, artArea.size - 1, artArea.size - 1);
      ctx.restore();
    }

    // Cached picture (Claude): when nothing is moving, draw once into a hidden canvas and copy it.
    var settled = rawP >= 1 && Math.abs(state.zoom - (state.steppedBack ? STEP_BACK_ZOOM : 1)) < 0.002;
    var dpr = (ctx.getTransform && ctx.getTransform().a) || 1;
    if (settled) {
      var px = Math.max(1, Math.round(drawnSize * dpr));
      var ledStep = state.toMode === 2 && state.showLedText ? Math.floor(state.scrollClock * 11) : 0;
      var key = [state.toMode, cols, px, state.imageVersion, state.showLedText ? 1 : 0, ledStep].join("|");
      if (!state.cacheCanvas) state.cacheCanvas = document.createElement("canvas");
      var cc = state.cacheCanvas;
      if (key !== state.cacheKey) {
        if (cc.width !== px || cc.height !== px) { cc.width = px; cc.height = px; }
        var c2 = cc.getContext("2d");
        c2.setTransform(1, 0, 0, 1, 0, 0);
        c2.clearRect(0, 0, px, px);
        c2.setTransform(px / drawnSize, 0, 0, px / drawnSize, 0, 0);
        c2.save();
        c2.beginPath(); c2.rect(0, 0, drawnSize, drawnSize); c2.clip();
        paintPicture(c2, 0, 0, drawnSize, cols, 1, 1);
        c2.restore();
        state.cacheKey = key;
      }
      ctx.drawImage(cc, left, top, drawnSize, drawnSize);
    } else {
      ctx.save();
      ctx.beginPath(); ctx.rect(left, top, drawnSize, drawnSize); ctx.clip();
      paintPicture(ctx, left, top, drawnSize, cols, rawP, ease);
      ctx.restore();
    }

    neonRect(ctx, left + 0.5, top + 0.5, drawnSize - 1, drawnSize - 1, COLORS.violet, [7, 3.5, 1.5], [0.12, 0.28, 1]);
  }

  // =========================================================================
  // 7. ON-CANVAS CONTROLS (Genuary day page only)
  // =========================================================================

  function drawControls(ctx, layout) {
    var panel = layout.panel;
    if (!panel) return;
    var fontStack = "Geist, system-ui, -apple-system, BlinkMacSystemFont, sans-serif";

    ctx.fillStyle = COLORS.panelBg;
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.strokeStyle = COLORS.panelBorder;
    ctx.lineWidth = 1;
    ctx.strokeRect(panel.x + 0.5, panel.y + 0.5, panel.w - 1, panel.h - 1);

    if (!layout.isPortrait) {
      ctx.fillStyle = COLORS.blue;
      ctx.font = "600 12px " + fontStack;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText("DOT BY DOT  ·  MODE", panel.x + 12, panel.y + 16);
    }

    for (var i = 0; i < 4; i++) {
      var btn = layout.modeButtons[i];
      var isActive = state.toMode === i;
      ctx.fillStyle = isActive ? COLORS.violet : "#141726";
      ctx.fillRect(btn.x, btn.y, btn.w, btn.h);
      if (isActive) neonRect(ctx, btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1, COLORS.violet, [6, 3, 1], [0.15, 0.35, 1]);
      else { ctx.strokeStyle = COLORS.panelBorder; ctx.lineWidth = 1; ctx.strokeRect(btn.x + 0.5, btn.y + 0.5, btn.w - 1, btn.h - 1); }
      var dotY = btn.y + btn.h * 0.5;
      if (!layout.isPortrait) {
        ctx.fillStyle = isActive ? "#ffffff" : COLORS.blue;
        ctx.beginPath(); ctx.arc(btn.x + 14, dotY, 3.5, 0, TWO_PI); ctx.fill();
      }
      ctx.fillStyle = isActive ? "#ffffff" : COLORS.text;
      ctx.font = (isActive ? "600 " : "500 ") + (btn.w < 84 ? "11px " : "13px ") + fontStack;
      ctx.textAlign = layout.isPortrait ? "center" : "left";
      ctx.textBaseline = "middle";
      ctx.fillText(btn.w < 86 ? MODES[i].shortName : MODES[i].name, layout.isPortrait ? btn.x + btn.w * 0.5 : btn.x + 26, dotY + 0.5);
    }

    var sl = layout.slider;
    var cols = dotsFromSlider(state.dotSlider);
    ctx.font = "500 11px " + fontStack;
    ctx.textBaseline = "top";
    ctx.fillStyle = COLORS.textMuted; ctx.textAlign = "left";
    ctx.fillText("Big dots", sl.x, sl.y + 2);
    ctx.fillStyle = COLORS.blue; ctx.textAlign = "center";
    ctx.fillText(cols + " × " + cols + " dots", sl.x + sl.w * 0.5, sl.y + 2);
    ctx.fillStyle = COLORS.textMuted; ctx.textAlign = "right";
    ctx.fillText("Tiny dots", sl.x + sl.w, sl.y + 2);

    var knobX = sl.x + state.dotSlider * sl.w, trackY = sl.trackY;
    ctx.lineCap = "round";
    ctx.strokeStyle = COLORS.panelBorder; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(sl.x, trackY); ctx.lineTo(sl.x + sl.w, trackY); ctx.stroke();
    [[9, 0.14], [5, 0.3], [3, 1]].forEach(function (s) {      // glowing violet part, stacked strokes
      ctx.globalAlpha = s[1]; ctx.strokeStyle = COLORS.violet; ctx.lineWidth = s[0];
      ctx.beginPath(); ctx.moveTo(sl.x, trackY); ctx.lineTo(knobX, trackY); ctx.stroke();
    });
    ctx.globalAlpha = 1; ctx.lineCap = "butt";
    [[16, 0.12], [12, 0.25]].forEach(function (s) {           // knob halo
      ctx.globalAlpha = s[1]; ctx.fillStyle = COLORS.pink;
      ctx.beginPath(); ctx.arc(knobX, trackY, s[0], 0, TWO_PI); ctx.fill();
    });
    ctx.globalAlpha = 1;
    ctx.fillStyle = COLORS.pink;
    ctx.beginPath(); ctx.arc(knobX, trackY, 8, 0, TWO_PI); ctx.fill();
    ctx.strokeStyle = COLORS.bg; ctx.lineWidth = 2; ctx.stroke();

    var sb = layout.stepBackBtn, sbActive = state.steppedBack;
    ctx.fillStyle = sbActive ? COLORS.blue : "#141726";
    ctx.fillRect(sb.x, sb.y, sb.w, sb.h);
    if (sbActive) neonRect(ctx, sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1, COLORS.blue, [6, 3, 1], [0.15, 0.35, 1]);
    else { ctx.strokeStyle = COLORS.blue; ctx.lineWidth = 1; ctx.strokeRect(sb.x + 0.5, sb.y + 0.5, sb.w - 1, sb.h - 1); }
    ctx.fillStyle = sbActive ? "#05060A" : COLORS.blue;
    ctx.font = "600 12px " + fontStack;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(sbActive ? "Step closer" : "Step back", sb.x + sb.w * 0.5, sb.y + sb.h * 0.5 + 0.5);

    var lt = layout.ledTextBtn, ltActive = state.showLedText && state.toMode === 2;
    ctx.fillStyle = ltActive ? COLORS.pink : "#141726";
    ctx.fillRect(lt.x, lt.y, lt.w, lt.h);
    if (ltActive) neonRect(ctx, lt.x + 0.5, lt.y + 0.5, lt.w - 1, lt.h - 1, COLORS.pink, [6, 3, 1], [0.15, 0.35, 1]);
    else { ctx.strokeStyle = state.toMode === 2 ? COLORS.pink : COLORS.panelBorder; ctx.lineWidth = 1; ctx.strokeRect(lt.x + 0.5, lt.y + 0.5, lt.w - 1, lt.h - 1); }
    ctx.fillStyle = ltActive ? "#05060A" : state.toMode === 2 ? COLORS.pink : COLORS.textMuted;
    ctx.font = "600 12px " + fontStack;
    var ltLabel = lt.w < 130 ? (ltActive ? "Train text: ON" : "Train text") : (ltActive ? "LED text: ON (12:30)" : "LED text: NEXT TRAIN");
    ctx.fillText(ltLabel, lt.x + lt.w * 0.5, lt.y + lt.h * 0.5 + 0.5);
  }

  // =========================================================================
  // 8. CHANGING THINGS (TAPS, DRAGS AND THE STORY PAGE'S BUTTONS)
  // =========================================================================

  // Start the 0.6 s morph. If a morph is already running, start from whichever mode is
  // closer at that moment, so a quick second tap doesn't jump (Claude).
  function switchMode(newMode) {
    if (newMode === state.toMode) return;
    var p = clamp(state.transitionTime / TRANSITION_DURATION, 0, 1);
    state.fromMode = p < 0.5 ? state.fromMode : state.toMode;
    state.toMode = newMode;
    state.transitionTime = REDUCED ? TRANSITION_DURATION : 0;
  }

  function updateSliderFromX(x) {
    var sl = state.layout.slider;
    state.dotSlider = clamp((x - sl.x) / sl.w, 0, 1);
  }

  function snapshot() {
    return {
      mode: state.toMode, modeName: MODES[state.toMode].name, dots: state.dotSlider,
      cols: dotsFromSlider(state.dotSlider), back: state.steppedBack, led: state.showLedText, photo: state.usingPhoto
    };
  }

  // After any change: tell the page, and if motion is reduced (no animation loop), redraw once.
  function changed() {
    if (REDUCED) state.zoom = state.steppedBack ? STEP_BACK_ZOOM : 1;
    if (onchange) onchange(snapshot());
    if (REDUCED && state.ctx) window.ART.draw(state.ctx, state.lastT || 0, state.lastW, state.lastH);
  }

  // =========================================================================
  // 9. PUBLIC API (window.ART)
  // =========================================================================

  window.ART = {
    setup: function (ctx, w, h) {
      if (!state.gridPixels) buildDefaultScene();
      state.ctx = ctx;
      state.lastW = w; state.lastH = h;
      state.layout = computeLayout(w, h);
    },

    draw: function (ctx, t, w, h) {
      if (!state.gridPixels) buildDefaultScene();
      state.ctx = ctx;
      if (!state.layout || w !== state.lastW || h !== state.lastH) {
        state.lastW = w; state.lastH = h;
        state.layout = computeLayout(w, h);
      }
      // Time since the last frame, in seconds (works if t comes in seconds or milliseconds).
      var dt = 0;
      if (state.lastT !== null && typeof t === "number") {
        var rawDt = t - state.lastT;
        if (rawDt > 2) rawDt = rawDt / 1000;
        dt = clamp(rawDt, 0, 0.05);
      }
      if (typeof t === "number") state.lastT = t;

      if (state.transitionTime < TRANSITION_DURATION) {
        state.transitionTime = Math.min(TRANSITION_DURATION, state.transitionTime + dt);
      }
      var targetZoom = state.steppedBack ? STEP_BACK_ZOOM : 1.0;
      state.zoom += (targetZoom - state.zoom) * Math.min(1, dt * 8);
      if (Math.abs(targetZoom - state.zoom) < 0.002) state.zoom = targetZoom;
      if (state.showLedText) state.scrollClock += dt;

      ctx.fillStyle = COLORS.bg;
      ctx.fillRect(0, 0, w, h);
      drawPicture(ctx, state.layout.artArea);
      if (state.controls) drawControls(ctx, state.layout);
    },

    pointer: function (x, y, type) {
      if (!state.layout || !state.controls) return;
      var layout = state.layout;
      if (type === "down") {
        if (hitRect(x, y, layout.slider)) { state.draggingSlider = true; updateSliderFromX(x); changed(); return; }
        for (var i = 0; i < 4; i++) {
          if (hitRect(x, y, layout.modeButtons[i])) { switchMode(i); changed(); return; }
        }
        if (hitRect(x, y, layout.stepBackBtn)) { state.steppedBack = !state.steppedBack; changed(); return; }
        if (hitRect(x, y, layout.ledTextBtn)) {
          if (state.toMode === 2) state.showLedText = !state.showLedText;
          else { state.showLedText = true; switchMode(2); }
          changed(); return;
        }
      } else if (type === "move") {
        if (state.draggingSlider) { updateSliderFromX(x); changed(); }
      } else if (type === "up") {
        state.draggingSlider = false;
      }
    },

    loadImage: function (img) { sampleUserImage(img); changed(); },

    // --- extras for the story page and the "Use my photo" buttons (Claude) ---
    config: function (opts) {
      if (opts && "controls" in opts) { state.controls = !!opts.controls; state.layout = null; }
    },
    // Example: ART.set({ mode: 1, dots: 0.8 }) -> Halftone with small dots.
    set: function (o) {
      o = o || {};
      if ("mode" in o) switchMode(clamp(o.mode | 0, 0, 3));
      if ("dots" in o) state.dotSlider = clamp(+o.dots, 0, 1);
      if ("back" in o) state.steppedBack = !!o.back;
      if ("led" in o) state.showLedText = !!o.led;
      changed();
    },
    get: snapshot,
    useDefault: function () { buildDefaultScene(); changed(); },
    set onchange(fn) { onchange = fn; },
    dotsFromSlider: dotsFromSlider,
    MODES: MODES.map(function (m) { return m.name; })
  };
})();
