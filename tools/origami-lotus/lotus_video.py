"""Animate the lotus tutorial from the traced step drawings (lotus_engine.py).

Every step = a short TRANSITION from the previous drawing to this one, then a HOLD
on this step's drawing. The transition kind depends on the fold:
  sweep   : the new drawing wipes in along the fold direction (one corner / one edge)
  inward  : wipes in from all four corners towards the centre (all corners at once)
  outward : wipes in from the centre outwards (petals growing / peeling)
  rotate  : the paper turns 45 degrees
  flip    : the paper squeezes to a line, then opens as the other side
  tilt    : top view sinks down as the front view rises (step 22)
Run: python3 lotus_video.py <part> <parts>   -> writes part<k>.mp4
"""
import sys, math, subprocess, numpy as np, cv2
import lotus_engine as E

FPS = 30
W, H = E.W, E.H
CX, CY = 1290, 530

# (kind, direction) per step; direction = where the moving paper travels (screen y points down)
MOVES = {
 1: ("fade", None), 2: ("sweep", (0, -1)), 3: ("sweep", (0, 1)), 4: ("sweep", (-1, 0)), 5: ("sweep", (1, 0)),
 6: ("sweep", (-1, -1)), 7: ("inward", None), 8: ("rotate", None), 9: ("sweep", (-1, -1)), 10: ("inward", None),
 11: ("rotate", None), 12: ("sweep", (-1, -1)), 13: ("inward", None), 14: ("flip", None), 15: ("sweep", (0, -1)),
 16: ("inward", None), 17: ("sweep", (1, -1)), 18: ("sweep", (-1, 1)), 19: ("outward", None), 20: ("sweep", (-1, 0)),
 21: ("outward", None), 22: ("tilt", None), 23: ("outward", None),
}
def durations(n):                       # (transition seconds, hold seconds)
    if n == 1: return 1.0, 2.5
    if n in (22, 23): return 2.0, (5.0 if n == 23 else 2.8)
    if n in (18,): return 1.8, 3.0      # the tricky reverse fold gets a bit more time
    return 1.4, 2.6

def ease(t): return t*t*(3 - 2*t)       # smoothstep: slow start, slow end

# ---- caches: each step's art (float 0..1 RGB, full frame) and its UI at a few progress levels ----
ART, UI = {}, {}
def art(n, col_step=None):
    key = (n, col_step or n)                 # same drawing can be shown in another step's colour
    if key not in ART:
        for k in [k for k in ART if abs(k[0] - n) > 2]: del ART[k]
        ART[key] = np.asarray(E.draw_art(n, col_step), np.float32) / 255
    return ART[key]
def ui(n, p):
    q = round(p * 20) / 20              # 21 levels is smooth enough for the bar
    if (n, q) not in UI:
        for key in [k for k in UI if k[0] != n]: del UI[key]   # keep only the current step: saves memory
        UI[(n, q)] = np.asarray(E.draw_ui(n, q), np.uint8)
    return UI[(n, q)].astype(np.float32) / 255

YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
RX, RY = XX - CX, YY - CY

def bbox_r(a):
    m = a.max(2) > .02; ys, xs = np.where(m)
    return max(abs(xs - CX).max(), abs(ys - CY).max(), 1)

def soft(x, edge, width=.12):           # 0 before the edge, 1 after, soft in between
    return np.clip((x - edge) / width + .5, 0, 1)

def transform(a, angle=0, sx=1, sy=1, anchor=(CX, CY)):
    M = cv2.getRotationMatrix2D(anchor, angle, 1)
    M[:, :2] = M[:, :2] @ np.diag([sx, sy]) if angle == 0 else M[:, :2]
    if angle == 0:
        M = np.float32([[sx, 0, anchor[0]*(1-sx)], [0, sy, anchor[1]*(1-sy)]])
    return cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR)

