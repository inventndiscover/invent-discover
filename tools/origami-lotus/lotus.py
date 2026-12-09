"""
Neon origami LOTUS tutorial, built on Mohit's neon origami engine (fan.py / frog.py / bird.py).

Source of truth: Mohit's own 23-step instruction sheet (PDF) + his fold photos (Dec 2026).

How the paper moves (same three methods as bird.py / rocket4.py):
  1. Real folds (steps 2-17): the engine cuts every paper polygon along the fold line and turns
     the moving part over with the cos() trick, so you SEE the flap lift and land.
  2. Keyframe shapes (steps 18-21): reverse folds and peels drawn as petals that grow out
     from under/over the square, matched to Mohit's photos 12-17.
  3. Front view (steps 22-23): traced from Mohit's own drawing of the finished lotus.

Model units: the sheet is 300 x 300, centred on (0,0); y points down.
"""
import math, sys, subprocess, random
import numpy as np, cv2
from PIL import Image
from fan import (Layer, blur, BG_IMG, scramble, chip, draw_card, rgb1, mix, seg, clamp, lerp, lerp2,
                 W_, H_, FPS, WHITE, GREY, F_HUGE, F_CHIP, F_LABEL)
from frog import clip, stroke, fill, arrow as _arrow
from bird import Fold, draw_faces, PAPER_BG, face, View as _View

# Lotus palette (Mohit, 2 Dec 2026): orange, pink, maroon (lifted so it glows), red; last step pink.
ORANGE_, PINK, MAROON, RED = (255, 140, 46), (255, 92, 184), (214, 52, 110), (255, 66, 66)
CYC = [ORANGE_, PINK, MAROON, RED]
CX, CY = 860, 350

class View(_View):
    """Engine camera + an optional vertical squash (used for the tilt to the front view)."""
    def __init__(self, r=0.0, zoom=1.0, flipx=1.0, sy=1.0, anchor=None):
        super().__init__(r, zoom, (0, 0), flipx); self.sy = sy; self.anchor = anchor
    def __call__(self, p):
        x, y = super().__call__(p)
        ay = self.anchor if self.anchor is not None else CY
        return (x, ay + (y - ay)*self.sy)

# ---------------- steps (card text follows Mohit's sheet) ----------------
S = [
 ("SETUP",   "SQUARE",  "ONE SHEET",       6,   "Start with a square sheet of paper.", "Thin 15 cm origami paper works best."),
 ("VALLEY",  "HALVE",   "BOTTOM TO TOP",   5.5, "Fold the bottom edge up to the top edge.", "Match the corners, then press the crease."),
 ("UNFOLD",  "OPEN",    "KEEP THE CREASE", 4.5, "Unfold the paper.", "The crease marks the middle."),
 ("VALLEY",  "HALVE",   "RIGHT TO LEFT",   5.5, "Fold the right edge over to the left edge.", "Match the corners, then press the crease."),
 ("UNFOLD",  "OPEN",    "CROSS CREASE",    4.5, "Unfold the paper.", "Where the creases cross is the middle."),
 ("VALLEY",  "CORNER",  "1ST ROUND",       5.5, "Fold the bottom right corner to the middle of the paper.", "Put the point exactly on the crease cross."),
 ("VALLEY",  "CORNERS", "1ST ROUND",       7,   "Fold the other three corners to the middle of the paper.", "All four points meet at the centre."),
 ("TURN",    "ROTATE",  "SQUARE AGAIN",    4.5, "Rotate the paper.", "Turn it so it sits as a square."),
 ("VALLEY",  "CORNER",  "2ND ROUND",       5.5, "For a second time, fold one corner to the middle of the square.", "Start with the bottom right corner."),
 ("VALLEY",  "CORNERS", "2ND ROUND",       7,   "Fold the other three corners to the middle of the square.", "Press each fold flat."),
 ("TURN",    "ROTATE",  "SQUARE AGAIN",    4.5, "Rotate the paper.", "Turn it so it sits as a square."),
 ("VALLEY",  "CORNER",  "3RD ROUND",       5.5, "For the third time, fold a corner into the middle of the square.", "Start with the bottom right corner."),
 ("VALLEY",  "CORNERS", "3RD ROUND",       7,   "Fold the other three flaps to the middle.", "The paper gets thick now: press firmly."),
 ("FLIP",    "FLIP",    "TURN IT OVER",    5,   "Flip the model over to the other side.", "The smooth side is now facing you."),
 ("VALLEY",  "POINT",   "4TH ROUND",       5.5, "Fold the bottom point to the centre.", "Hold the layers together as you fold."),
 ("VALLEY",  "POINTS",  "4TH ROUND",       7,   "Fold the other three points to the centre.", "You now have a small, thick square."),
 ("VALLEY",  "CORNER",  "A LITTLE",        5.5, "Fold one of the corners in a little.", "Only a small fold, not to the centre."),
 ("UNFOLD",  "UNFOLD",  "CORNER UNDER",    6.5, "Put a thumb over it and unfold the corner from under.", "Go slowly: the paper is thick here."),
 ("UNFOLD",  "UNFOLD",  "ALL CORNERS",     8.5, "Now fold all 3 other corners slightly and, using your thumb, unfold the corners from under.", "Keep each tuck small."),
 ("UNFOLD",  "PETAL",   "2ND LAYER",       6.5, "It is time to unfold the 2nd layer from under. Unfold the first petal.", "Ease it out without tearing."),
 ("UNFOLD",  "PETALS",  "2ND LAYER",       7.5, "Unfold the other 3 petals from the 2nd layer.", "Keep the base flat in your hand."),
 ("UNFOLD",  "PETALS",  "3RD LAYER",       15,  "Turn the lotus from flat to sideways. Unfold one petal of the 3rd layer from under, then the other 3.", "Hold the base steady as you unfold."),
 ("DONE",    "LOTUS",   "FINISHED",        8,   "Finally we get a beautiful lotus.", "Ease each petal open a little so the layers stand apart."),
]
STEPS = [dict(kind=k, title=t, sub=s, dur=d, body=b, tip=tp) for (k, t, s, d, b, tp) in S]
NSTEP = len(STEPS)
INTRO_T = 4.0
STARTS = []; _t = INTRO_T
for st in STEPS:
    STARTS.append(_t); _t += st["dur"]
TOTAL = _t
def acc_for(i): return PINK if i == NSTEP - 1 else CYC[i % 4]

