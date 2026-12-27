/* Day 1 page extras: the 4 measure cards and "Save as A4 PNG".
   art.js sends a 'humanmark' event when a mark is ready (or cleared). This file listens for it.
   Example: you lift your finger -> art.js measures -> event {ready:true, measures:{wobble:0.42,...}} -> cards fill in. */
(function () {
  'use strict';

  // ---------- 1. MEASURE CARDS ----------
  var cards = document.querySelectorAll('#measures .mcard');

  function showMeasures(m) {
    cards.forEach(function (card) {
      var v = m ? m[card.dataset.k] : null;
      card.classList.toggle('on', v !== null);
      card.querySelector('.val').textContent = v === null ? '–' : v.toFixed(2);
      card.querySelector('.bar i').style.width = v === null ? '0' : Math.round(v * 100) + '%';
    });
  }

  // ---------- 2. "SAVE AS A4 PNG" BUTTON ----------
  // Added next to Pause / Save PNG / Full screen. Disabled until there is a mark to save.
  var controls = document.querySelector('.controls');
  var a4 = document.createElement('button');
  a4.id = 'savea4';
  a4.textContent = 'Save as A4 PNG';
  a4.disabled = true;
  controls.appendChild(a4);

  window.addEventListener('humanmark', function (e) {
    showMeasures(e.detail.ready ? e.detail.measures : null);
    a4.disabled = !e.detail.ready;
  });

  // A4 is 210 x 297 mm. At 150 dots per inch that is 1240 x 1754 pixels: sharp enough to print.
  var A4W = 1240, A4H = 1754;
  var COL = { bg: '#05060A', ink: '#e8e9ff', dim: '#9a9cc0', violet: '#6a5cff', blue: '#3fa9ff', pink: '#ff4fd8', grid: 'rgba(120,110,255,0.10)' };

  // Same stacked-stroke glow as the artwork: wide + faint, then thin + bright.
  function glowRect(ctx, x, y, w, h, r, color) {
    [[8, 0.06], [3, 0.2], [1, 0.9]].forEach(function (p) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = color; ctx.lineWidth = 1.5 * p[0]; ctx.globalAlpha = p[1];
      ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
      ctx.restore();
    });
  }

  function buildA4() {
    var c = document.createElement('canvas');
    c.width = A4W; c.height = A4H;
    var ctx = c.getContext('2d');
    var m = window.ART.measures();

    // Background and the site's faint grid
    ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, A4W, A4H);
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    for (var gx = 0; gx <= A4W; gx += 62) { ctx.beginPath(); ctx.moveTo(gx + 0.5, 0); ctx.lineTo(gx + 0.5, A4H); ctx.stroke(); }
    for (var gy = 0; gy <= A4H; gy += 62) { ctx.beginPath(); ctx.moveTo(0, gy + 0.5); ctx.lineTo(A4W, gy + 0.5); ctx.stroke(); }

    var L = 96; // left margin
    // Header
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = COL.pink; ctx.font = '28px "Geist Mono", monospace';
    ctx.fillText('GENUARY 2027 · DAY 1', L, 150);
    ctx.fillStyle = COL.ink; ctx.font = '700 84px Geist, system-ui, sans-serif';
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0)';
    ctx.fillText('Your Human Mark', L, 248); ctx.restore();
    ctx.fillStyle = COL.dim; ctx.font = '30px Geist, system-ui, sans-serif';
    // Who did what: the prompt is Matthijs Keuper's; the mark is the visitor's own.
    ctx.fillText('Genuary 2027 prompt by Matthijs Keuper: “No AI could do this.”', L, 300);

    // The mark, fitted into a framed box
    var bx = L, by = 350, bw = A4W - L * 2, bh = 900;
    ctx.fillStyle = 'rgba(11,13,22,0.85)';
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 28); ctx.fill();
    glowRect(ctx, bx, by, bw, bh, 28, COL.violet);
    window.ART.drawMarkInto(ctx, bx + 50, by + 50, bw - 100, bh - 100);

    // 4 measure cards
    var items = [['Wobble', m.wobble, COL.violet], ['Speed changes', m.speedChanges, COL.blue], ['Pauses', m.pauses, COL.pink], ['Pressure', m.pressure, COL.violet]];
    var gap = 24, cw = (bw - gap * 3) / 4, cy = by + bh + 40, ch = 170;
    items.forEach(function (it, i) {
      var cx = bx + i * (cw + gap);
      ctx.fillStyle = 'rgba(11,13,22,0.9)';
      ctx.beginPath(); ctx.roundRect(cx, cy, cw, ch, 18); ctx.fill();
      glowRect(ctx, cx, cy, cw, ch, 18, it[2]);
      ctx.fillStyle = COL.dim; ctx.font = '24px Geist, system-ui, sans-serif'; ctx.fillText(it[0], cx + 22, cy + 44);
      ctx.fillStyle = COL.ink; ctx.font = '52px "Geist Mono", monospace'; ctx.fillText(it[1].toFixed(2), cx + 22, cy + 108);
      ctx.fillStyle = '#1b1f30'; ctx.fillRect(cx + 22, cy + 128, cw - 44, 8);
      ctx.fillStyle = it[2]; ctx.fillRect(cx + 22, cy + 128, (cw - 44) * Math.max(0, Math.min(1, it[1])), 8);
    });

    // Honest note + date + site
    var ny = cy + ch + 80;
    ctx.fillStyle = COL.pink; ctx.font = '500 40px Geist, system-ui, sans-serif';
    ctx.fillText('Made with AI, but the input is human.', L, ny);
    var d = new Date();
    var when = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    ctx.fillStyle = COL.dim; ctx.font = '25px Geist, system-ui, sans-serif';
    ctx.fillText('Drawn by hand on ' + when + '. This shake, this speed, these pauses: only yours.', L, ny + 50);
    ctx.font = '19px "Geist Mono", monospace';
    ctx.fillText('Tool by Mohit V. Bhardwaj  ·  inventndiscover.com/genuary-2027/day-01', L, A4H - 96);
    ctx.fillText('Educational demo, not for commercial use.', L, A4H - 66);
    return c;
  }

  a4.onclick = function () {
    if (!window.ART || !window.ART.hasMark()) return;
    // Wait for the fonts so the text on the sheet isn't drawn in a fallback font.
    var ready = document.fonts && document.fonts.load ? Promise.all([
      document.fonts.load('700 84px Geist'), document.fonts.load('28px "Geist Mono"')
    ]) : Promise.resolve();
    ready.catch(function () {}).then(function () {
      var link = document.createElement('a');
      link.download = 'your-human-mark-a4.png';
      link.href = buildA4().toDataURL('image/png');
      link.click();
    });
  };

  window.__buildA4 = buildA4; // for testing screenshots
})();