def transition(n, t):
    """Art for step n at transition time t (0..1)."""
    kind, d = MOVES[n]; new = art(n); old = art(n-1, n) if n > 1 else new*0
    e = ease(t)
    if kind == "fade": return new * e, None
    r = max(bbox_r(old), bbox_r(new))
    if kind == "sweep":
        dx, dy = d; L = math.hypot(dx, dy); dx, dy = dx/L, dy/L
        p = (RX*dx + RY*dy) / r                          # -1 at the start side .. +1 at the far side
        m = 1 - soft(p, -1.15 + 2.3*e)                   # new paper revealed behind the moving front
        return old*(1-m[..., None]) + new*m[..., None], ("line", d, -1.15 + 2.3*e, r)
    if kind == "inward":
        p = np.maximum(abs(RX), abs(RY)) / r + 0*RX      # square distance: corners first
        p = (abs(RX) + abs(RY)) / (r*1.4)
        m = soft(p, 1.05 - 1.1*e)
        return old*(1-m[..., None]) + new*m[..., None], None
    if kind == "outward":
        p = np.hypot(RX, RY) / (r*1.45)
        m = 1 - soft(p, -.05 + 1.1*e)
        return old*(1-m[..., None]) + new*m[..., None], None
    if kind == "rotate":
        so, sn = bbox_r(old), bbox_r(new)
        k = 1 + (sn/so*1.0 - 1) * e                      # grow/shrink towards the new size
        rot = transform(old, 0, k, k); rot = cv2.warpAffine(rot, cv2.getRotationMatrix2D((CX, CY), -45*e, 1), (W, H))
        f = soft(np.float32(e), .7, .3)
        return rot*(1-f) + new*f, None
    if kind == "flip":
        if e < .5: return transform(old, 0, max(.02, 1-2*e), 1), None
        return transform(new, 0, max(.02, 2*e-1), 1), None
    if kind == "tilt":
        if e < .5:
            return transform(old, 0, 1, max(.05, 1-1.9*e), (CX, CY + bbox_r(old)*.6)) * (1-e*1.6), None
        base_y = CY + bbox_r(new)*.75
        return transform(new, 0, 1, max(.05, (e-.5)*2), (CX, base_y)), None

def draw_line_overlay(a, info, alpha):
    """Dashed fold line at the moving front, plus a small arrow showing the direction."""
    if not info or alpha <= 0: return a
    _, (dx, dy), edge, r = info; L = math.hypot(dx, dy); dx, dy = dx/L, dy/L
    px, py = -dy, dx                                     # perpendicular to the motion
    ox, oy = CX + dx*edge*r, CY + dy*edge*r
    ov = np.zeros_like(a)
    for s in np.arange(-1.1, 1.1, .08):                  # dashes along the front
        x1, y1 = ox + px*r*s, oy + py*r*s; x2, y2 = ox + px*r*(s+.045), oy + py*r*(s+.045)
        cv2.line(ov, (int(x1), int(y1)), (int(x2), int(y2)), (1, 1, 1), 3, cv2.LINE_AA)
    ax, ay = CX - dx*r*.35, CY - dy*r*.35                # arrow through the centre, in the fold direction
    bx, by = CX + dx*r*.35, CY + dy*r*.35
    cv2.arrowedLine(ov, (int(ax), int(ay)), (int(bx), int(by)), (1, 1, 1), 4, cv2.LINE_AA, tipLength=.18)
    return np.maximum(a, ov * alpha * .85)

def compose(base, a):
    small = cv2.resize(a, (W//4, H//4), interpolation=cv2.INTER_AREA)
    glow = cv2.resize(cv2.GaussianBlur(small, (0, 0), 4.5), (W, H)) * .8
    screen = 1 - (1 - base)*(1 - a)
    return np.clip(screen + glow, 0, 1)

def timeline():
    """List of (step, kind 'trans'|'hold', t 0..1, progress 0..1) for every frame."""
    fr = []
    for n in range(1, E.TOTAL+1):
        tr, ho = durations(n); total = tr + ho
        nt, nh = int(tr*FPS), int(ho*FPS)
        for i in range(nt): fr.append((n, "trans", i/nt, (i/FPS)/total))
        for i in range(nh): fr.append((n, "hold", 1.0, (tr + i/FPS)/total))
    return fr

if __name__ == "__main__":
    k, parts = int(sys.argv[1]), int(sys.argv[2])
    fr = timeline(); per = math.ceil(len(fr)/parts); mine = fr[k*per:(k+1)*per]
    print(f"total frames {len(fr)} ({len(fr)/FPS:.1f}s); part {k}: {len(mine)}", flush=True)
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                           "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
                           "-pix_fmt", "yuv420p", f"part{k}.mp4"], stdin=subprocess.PIPE)
    for j, (n, kind, t, p) in enumerate(mine):
        if kind == "trans":
            a, info = transition(n, t)
            a = draw_line_overlay(a, info, min(1, t*4, (1-t)*4))
        else:
            a = art(n)
        ff.stdin.write((compose(ui(n, p), a)*255).astype(np.uint8).tobytes())
        if j % 150 == 0: print(k, j, flush=True)
    ff.stdin.close(); ff.wait(); print("done", k)
