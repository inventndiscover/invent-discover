/* Genuary 2027 shared art runner.
   Every day's art.js only has to describe the artwork; this file does the boring parts once for all 31 days:
   canvas size and sharpness, the animation loop, Pause, Save PNG, Full screen, touch/mouse, and frozen frames for screenshots.

   An art.js looks like this (example):
     window.ART = {
       setup(ctx, w, h) { ... },          // runs once, and again if the screen size changes
       draw(ctx, t, w, h) { ... },        // runs every frame; t = seconds since start
       pointer(x, y, type, e) { ... }     // optional: type is 'down', 'move' or 'up'; e = the browser event (pressure, pen/touch/mouse)
     };

   Changes 27 Dec 2026 (Day 1 build):
   - pointer() now also gets the event, so a piece can read e.pressure (stylus / some phones).
   - Only the first finger draws (a second finger used to restart the line).
   - 'pointercancel' (the phone takes the touch away, e.g. for a system gesture) counts as 'up', so a line never gets stuck.
   - Reduced motion: interactive pieces keep running (otherwise you could not draw at all); ART.reducedMotion = true tells the piece to skip its animations.
*/
(function(){
  const stage = document.querySelector('.stage');
  const canvas = stage.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(location.search);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w = 0, h = 0, paused = false, t0 = performance.now(), pausedAt = 0;

  // Sharp on phones: draw at the screen's real pixel density (a "devicePixelRatio" of 3 means 3x3 pixels per CSS pixel).
  // Capped at 2 so big screens don't slow down.
  function resize(){
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = stage.getBoundingClientRect();
    w = Math.round(r.width); h = Math.round(r.height);
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);    // from now on, draw in CSS pixels
    if (window.ART && ART.setup) ART.setup(ctx, w, h);
  }
  new ResizeObserver(resize).observe(stage);

  function frame(now){
    if (!paused && window.ART) ART.draw(ctx, (now - t0) / 1000, w, h);
    requestAnimationFrame(frame);
  }

  function start(){
    if (window.ART) ART.reducedMotion = reduced;
    resize();
    const fixed = params.get('t');                     // ?t=3.5 freezes time (used for thumbnails and screenshots)
    if (fixed !== null){ ART.draw(ctx, parseFloat(fixed), w, h); window.ready = true; return; }
    const interactive = !!(window.ART && ART.pointer);
    if (reduced && !interactive){ ART.draw(ctx, 2, w, h); return; }    // reduced motion: one still frame, no animation
    requestAnimationFrame(frame);
  }

  // Touch and mouse, in canvas pixels. Only the "primary" pointer (first finger / the mouse) counts.
  function pos(e){ const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  const send = type => e => { if (!e.isPrimary || !window.ART || !ART.pointer) return; ART.pointer(...pos(e), type, e); };
  canvas.addEventListener('pointerdown', e => { if (e.isPrimary) canvas.setPointerCapture(e.pointerId); send('down')(e); });
  canvas.addEventListener('pointermove', send('move'));
  canvas.addEventListener('pointerup', send('up'));
  canvas.addEventListener('pointercancel', send('up'));

  // Buttons
  const $ = id => document.getElementById(id);
  $('pause') && ($('pause').onclick = () => {
    paused = !paused;
    if (paused) pausedAt = performance.now(); else t0 += performance.now() - pausedAt;  // resume where it stopped
    $('pause').textContent = paused ? 'Play' : 'Pause';
  });
  $('save') && ($('save').onclick = () => {
    const a = document.createElement('a');
    a.download = (document.body.dataset.slug || 'genuary-2027') + '.png';
    a.href = canvas.toDataURL('image/png'); a.click();
  });
  $('full') && ($('full').onclick = () => (stage.requestFullscreen || stage.webkitRequestFullscreen || (()=>{})).call(stage));

  if (document.readyState === 'complete') start(); else addEventListener('load', start);
})();