# ---------------- folds ----------------
def apply_folds_off(faces, folds, off):
    """bird.apply_folds, but fold numbers start at 'off' (so folds made after the flip keep
    their own numbers in one combined list)."""
    for j, F in enumerate(folds):
        fi = off + j
        zmax = max([f["z"] for f in faces] or [0])
        new = []
        for f in faces:
            sp, sf = clip(f["pts"], f["fl"], F.A, (-F.n[0], -F.n[1]))
            mp, mf = clip(f["pts"], f["fl"], F.A, F.n)
            sf = [fi if x == "CUT" else x for x in sf]; mf = [fi if x == "CUT" else x for x in mf]
            if len(sp) >= 3: new.append(dict(f, pts=sp, fl=sf))
            if len(mp) >= 3:
                z = f["z"]
                if F.u > 0: z = zmax + 1 + f["z"]*0.01
                new.append(dict(f, pts=[F.move(p) for p in mp], fl=mf, z=z, back=f["back"] ^ (F.u > .5)))
        faces = new
    return faces

def corner_fold(P, T, u, tag):
    """Valley fold that takes point P onto point T (fold line = perpendicular bisector)."""
    A = ((P[0]+T[0])/2, (P[1]+T[1])/2); d = (-(T[1]-P[1]), T[0]-P[0])
    return Fold(A, d, P, u, tag)

O = (0, 0)
# round order inside each round: bottom-right first (Mohit: "mostly bottom right"), then TL, TR, BL
R1P = [(150, 150), (-150, -150), (150, -150), (-150, 150)]           # sheet corners
R2P = [(150, 0), (-150, 0), (0, -150), (0, 150)]                     # diamond points (screen BR = (150,0) at 45 deg)
R3P = [(75, 75), (-75, -75), (75, -75), (-75, 75)]                   # square corners
R4P = [(0, 75), (-75, 0), (0, -75), (75, 0)]                         # diamond points after the flip (bottom first)

def folds_front(u2, u4, r1, r2, r3):
    """Only folds that have already started are included, so no crease shows before its step.
    u2 / u4 = None means that half-fold hasn't happened yet."""
    f = []
    if u2 is not None: f.append(Fold(O, (1, 0), (0, 150), u2, "h", white=True))
    if u4 is not None: f.append(Fold(O, (0, 1), (150, 0), u4, "v", white=True))
    for pre, pts, us in (("a", R1P, r1), ("b", R2P, r2), ("c", R3P, r3)):
        f += [corner_fold(P, O, u, f"{pre}{k}") for k, (P, u) in enumerate(zip(pts, us)) if u > 0]
    return f

def sheet():
    return [face([(-150, -150), (150, -150), (150, 150), (-150, 150)], {"sheet"})]

FRONT_DONE = None
def model(u2=0, u4=0, r1=(0,)*4, r2=(0,)*4, r3=(0,)*4, flipped=False, r4=(0,)*4, tuck=(0,)*4):
    """All faces + the combined fold list for any moment of steps 1-17."""
    ff = folds_front(u2, u4, r1, r2, r3)
    faces = apply_folds_off(sheet(), ff, 0)
    if not flipped:
        return faces, ff
    # turn the whole stack over: mirror x, reverse the layer order, swap the paper side
    faces = [dict(f, pts=[(-x, y) for (x, y) in f["pts"]][::-1], fl=(f["fl"][:-1][::-1] + [f["fl"][-1]]) if False else
                  _rev_flags(f["fl"]), z=-f["z"], back=not f["back"]) for f in faces]
    f4 = [corner_fold(P, O, u, f"d{k}") for k, (P, u) in enumerate(zip(R4P, r4)) if u > 0]
    h = 37.5; TC = [(h, h), (-h, -h), (h, -h), (-h, h)]
    f4 += [corner_fold(P, (P[0]*.45, P[1]*.45), u, f"t{k}") for k, (P, u) in enumerate(zip(TC, tuck)) if u > 0]
    faces = apply_folds_off(faces, f4, len(ff))
    return faces, ff + f4

def _rev_flags(fl):
    """When a polygon's point order is reversed, edge i (p_i -> p_i+1) becomes edge k-2-i."""
    k = len(fl); return [fl[(k - 2 - i) % k] for i in range(k)]

def arrow(glow, acc, p0, p1, bend, prog, alpha, V):
    _arrow(glow, acc, p0, p1, bend if abs(bend) > 1e-3 else 0.001, prog, alpha, 4, V)

def fold_arrow(glow, acc, P, T, prog, alpha, V, bend=40):
    """Arrow from a corner to where it lands (stops a little short)."""
    a = lerp2(P, T, .08); b = lerp2(P, T, .82)
    arrow(glow, acc, a, b, bend, prog, alpha, V)

# ---------------- petals after round 4 (square of half-size h) ----------------
H4 = 37.5
CORNERS = [(1, 1), (-1, -1), (1, -1), (-1, 1)]                  # BR first, then TL, TR, BL (as the tucks)
EDGES = [(-1, 0), (0, -1), (1, 0), (0, 1)]                      # left first (photo 16), then top, right, bottom

def corner_petal(sx, sy, g):
    """Reverse-folded corner flap: a pointed petal that comes forward over the tucked corner."""
    h = H4; c = (sx*h, sy*h); v = (sx/math.sqrt(2), sy/math.sqrt(2))
    tip = (c[0] + v[0]*h*.5, c[1] + v[1]*h*.5)
    b1, b2 = (sx*h, sy*h*.45), (sx*h*.45, sy*h); inner = (sx*h*.6, sy*h*.6)
    L = lambda q: lerp2(c, q, g)
    return [L(b1), L(tip), L(b2), L(inner)], (L(inner), L(tip))

def edge_petal(ex, ey, g):
    """Second-layer petal peeled out from under an edge (points N/E/S/W)."""
    h = H4; px, py = -ey, ex
    m = (ex*h, ey*h); tip = (ex*h*1.5, ey*h*1.5)
    b1 = (m[0] + px*h*.55, m[1] + py*h*.55); b2 = (m[0] - px*h*.55, m[1] - py*h*.55)
    base = lambda q: lerp2((q[0]*.7, q[1]*.7), q, g)
    return [base(b1), lerp2(m, tip, g), base(b2), (ex*h*.3, ey*h*.3)], (m, lerp2(m, tip, g))

