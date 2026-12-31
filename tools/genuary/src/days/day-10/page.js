// Day 10: the page's Pause button also pauses the sound (it freezes the sound card's clock).
// Example: Pause at beat 6.3 -> flute and tabla stop together; Play -> both carry on from 6.3.
(function () {
  var b = document.getElementById('pause');
  if (!b || !window.ART || !ART.setPaused) return;
  b.addEventListener('click', function () { setTimeout(function () { ART.setPaused(b.textContent === 'Play'); }, 0); });
})();
