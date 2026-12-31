/* Day 8 page extras: the "Save as A4 PNG" button.
   It asks art.js for two things:
     ART.info()          -> the rule sentence, seed and Rebel %   e.g. {sentence:"160 straight lines…", seed:2027, rebel:35}
     ART.drawArtInto()   -> redraws the same drawing, with glow, at print size
   Because the drawing comes from rule + seed, the A4 copy is identical to the screen, just sharper. */
(function () {
  'use strict';
  var controls = document.querySelector('.controls');
  var a4 = document.createElement('button');
  a4.id = 'savea4';
  a4.textContent = 'Save as A4 PNG';
  controls.appendChild(a4);

  // A4 = 210 × 297 mm. At 150 dots per inch: 1240 × 1754 pixels, sharp enough to print.
  var A4W = 1240, A4H = 1754;
  var COL = { bg: '#05060A', ink: '#e8e9ff', dim: '#9a9cc0', violet: '#6a5cff', pink: '#ff4fd8', grid: 'rgba(120,110,255,0.10)' };
  var WHAT = ['Lines', 'Arcs', 'Squares', 'Dots'];

  // Break a long sentence into lines that fit a width. Returns the y after the last line.
  function wrap(ctx, text, x, y, maxW, lh) {
    var words = text.split(' '), line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width > maxW && line) { ctx.fillText(line, x, y); line = words[i]; y += lh; }
      else line = test;
    }
    if (line) { ctx.fillText(line, x, y); y += lh; }
    return y;
  }

  function buildA4() {
    var c = document.createElement('canvas');
    c.width = A4W; c.height = A4H;
    var ctx = c.getContext('2d');
    var info = window.ART.info();

    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, A4W, A4H);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    for (var gx = 0; gx <= A4W; gx += 62) { ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, A4H); ctx.stroke(); }
    for (var gy = 0; gy <= A4H; gy += 62) { ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(A4W, gy + 0.5); ctx.stroke(); }

    var L = 120;
    // 1. The drawing first: same rule, same seed, at print size. An 840 px wall leaves room
    //    for rebel lines to run off it without leaving the sheet.
    var size = 840, ax = (A4W - size) / 2, ay = 380;
    window.ART.drawArtInto(ctx, ax, ay, size, 2);

    // 2. Dark bands behind the text, so lines that left the wall don't run through the words
    function band(y0, y1) { ctx.save(); ctx.globalAlpha = 0.86; ctx.fillStyle = COL.bg; ctx.fillRect(0, y0, A4W, y1 - y0); ctx.restore(); }
    band(80, 300);
    band(ay + size + 44, A4H - 40);

    // 3. Header
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COL.pink; ctx.font = '28px "Geist Mono", monospace';
    ctx.fillText('GENUARY 2027 · DAY 8', L, 140);
    ctx.fillStyle = COL.ink; ctx.font = '700 80px Geist, system-ui, sans-serif';
    ctx.fillText('Rule Breaker', L, 228);
    ctx.fillStyle = COL.dim; ctx.font = '28px Geist, system-ui, sans-serif';
    ctx.fillText('Piece by Mohit V. Bhardwaj · Genuary 2027 prompt by steviep: “Sol LeWitt would NEVER.”', L, 278, A4W - L * 2);

    // 4. The rule sentence, then seed + Rebel, then date
    var y = ay + size + 110;
    ctx.fillStyle = info.rebel > 0 && info.tally.broken > 0 ? COL.pink : COL.ink;
    ctx.font = '500 36px Geist, system-ui, sans-serif';
    y = wrap(ctx, info.sentence, L, y, A4W - L * 2, 46);
    ctx.fillStyle = COL.dim; ctx.font = '26px "Geist Mono", monospace';
    ctx.fillText('SEED #' + info.seed + '  ·  REBEL ' + info.rebel + '%  ·  ' + WHAT[info.rule.what].toUpperCase(), L, y + 14);
    var d = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.font = '25px Geist, system-ui, sans-serif';
    ctx.fillText('Drawn on ' + d + '. Same rule + same seed = the same drawing, every time.', L, y + 60);

    ctx.font = '19px "Geist Mono", monospace';
    ctx.fillText('Tool by Mohit V. Bhardwaj  ·  inventndiscover.com/genuary-2027/day-08', L, A4H - 96);
    ctx.fillText('After Sol LeWitt\'s instruction-based wall drawings (from 1968). Educational demo, not for commercial use.', L, A4H - 66, A4W - L * 2);
    return c;
  }

  a4.onclick = function () {
    if (!window.ART || !window.ART.info) return;
    // Wait for the fonts so the sheet isn't printed in a fallback font.
    var ready = document.fonts && document.fonts.load ? Promise.all([
      document.fonts.load('700 80px Geist'), document.fonts.load('28px "Geist Mono"')
    ]) : Promise.resolve();
    ready.catch(function () {}).then(function () {
      var link = document.createElement('a');
      link.download = 'rule-breaker-seed-' + window.ART.info().seed + '-a4.png';
      link.href = buildA4().toDataURL('image/png');
      link.click();
    });
  };
  window.__buildA4 = buildA4; // for testing screenshots
})();
