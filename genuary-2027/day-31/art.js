/* Placeholder art: used by any day whose real piece isn't built yet.
   A field of glowing points drifts around the day number. Replace a day's art.js to swap in the real piece. */
window.ART = (function(){
  let pts = [], day = document.body.dataset.day || '?';
  return {
    setup(ctx, w, h){
      // 400 points with a fixed starting place, so every visit looks the same (no Math.random: a tiny "seeded" random instead)
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
      pts = Array.from({length: 400}, () => ({x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.8, k: rnd() * 6.28}));
    },
    draw(ctx, t, w, h){
      ctx.fillStyle = '#05060A'; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const p of pts){
        const x = (p.x + 0.02 * Math.sin(t * 0.4 + p.k)) * w;
        const y = (p.y + 0.02 * Math.cos(t * 0.3 + p.k)) * h;
        const a = 0.35 + 0.35 * Math.sin(t * 1.5 + p.k);
        ctx.fillStyle = p.k > 3.14 ? `rgba(255,79,216,${a})` : `rgba(63,169,255,${a})`;
        ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      // the day number, glowing (glow = the same text drawn wide and faint, then sharp)
      const size = Math.min(w, h) * 0.32;
      ctx.font = `700 ${size}px Geist, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = size * 0.06; ctx.strokeStyle = 'rgba(106,92,255,.25)'; ctx.strokeText(day, w / 2, h / 2);
      ctx.fillStyle = '#e8e9ff'; ctx.fillText(day, w / 2, h / 2);
    }
  };
})();
