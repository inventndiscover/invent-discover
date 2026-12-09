"""Neon lotus tutorial: renders each step from Mohit's own step drawings.

Big idea: we never redraw the lotus by eye. For every step we load his drawing,
  - find the paper regions (the light-grey fill)      -> dim neon fill
  - find his lines (dark pixels, incl. dashed creases) -> bright neon outline
and place that on the site-style frame (card on the left, progress bar at the bottom).

Run:  python3 lotus_engine.py --steps      (one still per step into stills/)
"""
import math, os, sys, cairo, cv2, numpy as np
from PIL import Image, ImageFilter, ImageChops, ImageFont, ImageDraw

W, H = 1920, 1080
BG = (5/255, 6/255, 10/255)
# Lotus palette (Mohit, 2 Dec): orange, pink, maroon (lifted to glow), red. Final step = pink.
CYCLE = [(1, .55, .18), (1, .36, .72), (.8, .18, .4), (1, .24, .24)]
PINK = CYCLE[1]
TOTAL = 23
MONO = "/home/claude/repo/tools/fonts/GeistMono-500.ttf"

def step_col(n):
    return PINK if n == TOTAL else CYCLE[(n - 1) % 4]

# ---- card text: (fold type chip, title, sub-label, instruction, tip) ----
CARDS = {
 1: ("START",   "SQUARE",  "ONE SHEET",      "Start with a square sheet of paper.", "Any thin square paper works."),
 2: ("VALLEY",  "HALVE",   "BOTTOM TO TOP",  "Fold the bottom edge up to the top edge.", "Match the corners, then press the crease."),
 3: ("UNFOLD",  "OPEN",    "KEEP THE CREASE","Unfold the paper.", "The crease marks the middle."),
 4: ("VALLEY",  "HALVE",   "RIGHT TO LEFT",  "Fold the right edge over to the left edge.", "Match the corners, then press the crease."),
 5: ("UNFOLD",  "OPEN",    "CROSS CREASE",   "Unfold the paper.", "Where the creases cross is the middle."),
 6: ("VALLEY",  "CORNER",  "1ST ROUND",      "Fold the bottom right corner to the middle of the paper.", "Put the point exactly on the crease cross."),
 7: ("VALLEY",  "CORNERS", "1ST ROUND",      "Fold the other three corners to the middle of the paper.", "All four points meet at the centre."),
 8: ("TURN",    "ROTATE",  "SQUARE AGAIN",   "Rotate the paper.", "Turn it so it sits as a square."),
 9: ("VALLEY",  "CORNER",  "2ND ROUND",      "For a second time, fold one corner to the middle of the square.", "Start with the bottom right corner."),
10: ("VALLEY",  "CORNERS", "2ND ROUND",      "Fold the other three corners to the middle of the square.", "Press each fold flat."),
11: ("TURN",    "ROTATE",  "SQUARE AGAIN",   "Rotate the paper.", "Turn it so it sits as a square."),
12: ("VALLEY",  "CORNER",  "3RD ROUND",      "For the third time, fold a corner into the middle of the square.", "Start with the bottom right corner."),
13: ("VALLEY",  "CORNERS", "3RD ROUND",      "Fold the other three flaps to the middle.", "The paper gets thick now: press firmly."),
14: ("FLIP",    "FLIP",    "TURN IT OVER",   "Flip the model over to the other side.", "The smooth side is now facing you."),
15: ("VALLEY",  "POINT",   "4TH ROUND",      "Fold the bottom point to the centre.", "Hold the layers together as you fold."),
16: ("VALLEY",  "POINTS",  "4TH ROUND",      "Fold the other three points to the centre.", "You now have a small, thick square."),
17: ("VALLEY",  "CORNER",  "A LITTLE",       "Fold one of the corners in a little.", "Only a small fold, not to the centre."),
18: ("REVERSE", "REVERSE", "FLAP FORWARD",   "Hold the folded corner and bring the flap behind it forwards, reversing it over to this side.", "Go slowly: the paper is thick here."),
19: ("REVERSE", "REVERSE", "ALL CORNERS",    "Fold the other three corners in the same way.", "Four petals now point outwards."),
20: ("PEEL",    "PEEL",    "ONE FLAP",       "Peel one flap carefully from the bottom.", "Ease it out without tearing."),
21: ("PEEL",    "PEEL",    "OTHER THREE",    "Peel the other 3 flaps carefully from the bottom.", "Keep the base flat in your hand."),
22: ("PEEL",    "PEEL",    "THIRD LAYER",    "Now peel the third layer of flaps from the bottom, one by one, all four.", "Hold the base steady as you peel."),
23: ("DONE",    "LOTUS",   "FINISHED",       "The finished origami lotus flower.", "Ease each petal open a little so the layers stand apart."),
}

