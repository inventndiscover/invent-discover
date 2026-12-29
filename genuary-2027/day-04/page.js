/* Day 4 page extras: "Use my photo" and "Default picture" buttons.
   How "Use my photo" works, step by step:
   1. A hidden <input type="file" accept="image/*"> opens the phone's photo picker.
   2. The chosen file becomes a temporary local address with URL.createObjectURL(file)
      (it looks like blob:https://inventndiscover.com/3f2a..., and only this tab can open it).
   3. An <img> loads that address, then art.js shrinks it into its 120 x 120 grid (ART.loadImage).
   Nothing is uploaded: the file never leaves the browser. */
(function () {
  'use strict';
  var controls = document.querySelector('.controls');
  var input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.hidden = true;
  var mine = document.createElement('button'); mine.id = 'photo'; mine.textContent = 'Use my photo';
  var back = document.createElement('button'); back.id = 'default'; back.textContent = 'Default picture'; back.hidden = true;
  controls.appendChild(mine); controls.appendChild(back); controls.appendChild(input);
  mine.onclick = function () { input.click(); };
  input.onchange = function () {
    var f = input.files && input.files[0]; if (!f) return;
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () { ART.loadImage(img); URL.revokeObjectURL(url); back.hidden = false; };
    img.onerror = function () { URL.revokeObjectURL(url); var n = document.querySelector('.photo-note'); if (n) n.textContent = 'That file could not be opened as a picture. Try a JPG or PNG.'; };
    img.src = url; input.value = '';
  };
  back.onclick = function () { ART.useDefault(); back.hidden = true; };
})();