def draw_petal(glow, acc, V, pts, crease, tone, back=False):
    pp = [V(q) for q in pts]
    fill(glow.cr, pp, mix(PAPER_BG, acc, tone), 1.0)
    stroke(glow.cr, pp, acc, 1.0, 2.2, close=True)
    stroke(glow.cr, [V(crease[0]), V(crease[1])], acc, .7, 1.5, [7, 6])

def top_view_flower(glow, acc, V, tucks, cg, eg):
    """Small square + reverse-folded corner petals (cg) + peeled edge petals (eg)."""
    for (ex, ey), g in zip(EDGES, eg):                        # under the square
        if g > 0:
            pts, cr = edge_petal(ex, ey, g); draw_petal(glow, acc, V, pts, cr, .22)
    faces, folds = model(1*0, 0, (1,)*4, (1,)*4, (1,)*4, True, (1,)*4, tucks)
    draw_faces(glow, acc, faces, folds, V)
    for (sx, sy), g in zip(CORNERS, cg):                      # over the square
        if g > 0:
            pts, cr = corner_petal(sx, sy, g); draw_petal(glow, acc, V, pts, cr, .30)

# ---------------- front view, traced from Mohit's step-23 drawing ----------------
FRONT_SRC = "/mnt/user-data/uploads/e9caf97a-image.png"
SHADE23 = {1:.16,6:.12,7:.12,3:.14,2:.14, 4:.22,5:.22,8:.24,9:.30,0:.24,13:.24, 14:.36,11:.32, 12:.26,10:.26, 15:.12,16:.12,17:.16}
FRONT_L, FRONT_R = {14, 12}, {11, 10}                         # third-layer petals seen from the front
_front = None
def front_data(width=600):
    global _front
    if _front is None:
        g = cv2.resize(cv2.imread(FRONT_SRC, 0), None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
        fillm = ((g > 150) & (g < 235)).astype(np.uint8)
        k, lab, st, _ = cv2.connectedComponentsWithStats(fillm, 8)
        keep = [i for i in range(1, k) if st[i, 4] > 300]
        idx = np.full(g.shape, -1, np.int16)
        for j, i in enumerate(keep): idx[lab == i] = j
        line = np.clip((200 - g.astype(np.float32))/140, 0, 1)
        ys, xs = np.where((idx >= 0) | (line > .3)); y0, y1, x0, x1 = ys.min(), ys.max()+1, xs.min(), xs.max()+1
        idx, line = idx[y0:y1, x0:x1], line[y0:y1, x0:x1]
        h = int(width * idx.shape[0] / idx.shape[1])
        idx = cv2.resize(idx, (width, h), interpolation=cv2.INTER_NEAREST)
        line = np.clip(cv2.resize(line, (width, h), interpolation=cv2.INTER_AREA)*1.6, 0, 1)
        _front = (idx, line)
    return _front

def draw_front(base, glow, acc, peelL=1.0, peelR=1.0, rise=1.0, alpha=1.0):
    """Paint the traced front view: fills on the base layer, glowing lines on the glow layer."""
    if alpha <= 0 or rise <= 0: return
    idx, line = front_data()
    h, w = idx.shape
    tone = np.zeros((h, w), np.float32)
    for j, t in SHADE23.items():
        k = peelL if j in FRONT_L else (peelR if j in FRONT_R else 1.0)
        tone[idx == j] = lerp(.05, t, k)
    papr = (idx >= 0).astype(np.float32)
    lin = line * np.where(np.isin(idx, list(FRONT_L)), .35 + .65*peelL, 1) \
               * np.where(np.isin(idx, list(FRONT_R)), .35 + .65*peelR, 1)
    hh = max(1, int(h * rise))
    tone, papr, lin = [cv2.resize(a, (w, hh), interpolation=cv2.INTER_AREA) for a in (tone, papr, lin)]
    x0, y0 = int(CX - w/2), int(CY + 175 - hh)               # standing on a fixed base line
    bg = np.array(PAPER_BG, np.float32); ac = np.array(acc, np.float32)
    rgb = bg*(1 - tone[..., None]/1) + ac*tone[..., None]
    a_fill = (papr*alpha*255).astype(np.uint8)
    im = Image.fromarray(np.dstack([rgb.astype(np.uint8), a_fill]), "RGBA")
    base.txt.alpha_composite(im, (x0, y0))
    hot = np.clip(ac*.6 + 255*.45, 0, 255)
    la = (np.clip(lin, 0, 1)*alpha*255).astype(np.uint8)
    lim = Image.fromarray(np.dstack([np.broadcast_to(hot, lin.shape + (3,)).astype(np.uint8), la]), "RGBA")
    glow.txt.alpha_composite(lim, (x0, y0))

# ---------------- camera per step ----------------
def view_for(i, p):
    if i <= 6:  return View(0, 1.0)
    if i == 7:  e = seg(p, 0, 1); return View(45*e, lerp(1.0, 1.3, e))
    if i <= 9:  return View(45, 1.3)
    if i == 10: e = seg(p, 0, 1); return View(45*(1 - e), lerp(1.3, 2.0, e))
    if i <= 12: return View(0, 2.0)
    if i == 13: return View(0, 2.0, abs(math.cos(math.pi*seg(p, .1, .9))))
    if i == 14: return View(0, 2.0)
    if i == 15: return View(0, lerp(2.0, 3.4, seg(p, .75, 1)))
    return View(0, 3.4)

# ---------------- per-step stage ----------------
ALL = (1,)*4
def stg(p, k, n=3, w=.42):
    """Progress of the k-th of n staggered folds inside one step."""
    a = k*(1 - w)/max(1, n - 1); return seg(p, a, a + w)

def stage(i, p, tau, base, glow, acc):
    if i >= 17 and stage_seq(i, p, tau, base, glow, acc): return
    V = view_for(i, p)
    al = lambda a, b: 1 - seg(p, a, b)

    if i == 0:                                                # 1. the square draws itself
        pts = [V(q) for q in [(-150, -150), (150, -150), (150, 150), (-150, 150), (-150, -150)]]
        per = sum(math.hypot(b[0]-a[0], b[1]-a[1]) for a, b in zip(pts, pts[1:])) * seg(p, 0, .7)
        path = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            sl = math.hypot(b[0]-a[0], b[1]-a[1])
            if per <= 0: break
            t = min(1, per/sl); path.append(lerp2(a, b, t)); per -= sl
        fill(glow.cr, pts[:4], mix(PAPER_BG, acc, 0.13*seg(p, .5, 1)), seg(p, .5, 1))
        if len(path) > 1: stroke(glow.cr, path, acc, 1)
        return

    if i in (1, 2, 3, 4):                                     # 2-5. halve, open, halve, open
        u = seg(p, .05, .9)
        u2 = {1: u, 2: 1 - u}.get(i, 0); u4 = {3: u, 4: 1 - u}.get(i, None)
        faces, folds = model(u2, u4)
        draw_faces(glow, acc, faces, folds, V)
        if i == 1: arrow(glow, acc, (60, 140), (60, -130), 70, seg(p, 0, .15), al(.8, .95), V)
        if i == 3: arrow(glow, acc, (140, -60), (-130, -60), 70, seg(p, 0, .15), al(.8, .95), V)
        return

    if i in (5, 6):                                           # 6-7. round 1
        r1 = (seg(p, .05, .9), 0, 0, 0) if i == 5 else (1, stg(p, 0), stg(p, 1), stg(p, 2))
        faces, folds = model(0, 0, r1)
        draw_faces(glow, acc, faces, folds, V)
        if i == 5: fold_arrow(glow, acc, R1P[0], O, seg(p, 0, .15), al(.8, .95), V)
        else:
            for k in range(3): fold_arrow(glow, acc, R1P[k+1], O, min(1, stg(p, k)*3), 1 - seg(stg(p, k), .7, 1), V)
        return
    if i == 7:
        faces, folds = model(0, 0, ALL); draw_faces(glow, acc, faces, folds, V); return
    if i in (8, 9):                                           # 9-10. round 2 (BR on screen = (150, 0))
        r2 = (seg(p, .05, .9), 0, 0, 0) if i == 8 else (1, stg(p, 0), stg(p, 1), stg(p, 2))
        faces, folds = model(0, 0, ALL, r2)
        draw_faces(glow, acc, faces, folds, V)
        if i == 8: fold_arrow(glow, acc, R2P[0], O, seg(p, 0, .15), al(.8, .95), V)
        else:
            for k in range(3): fold_arrow(glow, acc, R2P[k+1], O, min(1, stg(p, k)*3), 1 - seg(stg(p, k), .7, 1), V)
        return
    if i == 10:
        faces, folds = model(0, 0, ALL, ALL); draw_faces(glow, acc, faces, folds, V); return
    if i in (11, 12):                                         # 12-13. round 3
        r3 = (seg(p, .05, .9), 0, 0, 0) if i == 11 else (1, stg(p, 0), stg(p, 1), stg(p, 2))
        faces, folds = model(0, 0, ALL, ALL, r3)
        draw_faces(glow, acc, faces, folds, V)
        if i == 11: fold_arrow(glow, acc, R3P[0], O, seg(p, 0, .15), al(.8, .95), V)
        else:
            for k in range(3): fold_arrow(glow, acc, R3P[k+1], O, min(1, stg(p, k)*3), 1 - seg(stg(p, k), .7, 1), V)
        return
    if i == 13:                                               # 14. flip over
        e = seg(p, .1, .9)
        if e < .5: faces, folds = model(0, 0, ALL, ALL, ALL)
        else:      faces, folds = model(0, 0, ALL, ALL, ALL, True)
        draw_faces(glow, acc, faces, folds, V)
        a = seg(p, 0, .1) * al(.85, .95)
        glow.dr.text((CX - 52, 600), "TURN OVER", font=F_CHIP, fill=WHITE + (int(230*a),))
        return
    if i in (14, 15):                                         # 15-16. round 4 on the back
        r4 = (seg(p, .05, .9), 0, 0, 0) if i == 14 else (1, stg(p, 0, 3, .36), stg(p, 1, 3, .36), stg(p, 2, 3, .36))
        faces, folds = model(0, 0, ALL, ALL, ALL, True, r4)
        draw_faces(glow, acc, faces, folds, V)
        if i == 14: fold_arrow(glow, acc, R4P[0], O, seg(p, 0, .15), al(.8, .95), V)
        else:
            for k in range(3):
                g = stg(p, k, 3, .36); fold_arrow(glow, acc, R4P[k+1], O, min(1, g*3), 1 - seg(g, .7, 1), V)
        return
    if i == 16:                                               # 17. tuck the bottom-right corner a little
        t = seg(p, .1, .9)
        faces, folds = model(0, 0, ALL, ALL, ALL, True, ALL, (t, 0, 0, 0))
        draw_faces(glow, acc, faces, folds, V)
        arrow(glow, acc, (H4 + 6, H4 + 6), (H4*.55, H4*.55), 30, seg(p, 0, .15), al(.8, .95), V)
        return
    if i == 17:                                               # 18. bring the flap behind forward
        g = seg(p, .15, .9)
        top_view_flower(glow, acc, V, (1, 0, 0, 0), (g, 0, 0, 0), (0,)*4)
        arrow(glow, acc, (H4*.7, H4*.9), (H4*1.5, H4*1.5), -40, seg(p, 0, .15), al(.8, .95), V)
        return
    if i == 18:                                               # 19. same for the other three corners
        tk = [1] + [stg(p, k, 3, .4) for k in range(3)]
        cg = [1] + [seg(stg(p, k, 3, .4), .3, 1) for k in range(3)]
        top_view_flower(glow, acc, V, tuple(min(1, t*2) for t in tk), tuple(cg), (0,)*4)
        return
    if i == 19:                                               # 20. peel one flap (left)
        g = seg(p, .15, .9)
        top_view_flower(glow, acc, V, ALL, ALL, (g, 0, 0, 0))
        arrow(glow, acc, (-H4*.9, 8), (-H4*1.7, 8), 30, seg(p, 0, .15), al(.8, .95), V)
        return
    if i == 20:                                               # 21. peel the other three
        top_view_flower(glow, acc, V, ALL, ALL, (1, stg(p, 0), stg(p, 1), stg(p, 2)))
        return
    if i == 21:                                               # 22. tilt to the front, peel the third layer
        if p < .4:
            e = seg(p, 0, .4)
            Vt = View(0, 3.4, 1.0, lerp(1, .2, e), CY + 175)
            top_view_flower(glow, acc, Vt, ALL, ALL, ALL)
            a = seg(p, 0, .08) * (1 - seg(p, .3, .4))
            glow.dr.text((CX - 110, 600), "VIEW FROM THE SIDE", font=F_CHIP, fill=WHITE + (int(230*a),))
        else:
            rise = seg(p, .4, .55)
            draw_front(base, glow, acc, seg(p, .55, .75), seg(p, .75, .95), max(.05, rise), 1)
            if p > .55:
                arrow(glow, acc, (-80, 140), (-200, 60), -40, seg(p, .55, .62), al(.73, .76), View(0, 1.0))
                arrow(glow, acc, (80, 140), (200, 60), 40, seg(p, .75, .82), al(.93, .96), View(0, 1.0))
        return
    # 23. finished lotus, gentle glow pulse + sparkles
    pulse = .85 + .15*math.sin(tau*2*math.pi/2.2)
    draw_front(base, glow, acc, 1, 1, 1, 1)
    rnd = random.Random(7)
    for k in range(16):
        x, y = CX + rnd.uniform(-360, 380), rnd.uniform(60, 620)
        if x < 480: continue
        ph = (tau*0.8 + rnd.random()) % 1; a = math.sin(ph*math.pi) * clamp(tau/.8) * pulse
        col = CYC[k % 4]
        stroke(glow.cr, [(x-6, y), (x+6, y)], col, a, 2); stroke(glow.cr, [(x, y-6), (x, y+6)], col, a, 2)

# ---------------- intro, progress, frame ----------------
def draw_intro(base, glow, tau):
    d = glow.dr
    lab = "O R I G A M I   1 0 1   //   2 D   T U T O R I A L"
    w = d.textlength(lab, font=F_LABEL)
    base.dr.text(((W_ - w)/2, 200), lab, font=F_LABEL, fill=GREY + (int(255*clamp(tau/.6)),))
    full = "LOTUS"; tw = d.textlength(full, font=F_HUGE); x = (W_ - tw)/2
    sc = scramble(full, tau, 0.3, per=0.08, lead=0.25)
    d.text((x, 240), sc, font=F_HUGE, fill=PINK + (255,))
    chips = [("1 SQUARE", ORANGE_), ("23 STEPS", PINK), ("~15 MIN", MAROON), ("3 LAYERS", RED)]
    ws = [d.textlength(c, font=F_CHIP) + 18 for c, _ in chips]
    x = (W_ - (sum(ws) + 16*3)) / 2
    for n, ((c, col), wv) in enumerate(zip(chips, ws)):
        if tau > 1.4 + n*0.2: chip(base, glow, int(x), 410, c, col, True)
        x += wv + 16

def draw_progress(glow, base, step_i, p_step):
    n, x0, x1, y, gap = NSTEP, 40, 1240, 668, 5
    w = (x1 - x0 - gap*(n - 1)) / n
    for i in range(n):
        x = x0 + i*(w + gap)
        base.cr.rectangle(x, y, w, 5); base.cr.set_source_rgba(1, 1, 1, 0.07); base.cr.fill()
        f = 1 if i < step_i else (p_step if i == step_i else 0)
        if f > 0:
            glow.cr.rectangle(x, y, w*f, 5); glow.cr.set_source_rgba(*rgb1(acc_for(i), .95)); glow.cr.fill()
        base.dr.text((x, y + 12), f"{i+1:02d}", font=F_LABEL, fill=GREY if i > step_i else WHITE)

def render(t):
    base, glow = Layer(), Layer()
    fade = 1.0
    if t < INTRO_T:
        draw_intro(base, glow, t)
        fade = clamp(t/0.6) * (1 - seg(t, INTRO_T - .5, INTRO_T))
    else:
        i = max(k for k in range(NSTEP) if STARTS[k] <= t)
        info = STEPS[i]; tau = t - STARTS[i]; dur = info["dur"]
        acc = acc_for(i)
        if i == 0: fade = clamp(tau/.5)
        if i == NSTEP - 1: fade = 1 - seg(tau, dur - .7, dur)
        p = clamp((tau - .9) / (dur - 2.2))
        draw_card(base, glow, info, f"{i+1:02d} / {NSTEP}", acc, tau)
        stage(i, p, tau, base, glow, acc)
        glow.dr.text((480, 52), f"F I G .  {i+1:02d}   //   L O T U S", font=F_LABEL, fill=GREY + (160,))
        draw_progress(glow, base, i, clamp(tau/dur))
    b = base.premult(); g = glow.premult()
    img = BG_IMG*(1 - b[..., 3:4]) + b[..., :3]
    img = img*(1 - g[..., 3:4]) + g[..., :3]
    img += blur(g[..., :3], 10)*0.9 + blur(g[..., :3], 30)*0.6
    return (np.clip(img*fade, 0, 1)*255).astype(np.uint8)

def encode(path, f0, f1):
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                           "-s", f"{W_}x{H_}", "-r", str(FPS), "-i", "-", "-c:v", "libx264",
                           "-pix_fmt", "yuv420p", "-crf", "18", "-preset", "medium", path], stdin=subprocess.PIPE)
    for f in range(f0, f1):
        ff.stdin.write(render(f/FPS).tobytes())
    ff.stdin.close(); ff.wait()