# ---- how big each step's paper appears (sheet px of the paper -> target px on frame) ----
def paper_ref(n):
    if n <= 7: return 720, 620
    if n <= 10: return 540, 540
    if n <= 13: return 400, 470
    if n <= 15: return 425, 470
    if n <= 21: return 250, 400
    return None

# ---------------- drawing helpers ----------------
def rrect(c, x, y, w, h, r):
    c.new_sub_path()
    c.arc(x+w-r, y+r, r, -math.pi/2, 0); c.arc(x+w-r, y+h-r, r, 0, math.pi/2)
    c.arc(x+r, y+h-r, r, math.pi/2, math.pi); c.arc(x+r, y+r, r, math.pi, 1.5*math.pi)
    c.close_path()

def font(c, size, bold=False, face="DejaVu Sans"):
    c.select_font_face(face, cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD if bold else cairo.FONT_WEIGHT_NORMAL)
    c.set_font_size(size)

def text(c, s, x, y, size, rgba, bold=False, spacing=0, face="DejaVu Sans"):
    font(c, size, bold, face); c.set_source_rgba(*rgba)
    for ch in s:
        c.move_to(x, y); c.show_text(ch); x += c.text_extents(ch).x_advance + spacing
    return x

def wrap(c, s, maxw, size, bold):
    """Split a sentence into lines that fit maxw pixels (word by word)."""
    font(c, size, bold); lines, cur = [], ""
    for w in s.split():
        t = (cur + " " + w).strip()
        if c.text_extents(t).x_advance > maxw and cur: lines.append(cur); cur = w
        else: cur = t
    return lines + [cur]

def dot_title(word):
    f = ImageFont.truetype(MONO, 11); w = int(f.getlength(word)) + 2
    m = Image.new("L", (w, 14), 0); ImageDraw.Draw(m).text((0, 0), word, font=f, fill=255)
    return [(x, y) for y in range(14) for x in range(w) if m.getpixel((x, y)) > 110]

