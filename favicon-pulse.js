/* favicon-pulse.js: the tab icon morphs "&" -> "+" -> "&", non-stop.
   Same file name as before, so no page needs to change.
   Off for people who ask their device for reduced motion, in the Quest browser,
   and on phones (they show no tab icon, so it would only use battery). */
(function () {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (/OculusBrowser|Quest|Android|iPhone|iPod/i.test(navigator.userAgent)) return;

  var EVERY = 125;                        // ms between pictures
  var VIOLET = "#9B6BFF", PINK = "#FF4FB8", TILE = "#0B0D18";

  // Both signs are ONE line, cut into the same 5 pieces, on a 64 x 64 board.
  // "&": leg, up the loop, down the loop, into the bowl, out to the arm.
  var AND = [
    [[50,53],[43,45],[36,37],[29,28.5]],
    [[29,28.5],[24.6,23.2],[22.6,17.6],[24.8,12.2],[30.2,10]],
    [[30.2,10],[35.6,12.2],[37.6,17.4],[35,23],[29,28.5]],
    [[29,28.5],[21.5,33.2],[16.6,39.4],[17,46.4]],
    [[17,46.4],[21.8,52],[29,54],[36.6,51.6],[43.4,45],[49,35]]
  ];
  // "+": bottom to centre, up to top, back down, out to left, across to right.
  var PLUS = [
    [[32,54],[32,32]], [[32,32],[32,10]], [[32,10],[32,32]],
    [[32,32],[10,32]], [[10,32],[54,32]]
  ];
  function along(sign, p, k) {               // the point a fraction k along a piece, on a smooth curve
    var pts = sign[p], before = sign[p - 1], after = sign[p + 1], curvy = sign === AND;
    var n = pts.length - 1, s = Math.min(Math.floor(k * n), n - 1), u = k * n - s;
    var b = pts[s], c = pts[s + 1];
    // peek at the neighbouring piece, so the joins of the "&" stay smooth
    var a = pts[s - 1] || (curvy && before ? before[before.length - 2] : b);
    var d = pts[s + 2] || (curvy && after ? after[1] : c);
    return [0, 1].map(function (i) {
      return .5 * (2*b[i] + (c[i]-a[i])*u + (2*a[i]-5*b[i]+4*c[i]-d[i])*u*u + (3*b[i]-a[i]-3*c[i]+d[i])*u*u*u);
    });
  }
  function picture(m, angle) {            // m = 0 is "&", m = 1 is "+"
    var cv = document.createElement("canvas"); cv.width = cv.height = 64;
    var c = cv.getContext("2d");
    c.fillStyle = TILE; c.beginPath(); c.arc(32, 32, 32, 0, 7); c.fill();
    c.translate(32, 32); c.rotate(angle); c.scale(.86, .86); c.translate(-32, -32);
    c.lineCap = c.lineJoin = "round"; c.lineWidth = 9 + 4 * m;
    [[3, 4, PINK], [0, 1, 2, VIOLET]].forEach(function (group) {
      c.strokeStyle = group[group.length - 1]; c.beginPath();
      group.slice(0, -1).forEach(function (p, gi) {
        for (var j = 0; j <= 16; j++) {
          var a = along(AND, p, j / 16), b = along(PLUS, p, j / 16);
          var x = a[0] + (b[0] - a[0]) * m, y = a[1] + (b[1] - a[1]) * m;   // slide from a towards b
          if (!gi && !j) c.moveTo(x, y); else c.lineTo(x, y);
        }
      });
      c.stroke();
    });
    return cv.toDataURL("image/png");
  }
  function ease(k) { return k * k * (3 - 2 * k); }       // soft start, soft stop

  // The flipbook: 40 pictures x 125 ms = 5 seconds, then it repeats.
  var frames = [], i, T = 2 * Math.PI;
  for (i = 0; i < 10; i++) frames.push(picture(0, 0));                                  // "&" rests
  for (i = 1; i <= 8; i++) frames.push(picture(ease(i / 8), 0));                        // "&" to "+"
  for (i = 1; i <= 14; i++) frames.push(picture(1, T * ease(i / 14)));       // "+" spins once
  for (i = 1; i <= 8; i++) frames.push(picture(1 - ease(i / 8), 0));                    // "+" to "&"

  var links = [].slice.call(document.querySelectorAll('link[rel~="icon"]'));
  if (!links.length) {
    var l = document.createElement("link"); l.rel = "icon";
    document.head.appendChild(l); links = [l];
  }
  var n = 0;
  function next() {
    n = (n + 1) % frames.length;
    links.forEach(function (l) { l.type = "image/png"; l.removeAttribute("sizes"); l.href = frames[n]; });
  }
  // A tiny worker keeps the normal beat when the tab is in the background.
  try {
    var code = "setInterval(function(){postMessage(0)}," + EVERY + ")";
    var w = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    w.onmessage = next;
  } catch (e) { setInterval(next, EVERY); }
})();
