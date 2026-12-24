#!/usr/bin/env python3
"""2D mock from underneath (window off), hood center, to scale: driver rev D (now) vs a proposed rev E with the
8 JST PH sockets in line with the strip lanes. Writes enclosure/flat/images/reve_mock.png.
All positions in hood mm: x from the hood center (+ = right seen from below), y from the front face."""
import math, os, subprocess

IN = 25.4
W = 6 * IN
TA, LEG = IN / 8, 0.75 * IN
PL_Y = ((W - 5.73 * IN) / 2, W - (W - 5.73 * IN) / 2)
LANES = [(16.4, 26.4), (52.9, 62.9), (89.5, 99.5), (126.0, 136.0)]
SY = [(a + b) / 2 for a, b in LANES]
X1 = 2.75 * IN / 2                      # strip start (gap 2.75 in)
PH_W, PH_D, PH_OUT = 11.9, 7.6, 4.5
SO = [(0, 0.40 * IN), (0, W - 0.40 * IN)]   # center edge-bolt standoffs, M4 hex 7 mm AF
SO_R = 7 / math.cos(math.radians(30)) / 2
DC_XO = 34.5
XR = 62.0
K = 5.4

out = []
def add(s): out.append(s)
def A(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')

def panel(X0, Y0, title, sub, draw):
    def P(x, y): return X0 + (x + XR) * K, Y0 + (W - y) * K
    def rect(x0, y0, x1, y1, **a):
        (a0, b0), (a1, b1) = P(x0, y0), P(x1, y1)
        add(f'<rect x="{min(a0, a1):.1f}" y="{min(b0, b1):.1f}" width="{abs(a1 - a0):.1f}" height="{abs(b1 - b0):.1f}" {A(a)}/>')
    def poly(pts, **a): add(f'<polygon points="{" ".join("%.1f,%.1f" % P(*p) for p in pts)}" {A(a)}/>')
    def pline(pts, c="#444", w=1.0, d=None): add(f'<polyline points="{" ".join("%.1f,%.1f" % P(*p) for p in pts)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
    def circ(x, y, r, **a): add('<circle cx="%.1f" cy="%.1f" r="%.1f" %s/>' % (*P(x, y), r * K, A(a)))
    def t(x, y, s, sz=11, c="#111", anc="middle", wt="normal"): text(*P(x, y), s, sz, c, anc, wt)
    def hexa(x, y, **a): poly([(x + SO_R * math.cos(math.radians(60 * i)), y + SO_R * math.sin(math.radians(60 * i))) for i in range(6)], **a)
    g = dict(rect=rect, poly=poly, pline=pline, circ=circ, t=t, hexa=hexa)
    text(X0, Y0 - 46, title, 18, anc="start", wt="bold")
    text(X0, Y0 - 24, sub, 12, "#444", "start")
    rect(-XR, 0, XR, W, fill="#c8cacd")                                        # L walls
    rect(-XR, PL_Y[0], XR, PL_Y[1], fill="#2b2c30")                             # plate underside
    for y0, y1 in ((TA, LEG), (W - LEG, W - TA)):                               # L top legs over the plate (no screws here)
        rect(-XR, y0, XR, y1, fill="#d9534f", fill_opacity="0.13", stroke="#d9534f", stroke_opacity="0.5", stroke_dasharray="4,3")
    t(-XR + 2, LEG - 2.5, "L top leg above the plate: no plate screws", 10, "#e99", "start")
    t(-XR + 2, W - LEG + 1.2, "L top leg above the plate: no plate screws", 10, "#e99", "start")
    for k, (y0, y1) in enumerate(LANES):
        for s in (-1, 1):
            rect(s * X1, y0, s * XR, y1, fill="#ece8da", stroke="#b9b39c")
            x = X1 + IN / 2
            while x < XR:
                rect(s * x - 2.5, (y0 + y1) / 2 - 2.5, s * x + 2.5, (y0 + y1) / 2 + 2.5, fill="#f4d35e", stroke="#a88"); x += IN
            rect(s * (X1 + 0.6), SY[k] - 3.6, s * (X1 + 3.2), SY[k] + 3.6, fill="#c98b2b")      # strip-end pads
        t(-XR + 1.5, SY[k] - 1.3, "strip " + "ABCD"[k], 10, "#333", "start")
    for x, y in SO: hexa(x, y, fill="#c9a43a", stroke="#7a5")
    draw(g)
    t(XR - 2, 3.5, "FRONT", 11, "#333", "end", "bold"); t(XR - 2, W - 2.5, "BACK", 11, "#333", "end", "bold")
    pline([P(-X1, -3)[0:2] and (-X1, -3), (X1, -3)], "#222", 1.2) if False else None
    return P

def hole(g, x, y, c="#888", note=None):
    g["circ"](x, y, 3.1, fill="#555", stroke=c, stroke_width=1.5)
    g["circ"](x, y, 1.6, fill="#ddd")

def sockets(g, ys):
    for s in (-1, 1):
        for k, y in enumerate(ys):
            g["rect"](s * (23 - PH_D), y - PH_W / 2, s * 23, y + PH_W / 2, fill="#f2f2f2", stroke="#888")
            g["rect"](s * 23, y - PH_W / 2 + 0.3, s * (23 + PH_OUT), y + PH_W / 2 - 0.3, fill="#3a3a3a", stroke="#111")
            g["t"](s * (23 - PH_D / 2), y - 1.4, "ABCD"[k], 11, "#000", wt="bold")

def cover(g, y0, y1, notch=None):
    pts = [(-DC_XO, y0), (DC_XO, y0), (DC_XO, y1)]
    if notch:                                                  # wrap around the back standoff
        cx, cy, r = notch
        pts += [(cx + r + 1.5, y1)]
        pts += [(cx + r * math.cos(math.radians(a)), cy - r * math.sin(math.radians(a))) for a in range(0, 181, 15)]
        pts += [(cx - r - 1.5, y1)]
    pts += [(-DC_XO, y1)]
    g["poly"](pts, fill="#18181b", fill_opacity="0.30", stroke="#000", stroke_width=1.6)

def blk(g, x0, y0, x1, y1, label, c="#6d8f6d", sz=9):
    g["rect"](x0, y0, x1, y1, fill=c, fill_opacity="0.85", stroke="#234", stroke_width=0.8)
    if label:
        for i, line in enumerate(label.split("|")):
            g["t"]((x0 + x1) / 2, (y0 + y1) / 2 + 1.2 - i * 2.6 + (len(label.split("|")) - 1) * 1.3, line, sz, "#fff")

# ---------------- rev D (now) ----------------
GROUPS = [15 + 13 + 18.5 * k + 7 for k in range(4)]
def draw_d(g):
    cover(g, 13.9, 137.0)
    g["rect"](-23, 15, 23, 123, fill="#2e7d32", stroke="#1b5e20", stroke_width=1.2)
    blk(g, 7.6, 29.8, 11.5, 99.2, "", "#334")
    g["t"](9.5, 64, "", 8)
    blk(g, 3.0, 29.8, 7.0, 99.2, "", "#7a6a50")
    blk(g, -7.7, 60.6, 2.6, 68.4, "U1", "#222")
    blk(g, -7.6, 86.6, -0.3, 95.4, "U2", "#444")
    blk(g, -7.0, 102.8, 22.5, 110.0, "3 x 100 uF", "#333")
    blk(g, -22.2, 101.4, -15.0, 111.0, "", "#333")
    blk(g, -14.3, 102.3, -9.7, 109.7, "", "#664")
    blk(g, -3.0, 110.7, 15.5, 123.0, "J2 bus in", "#e9e4d0", 9)
    blk(g, -2.5, 123.0, 15.0, 136.0, "J2 plug", "#bbb", 9)
    blk(g, -14.6, 114.9, -4.1, 119.1, "J1", "#a83", 8)
    blk(g, -8.2, 14.8, 10.2, 27.3, "J3 bus out", "#e9e4d0", 9)
    sockets(g, GROUPS)
    for x, y in [(20, 21.7), (-20, 21.7), (20, 119.5), (-20, 119.5)]: hole(g, x, y)
    g["circ"](-18, 128.2, 4.76, fill="none", stroke="#4aa3ff", stroke_width=2)
    g["t"](-18, 127.4, "cable", 8, "#4aa3ff")
    for s in (-1, 1):                                          # cables: plug -> along the wall -> pinch slot -> strip pads
        for k, gy in enumerate(GROUPS):
            sy = SY[k] if abs(SY[k] - 21.7) >= 4.4 else 21.7 + 4.4
            g["pline"]([(s * 27.5, gy), (s * 31, gy), (s * 31, sy), (s * (X1 + 2), sy), (s * (X1 + 2), SY[k])], "#3d7dd8", 2.2)
    g["t"](0, 72, "16 MOSFETs (1 row)", 9, "#cfc"); g["t"](0, 46, "driver rev D", 12, "#fff", wt="bold"); g["t"](0, 41, "108 x 46 mm", 10, "#dfd")

# ---------------- rev E (proposed) ----------------
EB = 138.0                                                     # board back edge
NOTCH = (9.5, 116.5)                                           # half-width, front of the cable notch (open to the back edge)
HOLES_E = [(20, 39.6), (-20, 39.6), (20, 119.5), (-20, 119.5)]
CABLE_E = (0, 128.0)
def draw_e(g):
    cover(g, 13.9, 139.3, (SO[1][0], SO[1][1], SO_R + 0.5))
    nx, ny = NOTCH
    g["poly"]([(-23, 15), (23, 15), (23, EB), (nx, EB), (nx, ny), (-nx, ny), (-nx, EB), (-23, EB)], fill="#2e7d32", stroke="#1b5e20", stroke_width=1.2)
    blk(g, -9.2, 15.0, 9.2, 27.5, "J3 bus out", "#e9e4d0", 9)
    blk(g, -9.0, 31.5, 9.0, 47.0, "U1 PCA9685|U3 LM75|I2C parts", "#222", 8)
    blk(g, -14.2, 51.0, 14.2, 85.0, "16 MOSFETs|+ gate R|(2 x 8)", "#334", 9)
    blk(g, -12.0, 88.0, 4.0, 100.0, "U2 3.3 V|+ caps", "#444", 8)
    for s in (-1, 1):
        for y in (70.0, 80.5):
            g["circ"](s * 19.0, y, 3.15, fill="#333", stroke="#000")
    g["t"](19.0, 63.8, "100 uF", 8, "#fff"); g["t"](-19.0, 63.8, "100 uF", 8, "#fff")
    blk(g, 15.6, 102.0, 22.6, 114.0, "F1|D1", "#664", 8)
    blk(g, -19.0, 102.0, -13.0, 113.0, "J1|12 V", "#a83", 8)
    blk(g, -9.25, 104.0, 9.25, 116.5, "J2 bus in", "#e9e4d0", 9)
    blk(g, -7.5, 116.5, 7.5, 123.5, "J2 plug", "#bbb", 8)
    sockets(g, SY)
    for x, y in HOLES_E: hole(g, x, y)
    g["circ"](*CABLE_E, 4.76, fill="none", stroke="#4aa3ff", stroke_width=2)
    g["t"](CABLE_E[0], CABLE_E[1] - 0.8, "cable", 8, "#4aa3ff")
    g["pline"]([(0, 123.5), (0, CABLE_E[1])], "#4aa3ff", 2.5)
    g["pline"]([(-13.5, 110), (-11, 118), (-2.5, CABLE_E[1] - 1)], "#c0392b", 2.0)      # 12 V pair from the cable hole to J1
    for s in (-1, 1):                                          # straight cables: plug -> wall slot -> strip pads
        for k in range(4):
            g["pline"]([(s * 27.5, SY[k]), (s * (X1 + 1.9), SY[k])], "#3d7dd8", 2.6)
            g["rect"](s * 33.3, SY[k] - 3.3, s * 34.5, SY[k] + 3.3, fill="#e67e22")
    g["t"](0, 49, "driver rev E", 12, "#fff", wt="bold"); g["t"](0, 92.3, "", 8)
    g["t"](0, 104.5 - 6.5, "", 8)

PW = int(2 * XR * K)
Y0 = 120
X0a, X0b = 50, 50 + PW + 330
panel(X0a, Y0, "Now: driver rev D (108 x 46 mm)", "Sockets packed at 18.5 mm; cables run along the cover wall to the pinch slots.", draw_d)
P = panel(X0b, Y0, "Proposed: driver rev E (123 x 46 mm, cable notch)", "Each PH socket on its strip lane center: straight 10 mm cable runs, no channel.", draw_e)

# dimension call-outs on rev E (to the right of the panel)
def callout(y, s, x_at=XR):
    px, py = P(x_at, y)
    add(f'<line x1="{px:.1f}" y1="{py:.1f}" x2="{px + 14:.1f}" y2="{py:.1f}" stroke="#a00" stroke-width="1"/>')
    text(px + 18, py + 4, s, 12, "#222", "start")
callout(SY[3], f"D: socket {SY[3] - PH_W / 2:.1f}-{SY[3] + PH_W / 2:.1f}, board edge {EB:.0f}, cover {139.3:.1f}")
callout(W - 0.40 * IN, "back center standoff: cover wraps it, in the board notch")
callout(125.0, "cable hole d 9.5 at x 0 (was x -18): bus + 12 V up")
callout(115.5, "back holes (+-20, 119.5): module back columns (as now)")
callout(SY[2], "C: on the lane, 0 mm offset")
callout(SY[1], "B: on the lane, 0 mm offset")
callout(39.6, "front holes (+-20, 39.6): tapped plate, clear of the L leg")
callout(SY[0], f"A: socket {SY[0] - PH_W / 2:.2f}-{SY[0] + PH_W / 2:.2f}, board edge 15, cover wall in 15.1")
callout(10.16, "front center standoff (unchanged)")

# legend + notes
ly = Y0 + int(W * K) + 40
leg = [("#2e7d32", "driver board (parts face down)"), ("#f2f2f2", "JST PH 5 socket S5B-PH-K-S, 11.9 x 7.6"), ("#3a3a3a", "PH plug (PHR-5), 4.5 mm out"),
       ("#3d7dd8", "strip cable 5 x 24/26 AWG"), ("#e67e22", "pinch slot in the cover wall"), ("#c98b2b", "strip-end pads (+12V R G B W)"),
       ("#555", "M3 driver screw / hole"), ("#4aa3ff", "plate cable hole to the module (bus + 12 V)"), ("#c9a43a", "center edge-bolt standoff"),
       ("#18181b", "driver cover outline (from below)")]
for i, (c, s) in enumerate(leg):
    x = X0a + (i % 2) * 380; y = ly + (i // 2) * 24
    add(f'<rect x="{x}" y="{y - 9}" width="18" height="18" fill="{c}" stroke="#333"/>'); text(x + 26, y + 5, s, 12, anc="start")
notes = [
    "Rev E: board 15 mm longer (y 15 -> 138); sockets at y 21.4 / 57.9 / 94.5 / 131.0 on both edges = the strip lane centers.",
    "Spacing: A 0.45 mm from the board front (cover wall 0.35 mm more), D 1.05 mm from the board back. Gaps between sockets 24.6 mm.",
    "Cable notch 19 x 21.5 mm at the back center: the bus + 12 V wires go up through the plate hole; J2 opens into it; the cover wraps the back standoff there.",
    "Holes: 4 x M3. Front pair moves to y 39.6 (between A and B); back pair stays on the module columns. Nothing screws into the L legs.",
    "Parts fit: the middle 28 x 73 mm holds U1/U3, the 16 MOSFETs (2 x 8) and U2; the 4 x 100 uF caps go in the edge gaps between sockets.",
    "Module change: its plate cable hole moves 18 mm to x 0 (same y). Cover: 2.3 mm longer, no internal cable channel, slots on the lanes.",
    "Not changed: cover width 69 mm, gap 2.75 in, strips, J3, the 12 V / bus pinout. Positions of the inner parts are a plan (+-3 mm); routing not done.",
]
for i, s in enumerate(notes): text(X0a, ly + 140 + i * 21, s, 13, "#222", "start")
H = ly + 140 + len(notes) * 21 + 30
Wd = X0b + PW + 470
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{Wd}" height="{H}" viewBox="0 0 {Wd} {H}">'
       '<rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>")
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "reve_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"))