# ---------------- layer 1: background, card, progress bar ----------------
def draw_ui(n, progress=1.0):
    col = step_col(n); kind, title, sub, instr, tip = CARDS[n]
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(s)
    c.set_source_rgb(*BG); c.paint()
    c.set_source_rgba(1, 1, 1, .07)
    for gx in range(0, W, 32):
        for gy in range(0, H, 32):
            c.new_sub_path(); c.arc(gx, gy, 1.2, 0, 2*math.pi)
    c.fill()
    cx, cy, cw, ch = 60, 60, 600, 900
    rrect(c, cx, cy, cw, ch, 22); c.set_source_rgba(.09, .1, .13, .92); c.fill_preserve()
    c.set_source_rgba(1, 1, 1, .12); c.set_line_width(2); c.stroke()
    g = cairo.RadialGradient(cx+300, cy+330, 10, cx+300, cy+330, 330)
    g.add_color_stop_rgba(0, *col, .22); g.add_color_stop_rgba(1, *col, 0)
    c.save(); c.rectangle(cx, cy+108, cw, 342); c.clip(); c.set_source(g); c.paint(); c.restore()
    c.set_source_rgba(1, 1, 1, .1)
    for (x1, y1, x2, y2) in [(cx, cy+108, cx+cw, cy+108), (cx+284, cy, cx+284, cy+108), (cx, cy+450, cx+cw, cy+450)]:
        c.move_to(x1, y1); c.line_to(x2, y2); c.stroke()
    text(c, "STEP", cx+26, cy+36, 17, (1, 1, 1, .45), spacing=7)
    text(c, "FOLD TYPE", cx+310, cy+36, 17, (1, 1, 1, .45), spacing=7)
    rrect(c, cx+26, cy+46, 146, 46, 8); c.set_source_rgba(*col, .25); c.fill_preserve()
    c.set_source_rgba(*col, 1); c.set_line_width(2.5); c.stroke()
    text(c, f"{n:02d} / {TOTAL:02d}", cx+44, cy+80, 27, (*col, 1), face="DejaVu Sans Mono")
    font(c, 27, face="DejaVu Sans Mono"); kw = c.text_extents(kind).x_advance
    rrect(c, cx+310, cy+46, kw+48, 46, 8); c.set_source_rgba(1, 1, 1, .05); c.fill_preserve()
    c.set_source_rgba(1, 1, 1, .35); c.set_line_width(2); c.stroke()
    text(c, kind, cx+334, cy+80, 27, (1, 1, 1, .92), face="DejaVu Sans Mono")
    text(c, "ACTION", cx+26, cy+150, 17, (1, 1, 1, .45), spacing=7)
    c.new_path(); px = 7
    for (x, y) in dot_title(title):
        c.new_sub_path(); c.arc(cx+26 + x*px + px/2, cy+182 + y*px, px*.42, 0, 2*math.pi)
    c.set_source_rgba(1, 1, 1, .95); c.fill()
    text(c, sub, cx+26, cy+300, 31, (*col, 1), bold=True, face="DejaVu Sans Mono")
    y = cy+520
    for ln in wrap(c, instr, cw-60, 33, True):
        text(c, ln, cx+26, y, 33, (1, 1, 1, .95), bold=True); y += 46
    y += 22; c.set_source_rgba(*col, 1); c.rectangle(cx+26, y, 50, 3); c.fill(); y += 50
    for ln in wrap(c, tip, cw-60, 25, False):
        text(c, ln, cx+26, y, 25, (1, 1, 1, .5)); y += 34
    text(c, f"F I G .  {n:02d}   //   L O T U S", 720, 96, 17, (1, 1, 1, .3), face="DejaVu Sans Mono")
    bw = (W - 120 - (TOTAL-1)*8) / TOTAL
    for i in range(TOTAL):
        x = 60 + i*(bw+8); sc = step_col(i+1)
        done = 1 if i < n-1 else (progress if i == n-1 else 0)
        c.set_source_rgba(1, 1, 1, .08); c.rectangle(x, 1000, bw, 6); c.fill()
        if done: c.set_source_rgba(*sc, 1); c.rectangle(x, 1000, bw*done, 6); c.fill()
        text(c, f"{i+1:02d}", x, 1036, 15, (1, 1, 1, .85 if i < n else .35), bold=True, face="DejaVu Sans Mono")
    return Image.frombuffer("RGBA", (W, H), bytes(s.get_data()), "raw", "BGRA", 0, 1).convert("RGB")

# ---------------- layer 2: the traced drawing ----------------
SHEET = "src/hi-1.png"; STEPS = np.load("src/steps.npy")
_sheet = None
# Step 23 uses Mohit's separate higher-res drawing with a checked depth map (back dim, front bright).
SHADE23 = {1:.16,6:.12,7:.12,3:.14,2:.14, 4:.22,5:.22,8:.24,9:.30,0:.24,13:.24, 14:.36,11:.32, 12:.26,10:.26, 15:.12,16:.12,17:.16}