# =====================================================================================
# Steps 18-23 from Mohit's new 11-panel sequence (9 Dec 2026), traced exactly.
# Panels 1-2 are already covered by steps 16-17 above.
#   18 = panel 3, 19 = panel 4, 20 = panel 5, 21 = panel 6,
#   22 = panels 7 (turn sideways) -> 8 -> 9 (peel front) -> 10 (peel sides), 23 = panel 11.
# Each panel becomes: dim fill (paper) on the base layer + its own lines and arrows glowing.
# Changes between panels are revealed from the middle outwards, so new flaps appear to
# come out from underneath the paper ("everything unfolds from the bottom").
# =====================================================================================
SEQ_SRC = "/mnt/user-data/uploads/314cdc13-image.png"
SEQ_BOX = np.load("seq/boxes.npy") if __import__("os").path.exists("seq/boxes.npy") else None
TOP_SCALE, FRONT_SCALE = 5.0, 4.6
FRONT_BASE = CY + 175
_panels = {}

def panel(k):
    """Panel k (1..11) as full-frame float arrays: fill tone and glowing line strength."""
    if k in _panels: return _panels[k]
    g = cv2.imread(SEQ_SRC, 0)
    x, y, w, h, _ = SEQ_BOX[k-1]; pad = 4
    crop = g[y-pad:y+h+pad, x-pad:x+w+pad]
    sc = TOP_SCALE if k <= 7 else FRONT_SCALE
    up = cv2.resize(crop, None, fx=sc*2, fy=sc*2, interpolation=cv2.INTER_CUBIC)   # 2x supersample
    line = np.clip((190 - up.astype(np.float32))/110, 0, 1)
    # paper = everything inside the outer outline (flood the white outside from the border)
    ink = (up < 200).astype(np.uint8)
    ink = cv2.dilate(ink, np.ones((3, 3), np.uint8))
    outside = np.zeros((ink.shape[0]+2, ink.shape[1]+2), np.uint8)
    flood = (1 - ink).astype(np.uint8)*255
    cv2.floodFill(flood, outside, (0, 0), 128)
    paper = (flood != 128).astype(np.float32)
    tone = np.where(up < 228, .26, .15).astype(np.float32) * paper      # grey face / white (back) face
    tone = cv2.resize(tone, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    line = cv2.resize(line, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
    line = np.clip(line*1.5, 0, 1)
    hh, ww = tone.shape
    # where to put it: top views centred on the square (template match with panel 1),
    # side views centred left-right and standing on one base line
    if k <= 7:
        ref = g[SEQ_BOX[0][1]:SEQ_BOX[0][1]+SEQ_BOX[0][3], SEQ_BOX[0][0]:SEQ_BOX[0][0]+SEQ_BOX[0][2]]
        if k == 1: mx, my = pad, pad
        else:
            r = cv2.matchTemplate(crop, ref[6:-6, 6:-6], cv2.TM_SQDIFF)
            _, _, (mx, my), _ = cv2.minMaxLoc(r); mx, my = mx - 6, my - 6
        cxp = (mx + SEQ_BOX[0][2]/2)*sc; cyp = (my + SEQ_BOX[0][3]/2)*sc
        x0, y0 = int(CX - cxp), int(CY - cyp)
    else:
        ys, xs = np.where(tone > 0)
        x0 = int(CX - (xs.min() + xs.max())/2); y0 = int(FRONT_BASE - ys.max())
    T = np.zeros((H_, W_), np.float32); L_ = np.zeros((H_, W_), np.float32)
    ys0, xs0 = max(0, y0), max(0, x0); ys1, xs1 = min(H_, y0+hh), min(W_, x0+ww)
    T[ys0:ys1, xs0:xs1] = tone[ys0-y0:ys1-y0, xs0-x0:xs1-x0]
    L_[ys0:ys1, xs0:xs1] = line[ys0-y0:ys1-y0, xs0-x0:xs1-x0]
    _panels[k] = (T, L_)
    return _panels[k]

YYf, XXf = np.mgrid[0:H_, 0:W_].astype(np.float32)
def reveal(a, b, e, cx=CX, cy=CY, R=330, from_bottom=False):
    """Blend panel a -> b. New paper grows outward from the centre (or up from the base)."""
    Ta, La = a; Tb, Lb = b
    if from_bottom: d = (FRONT_BASE + 10 - YYf) / R
    else: d = np.hypot(XXf - cx, YYf - cy) / R
    m = np.clip((-.1 + 1.25*e - d) / .15 + .5, 0, 1)
    return Ta*(1 - m) + Tb*m, La*(1 - m) + Lb*m

def squash(P, sy, base):
    """Squash a panel vertically about a base line (used to turn the lotus sideways)."""
    T, L_ = P; M = np.float32([[1, 0, 0], [0, sy, base*(1 - sy)]])
    return (cv2.warpAffine(T, M, (W_, H_)), cv2.warpAffine(L_, M, (W_, H_)))

def paint(base, glow, acc, P, alpha=1.0):
    T, L_ = P
    ac = np.array(acc, np.float32); bg = np.array(PAPER_BG, np.float32)
    rgb = bg + (ac - bg)*np.clip(T, 0, 1)[..., None]
    a = ((T > 0)*alpha*255).astype(np.uint8)
    base.txt.alpha_composite(Image.fromarray(np.dstack([rgb.astype(np.uint8), a]), "RGBA"))
    hot = np.clip(ac*.6 + 255*.45, 0, 255).astype(np.uint8)
    la = (np.clip(L_, 0, 1)*alpha*255).astype(np.uint8)
    glow.txt.alpha_composite(Image.fromarray(np.dstack([np.broadcast_to(hot, L_.shape + (3,)), la]), "RGBA"))

# ---- vector version of the panels: clean polygons, no arrows ----
_vec = {}
LINE_T = 196                                     # darker than this = a line (faint creases too)
def panel_vec(k):
    """Panel k as crisp polygons. Each paper region between Mohit's lines becomes one polygon
    (grown to the middle of the line so neighbours share one edge). Arrows are not paper,
    so they are left out."""
    if k in _vec: return _vec[k]
    g = cv2.imread(SEQ_SRC, 0)
    x, y, w, h, _ = SEQ_BOX[k-1]; pad = 4
    crop = g[y-pad:y+h+pad, x-pad:x+w+pad]
    U = 8                                                    # work 8x bigger for smooth outlines
    up = cv2.resize(crop, None, fx=U, fy=U, interpolation=cv2.INTER_CUBIC)
    ink = (up < LINE_T).astype(np.uint8)
    flood = ((1 - cv2.dilate(ink, np.ones((5, 5), np.uint8)))*255).astype(np.uint8)
    msk = np.zeros((flood.shape[0]+2, flood.shape[1]+2), np.uint8)
    cv2.floodFill(flood, msk, (0, 0), 128)
    inside = (flood != 128)
    reg = ((up >= LINE_T) & inside).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(reg, 4)
    sc = TOP_SCALE if k <= 7 else FRONT_SCALE
    polys = []
    for r in range(1, n):
        if st[r, 4] < 60: continue                         # specks
        m = (lab == r).astype(np.uint8)
        cs0, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        per = sum(cv2.arcLength(c0, True) for c0 in cs0)
        if 2*st[r, 4]/max(per, 1) < 14: continue           # thin strips = gaps beside arrows, not paper
        grey = up[lab == r].mean() < 232                   # grey face vs white (back) face
        m = cv2.dilate(m, np.ones((9, 9), np.uint8))       # reach the middle of the line
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cs, key=cv2.contourArea)
        c = cv2.approxPolyDP(c, 6.0, True)[:, 0, :].astype(np.float32) / U
        polys.append((c, .26 if grey else .15))
    # placement, same as the traced version: squares line up, side views stand on one base line
    if k <= 7:
        ref = g[SEQ_BOX[0][1]:SEQ_BOX[0][1]+SEQ_BOX[0][3], SEQ_BOX[0][0]:SEQ_BOX[0][0]+SEQ_BOX[0][2]]
        if k == 1: mx, my = pad, pad
        else:
            rr = cv2.matchTemplate(crop, ref[6:-6, 6:-6], cv2.TM_SQDIFF)
            _, _, (mx, my), _ = cv2.minMaxLoc(rr); mx, my = mx - 6, my - 6
        ox, oy = CX - (mx + SEQ_BOX[0][2]/2)*sc, CY - (my + SEQ_BOX[0][3]/2)*sc
    else:
        allp = np.vstack([p for p, _ in polys])
        ox = CX - (allp[:, 0].min() + allp[:, 0].max())/2*sc; oy = FRONT_BASE - allp[:, 1].max()*sc
    out = [([(ox + px*sc, oy + py*sc) for px, py in p], t) for p, t in polys]
    out.sort(key=lambda q: -abs(cv2.contourArea(np.float32(q[0]))))   # big shapes first, small on top
    _vec[k] = out
    return out

def draw_vec(glow, acc, k, sy=1.0, base=None, clip=None, alpha=1.0):
    """Draw panel k: dim paper fill + crisp neon edge, like the engine's faces."""
    cr = glow.cr
    if clip:
        cr.save(); clip(cr); cr.clip()
    for pts, tone in panel_vec(k):
        if sy != 1.0: pts = [(x, base + (y - base)*sy) for x, y in pts]
        fill(cr, pts, mix(PAPER_BG, acc, tone), alpha)
        stroke(cr, pts, acc, alpha, 2.2, close=True)
    if clip: cr.restore()

def circle(cx, cy, r):
    return lambda cr: (cr.new_path(), cr.arc(cx, cy, max(.1, r), 0, 2*math.pi))

def grow(glow, acc, a, b, e, cx=CX, cy=CY, R=330):
    """Panel a, with panel b opening out over it from the middle (new flaps come from underneath)."""
    if e < 1: draw_vec(glow, acc, a)
    if e > 0: draw_vec(glow, acc, b, clip=None if e >= 1 else circle(cx, cy, R*e))

# ---- steps 18-23: real unfolds with the engine (Mohit's captioned sequence, 9 Dec) ----
def fold_poly(pts, a, b, u):
    """Fold polygon pts over the hinge line a-b by u (0 = flat/open, 1 = folded right over).
    Same cos() trick as the engine: the flap shortens, stands up at 90 deg, then lands mirrored."""
    ax, ay = a; dx, dy = b[0]-ax, b[1]-ay; L = math.hypot(dx, dy) or 1
    nx, ny = -dy/L, dx/L
    c = math.cos(math.pi*u); out = []
    for x, y in pts:
        d = (x-ax)*nx + (y-ay)*ny
        out.append((x - nx*d*(1-c), y - ny*d*(1-c)))
    return out, c

def draw_flap(glow, acc, V, pts, a, b, u, tone=.30):
    """A paper flap hinged on a-b, unfolding as u goes 1 -> 0 (back side shows while flipped)."""
    if u >= .999: return
    fp, c = fold_poly(pts, a, b, u)
    pp = [V(q) for q in fp]
    fill(glow.cr, pp, mix(PAPER_BG, acc, tone if c >= 0 else .14), 1.0)
    stroke(glow.cr, pp, acc, 1.0, 2.2, close=True)
    stroke(glow.cr, [V(a), V(b)], acc, .7, 1.6, [7, 6])            # hinge = fold line

def corner_flap(sx, sy):
    """Corner flap under the tucked corner: hinged on the tuck line, points out past the corner."""
    h = H4; a, b = (sx*h, sy*h*.45), (sx*h*.45, sy*h)
    return [a, (sx*h*1.2, sy*h*1.2), b], a, b

def edge_flap(ex, ey):
    """2nd-layer petal: hinged on the square's edge, opens outward to a point."""
    h = H4; px, py = -ey, ex
    a = (ex*h + px*h*.5, ey*h + py*h*.5); b = (ex*h - px*h*.5, ey*h - py*h*.5)
    return [a, (ex*h*1.62, ey*h*1.62), b], a, b

EDGES2 = [(1, 0), (0, -1), (-1, 0), (0, 1)]                        # right first (Mohit's panel 5)

def top_view2(glow, acc, V, tucks, cu, eu):
    """Small square (engine faces) with flaps unfolding out from underneath.
    cu / eu: how far each corner / edge flap has unfolded (0 = still under, 1 = fully out)."""
    for (ex, ey), g in zip(EDGES2, eu):                            # under the square
        if g > 0:
            pts, a, b = edge_flap(ex, ey); draw_flap(glow, acc, V, pts, a, b, 1 - g, .24)
    for (sx, sy), g in zip(CORNERS, cu):
        if g > 0:
            pts, a, b = corner_flap(sx, sy); draw_flap(glow, acc, V, pts, a, b, 1 - g, .30)
    faces, folds = model(0, 0, ALL, ALL, ALL, True, ALL, tucks)
    draw_faces(glow, acc, faces, folds, V)

# side view, from Mohit's full-size final drawing (no arrows): crown pieces + the three
# 3rd-layer petals (bottom diamond, left wing, right wing), all as clean polygons.
FINAL_SRC = "/mnt/user-data/uploads/89822771-image.png"
_side = None
def side_parts():
    global _side
    if _side is not None: return _side
    g = cv2.imread(FINAL_SRC, 0)[:290]                         # drawing only, not the caption
    U = 4; LT = 150
    up = cv2.resize(g, None, fx=U, fy=U, interpolation=cv2.INTER_CUBIC)
    ink = (up < LT).astype(np.uint8)
    flood = ((1 - cv2.dilate(ink, np.ones((3, 3), np.uint8)))*255).astype(np.uint8)
    mk = np.zeros((flood.shape[0]+2, flood.shape[1]+2), np.uint8); cv2.floodFill(flood, mk, (0, 0), 128)
    reg = ((up >= LT) & (flood != 128)).astype(np.uint8)
    n, lab, st, cen = cv2.connectedComponentsWithStats(reg, 4)
    crown, petals = [], []
    for r in range(1, n):
        if st[r, 4] < 80: continue
        m = cv2.dilate((lab == r).astype(np.uint8), np.ones((7, 7), np.uint8))   # meet neighbours mid-line
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        big = max(cs, key=cv2.contourArea)
        if cv2.contourArea(big) > 3*st[r, 4]: continue        # a thin ring round the outline, not a piece
        c = cv2.approxPolyDP(big, 2.5, True)[:, 0, :].astype(np.float32)/U
        (petals if cen[r][1]/U > 215 else crown).append(c)  # below the crown's base = 3rd-layer petal
    allc = np.vstack(crown)
    sc = 1.6
    ox = CX - (allc[:, 0].min() + allc[:, 0].max())/2*sc; oy = FRONT_BASE - allc[:, 1].max()*sc
    P = lambda c: [(ox + x*sc, oy + y*sc) for x, y in c]
    crown_p = sorted([(P(c), .22) for c in crown], key=lambda q: -abs(cv2.contourArea(np.float32(q[0]))))
    # crown outline, used to find each petal's hinge (its edge that touches the crown)
    cm = np.zeros((H_, W_), np.uint8)
    for pts, _ in crown_p: cv2.fillPoly(cm, [np.int32(pts)], 1)
    cm = cv2.dilate(cm, np.ones((7, 7), np.uint8))
    out = []
    for c in petals:
        pts = P(c); best, bl = None, 0
        for k in range(len(pts)):
            p0, p1 = pts[k], pts[(k+1) % len(pts)]
            mx, my = int((p0[0]+p1[0])/2), int((p0[1]+p1[1])/2)
            if 0 <= my < H_ and 0 <= mx < W_ and cm[my, mx]:
                L = math.hypot(p1[0]-p0[0], p1[1]-p0[1])
                if L > bl: best, bl = (p0, p1), L
        out.append((pts, .28, best, np.mean([q[0] for q in pts])))
    out.sort(key=lambda q: abs(q[3] - CX))                       # bottom diamond first, then the wings
    _side = (crown_p, out)
    return _side

def side_view(glow, acc, us, sy=1.0):
    crown, petals = side_parts()
    I = lambda q: q
    if sy != 1.0: I = lambda q: (q[0], FRONT_BASE + (q[1] - FRONT_BASE)*sy)
    for (pts, t, (a, b), _), u in zip(petals, us):                  # behind the crown
        if u < .999:
            fp, c = fold_poly(pts, a, b, u)
            pp = [I(q) for q in fp]
            fill(glow.cr, pp, mix(PAPER_BG, acc, max(t, .2) if c >= 0 else .14), 1.0)
            stroke(glow.cr, pp, acc, 1.0, 2.2, close=True)
    for pts, t in crown:                                        # paper first, so no gaps show
        fill(glow.cr, [I(q) for q in pts], mix(PAPER_BG, acc, t), 1.0)
    for pts, t in crown:                                        # then every edge, crisp
        stroke(glow.cr, [I(q) for q in pts], acc, 1.0, 2.2, close=True)

def stage_seq(i, p, tau, base, glow, acc):
    V = View(0, 3.4)
    if i == 17:                                                      # 18. thumb on the tuck, unfold the corner under it
        top_view2(glow, acc, V, (1, 0, 0, 0), (seg(p, .1, .9), 0, 0, 0), (0,)*4); return True
    if i == 18:                                                      # 19. other three: tuck slightly, then unfold from under
        tk = [1] + [seg(stg(p, k, 3, .45), 0, .45) for k in range(3)]
        cu = [1] + [seg(stg(p, k, 3, .45), .5, 1) for k in range(3)]
        top_view2(glow, acc, V, tuple(tk), tuple(cu), (0,)*4); return True
    if i == 19:                                                      # 20. 2nd layer: first petal (right)
        top_view2(glow, acc, V, ALL, ALL, (seg(p, .1, .9), 0, 0, 0)); return True
    if i == 20:                                                      # 21. the other three 2nd-layer petals
        top_view2(glow, acc, V, ALL, ALL, (1, stg(p, 0), stg(p, 1), stg(p, 2))); return True
    if i == 21:                                                      # 22. flat -> sideways, then the 3rd layer
        n = len(side_parts()[1])
        if p < .26:
            e = seg(p, 0, .26)
            if e < .5:
                Vt = View(0, 3.4, 1.0, lerp(1, .15, e*2), FRONT_BASE)
                top_view2(glow, acc, Vt, ALL, ALL, ALL)
            else:
                side_view(glow, acc, [1]*n, lerp(.15, 1, e*2 - 1))
            a = seg(p, 0, .05)*(1 - seg(p, .22, .26))
            glow.dr.text((CX - 95, 610), "TURN IT SIDEWAYS", font=F_CHIP, fill=WHITE + (int(230*a),))
            return True
        first = 1 - seg(p, .34, .58)
        rest = 1 - seg(p, .64, .92)
        side_view(glow, acc, [first] + [rest]*(n - 1)); return True
    if i == 22:                                                      # 23. it opens into the finished lotus
        n = len(side_parts()[1]); side_view(glow, acc, [0]*n)
        pulse = .85 + .15*math.sin(tau*2*math.pi/2.2)
        rnd = random.Random(7)
        for k in range(16):
            x, y = CX + rnd.uniform(-360, 380), rnd.uniform(60, 620)
            if x < 480: continue
            ph = (tau*0.8 + rnd.random()) % 1; a = math.sin(ph*math.pi)*seg(tau, .8, 1.6)*pulse
            col = CYC[k % 4]
            stroke(glow.cr, [(x-6, y), (x+6, y)], col, a, 2); stroke(glow.cr, [(x, y-6), (x, y+6)], col, a, 2)
        return True
    return False

if __name__ == "__main__":
    if sys.argv[1:2] == ["--steps"]:                      # one still per step, at the end of its action
        for k in range(NSTEP):
            d = STEPS[k]["dur"]; ts = STARTS[k] + d - .6
            Image.fromarray(render(ts)).save(f"st_{k+1:02d}.png")
    elif sys.argv[1:2] == ["--preview"]:
        for n, ts in enumerate(float(x) for x in sys.argv[2].split(",")):
            Image.fromarray(render(ts)).save(f"pv_{n:02d}.png")
    elif sys.argv[1:2] == ["--tail"]:                     # frames from step 18 to the end, in K parts
        k, K_ = int(sys.argv[2]), int(sys.argv[3])
        s0 = int(round(STARTS[17]*FPS)); Nf = int(TOTAL*FPS)
        a = s0 + (Nf - s0)*k//K_; b = s0 + (Nf - s0)*(k+1)//K_
        encode(f"tail{k}.mp4", a, b)
    elif sys.argv[1:2] == ["--part"]:
        k, K_ = int(sys.argv[2]), int(sys.argv[3])
        Nf = int(TOTAL*FPS); a, b = Nf*k//K_, Nf*(k+1)//K_
        encode(f"part{k}.mp4", a, b)
    else:
        print("TOTAL", TOTAL)