def load_drawing(n):
    """Return (gray image of the drawing, fill-strength map) for step n."""
    global _sheet
    if n == 23:
        gray = cv2.resize(cv2.imread("/mnt/user-data/uploads/e9caf97a-image.png", 0), None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        fill = ((gray > 150) & (gray < 235)).astype(np.uint8)
        k, lab, st, _ = cv2.connectedComponentsWithStats(fill, 8)
        keep = [i for i in range(1, k) if st[i, 4] > 300]
        fA = np.zeros(gray.shape, np.float32)
        for j, i in enumerate(keep): fA[lab == i] = SHADE23.get(j, .2)
        return gray, fA, 3.0
    if _sheet is None: _sheet = cv2.imread(SHEET, 0)
    x, y, w, h, _ = STEPS[n-1]; p = 12
    gray = _sheet[y-p:y+h+p, x-p:x+w+p]
    if n in (17, 18):                 # photos 12-13: the tucked/reversed corner is bottom-RIGHT
        gray = cv2.flip(gray, 1)
    fill = ((gray > 150) & (gray < 240)).astype(np.uint8)
    k, lab, st, cen = cv2.connectedComponentsWithStats(fill, 8)
    fA = np.zeros(gray.shape, np.float32)
    ys = [cen[i][1] for i in range(1, k) if st[i, 4] > 150]
    y0, y1 = (min(ys), max(ys)) if ys else (0, 1)
    for i in range(1, k):
        if st[i, 4] < 150: continue
        if n == 22:   # front view: regions lower in the picture are nearer, so brighter
            fA[lab == i] = .12 + .2 * (cen[i][1]-y0) / max(1, y1-y0)
        else:         # top view: small alternating variation so layers read apart
            fA[lab == i] = .2 + .06 * ((i * 7) % 3) / 2
    return gray, fA, 1.0

def draw_art(n, col_step=None):
    col = np.array(step_col(col_step or n), np.float32)
    gray, fA, up = load_drawing(n)
    lA = np.clip((200 - gray.astype(np.float32)) / 140, 0, 1)
    ys, xs = np.where((fA > 0) | (lA > .3))
    gray_y0, gray_y1, gx0, gx1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1
    fA, lA = fA[gray_y0:gray_y1, gx0:gx1], lA[gray_y0:gray_y1, gx0:gx1]
    h0, w0 = fA.shape
    ref = paper_ref(n)
    if ref:  sc = ref[1] / ref[0]
    else:    sc = (900 if n == 23 else 760) / (w0 / up) / up * (1 if n == 23 else 1)
    if ref is None and n == 22: sc = 760 / w0
    if ref is None and n == 23: sc = 900 / w0
    tw, th = max(1, int(w0*sc)), max(1, int(h0*sc))
    if th > 800: tw, th = int(tw*800/th), 800
    fA = cv2.resize(fA, (tw, th), interpolation=cv2.INTER_AREA)
    lA = cv2.resize(lA, (tw, th), interpolation=cv2.INTER_AREA if sc < 1 else cv2.INTER_CUBIC)
    lA = np.clip(lA * (1.6 if sc < 1.5 else 1.3), 0, 1)
    canvas = np.zeros((H, W, 3), np.float32)
    ox, oy = 1290 - tw//2, 530 - th//2
    hot = np.clip(col*.6 + .45, 0, 1)
    canvas[oy:oy+th, ox:ox+tw] = fA[..., None]*col*.9 + lA[..., None]*hot
    return Image.fromarray((np.clip(canvas, 0, 1)*255).astype(np.uint8))

def frame(n, progress=1.0):
    base, art = draw_ui(n, progress), draw_art(n)
    glow = art.filter(ImageFilter.GaussianBlur(18))
    return ImageChops.add(ImageChops.screen(base, art), glow.point(lambda v: int(v*.8)))

if __name__ == "__main__" and "--steps" in sys.argv:
    os.makedirs("stills", exist_ok=True)
    only = [int(a) for a in sys.argv[2:]] or range(1, TOTAL+1)
    for n in only:
        frame(n).resize((960, 540), Image.LANCZOS).save(f"stills/step{n:02d}.png"); print("step", n)
