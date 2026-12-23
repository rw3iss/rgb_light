#!/usr/bin/env python3
"""2D / 2.5D mockup of the flat hood fasteners (proposal): L-duct bolt pattern, center plan (lid, base, board,
driver, driver cover), and the stack of each fastener. Writes enclosure/flat/images/fastener_mock.svg + .png."""
import math, os, subprocess

IN = 25.4
L = 48 * IN
W = 6 * IN
TA, TUBE = IN / 8, IN / 2
EB = 0.40 * IN
LEG = 0.75 * IN
RIBX = [TA + TUBE / 2 + i * (L - 2 * TA - TUBE) / 5 for i in range(6)]
BX = 29.5                       # front module bolts (x from the hood center)
MX = 47                         # module half-length at the foot
LID_S = [(-33, 25), (33, 25), (-33, 128), (33, 128)]   # lid corner screws (M3, into base columns)
POSTS = [(-24, 28), (24, 28), (-24, 76), (24, 76)]     # control board posts
DRV = (-23, 15, 23, 123)                               # driver board (x0, y0, x1, y1)
DRV_H = [(-20, 18.5), (20, 18.5), (-20, 119.5), (20, 119.5)]
COVER = (-24.5, 13.9, 24.5, 136)
HOLE = (-18, 128.2)
MBOLT_F = [(-BX, EB), (BX, EB)]
MBOLT_R = [(0, W - EB)]

out = []
def add(s): out.append(s)
def A(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def rect(x0, y0, x1, y1, **a): add(f'<rect x="{min(x0, x1):.1f}" y="{min(y0, y1):.1f}" width="{abs(x1 - x0):.1f}" height="{abs(y1 - y0):.1f}" {A(a)}/>')
def circ(x, y, r, **a): add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" {A(a)}/>')
def line(x0, y0, x1, y1, c="#444", w=1, d=None): add(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')
def poly(pts, **a): add(f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" {A(a)}/>')

# ---------------- 1. L-duct bolt pattern along the hood ----------------
K1, X1, Y1 = 0.78, 60, 95
text(X1, 40, "1. Edge bolts through the L-duct top legs (48 in hood, seen from above; one row per side)", 18, anc="start", wt="bold")
def row(y, label, front, back, note):
    text(X1, y - 20, label, 13, anc="start", wt="bold")
    for k, (xs, yy) in enumerate([(front, y), (back, y + 26)]):
        rect(X1, yy - 5, X1 + L * K1, yy + 5, fill="#d6d8db", stroke="#999")
        for r in RIBX: rect(X1 + (r - TUBE / 2) * K1, yy - 8, X1 + (r + TUBE / 2) * K1, yy + 8, fill="#9aa0a6")
        for x in xs: circ(X1 + x * K1, yy, 4.2, fill="#c0392b" if any(abs(x - r) < 0.5 for r in RIBX) else "#1f6fd1")
        text(X1 - 8, yy + 4, "front" if k == 0 else "back", 11, anc="end")
        xs = sorted(xs)
        text(X1 + L * K1 + 10, yy + 4, f"{len(xs)} bolts, max gap {max(b - a for a, b in zip(xs, xs[1:])) / IN:.2f} in", 11, anc="start")
    text(X1 + L * K1 + 10, y + 50, note, 11, "#555", "start")
rib_f = RIBX + [L / 2 - BX, L / 2 + BX]
row(Y1 + 20, "Rev 1 (built): ribs + 4 module bolts at L/2 +- 29.5 mm (front and back)", rib_f, rib_f, "16 holes in the L; the lid bolts sit in counterbores in the lid")
row(Y1 + 130, "PROPOSED: ribs + 2 module bolts in front (L/2 +- 29.5) + 1 center bolt at the back", rib_f, RIBX + [L / 2], "15 holes in the L; module bolt heads now hidden under the lid; lid has its own 4 small screws")
row(Y1 + 240, "Option: + 1 fill bolt in each outer rib bay (max gap \u2264 8 in, like the rib-frame hood)",
    rib_f + [(RIBX[i] + RIBX[i + 1]) / 2 for i in (0, 1, 3, 4)], RIBX + [L / 2] + [(RIBX[i] + RIBX[i + 1]) / 2 for i in (0, 1, 3, 4)],
    "23 holes: not needed (see the notes)")
circ(X1 + 10, Y1 + 345, 4.2, fill="#c0392b"); text(X1 + 20, Y1 + 349, "at a rib end (button head in the miter)", 11, anc="start")
circ(X1 + 300, Y1 + 345, 4.2, fill="#1f6fd1"); text(X1 + 310, Y1 + 349, "not at a rib (module bolt, or flat head in the L)", 11, anc="start")

# ---------------- 2. center plan, layered ----------------
K2, X2, Y2 = 3.0, 60 + 135 * 3.0, 520
def P(x, y): return X2 + x * K2, Y2 + (W - y) * K2          # front at the bottom
text(60, Y2 - 30, "2. Center of the hood from above (front at the bottom), all layers; x from the hood center", 18, anc="start", wt="bold")
for y0, y1 in [(0, LEG), (W - LEG, W)]: rect(*P(-135, y0), *P(135, y1), fill="#d6d8db", stroke="#aaa")
for r in RIBX:
    x = r - L / 2
    if abs(x) < 135: rect(*P(x - TUBE / 2, 0), *P(x + TUBE / 2, W), fill="#9aa0a6", stroke="#777")
rect(*P(*COVER[:2]), *P(*COVER[2:]), fill="#000", fill_opacity="0.08", stroke="#333", stroke_dasharray="6,4")
rect(*P(*DRV[:2]), *P(*DRV[2:]), fill="#3c8d4f", fill_opacity="0.25", stroke="#2b6a3a", stroke_dasharray="3,3")
for (bx, by), (cx, cy) in [(MBOLT_F[0], (-24.5, 13.9)), (MBOLT_F[1], (24.5, 13.9)), (MBOLT_R[0], (0, 136))]:   # cover ears
    a, b = P(bx, by), P(cx, cy)
    line(*a, *b, "#333", 9, None); circ(*a, 4.5 * K2, fill="#555", fill_opacity="0.5")
# module footprint (nose ellipse) + plateau
def nose(ax, by_, c, ycut):
    f = [(ax * math.cos(math.radians(180 + i)), max(ycut, c + by_ * math.sin(math.radians(180 + i)))) for i in range(0, 181, 4)]
    return f + [(x, W - y) for x, y in reversed(f)]
poly([P(x, y) for x, y in nose(MX, 50, 40, 0)], fill="#3a3d43", fill_opacity="0.18", stroke="#111", stroke_width=2)
poly([P(x, y) for x, y in nose(MX - 5.5, 33.5, 40, 16.5)], fill="none", stroke="#111", stroke_dasharray="5,4")
bo = [(6, 0), (50, 0), (50, 12.5), (56, 18.5), (56, 76), (0, 76), (0, 18.5), (6, 12.5)]
poly([P(28 - x, y + 4) for x, y in bo], fill="#2f7d3a", fill_opacity="0.45", stroke="#174")
for p in POSTS: circ(*P(*p), 3.25 * K2, fill="#e2b33c", stroke="#7a5")
for p in DRV_H: circ(*P(*p), 2.75 * K2, fill="#fff", stroke="#2b6a3a", stroke_width=2)
for p in LID_S: circ(*P(*p), 3.5 * K2, fill="#8e44ad", stroke="#4a235a")
for p in MBOLT_F + MBOLT_R: circ(*P(*p), 3.8 * K2, fill="#1f6fd1", stroke="#0b3d80")
circ(*P(*HOLE), 4.76 * K2, fill="none", stroke="#c0392b", stroke_width=2)
circ(*P(0, EB), 3.8 * K2, fill="none", stroke="#c0392b", stroke_width=2, stroke_dasharray="4,3")
text(*P(0, EB - 9), "no front center bolt: the LED column, switches and board are over it", 11, "#c0392b")
text(*P(0, 50), "CONTROL board", 13, "#fff", wt="bold")
text(*P(0, 100), "driver (under the plate, dashed green)", 12, "#2b6a3a")
text(*P(0, 92), "driver cover (dashed black), hangs on 3 ears", 12, "#333")
text(*P(-103, 76), "rib 3", 12, anc="middle"); text(*P(103, 76), "rib 4", 12, anc="middle")
lx = X2 + 145 * K2
leg = [("#1f6fd1", "module bolt M4 x 16 (3): base + L + plate + cover ear + standoff; window screw below"),
       ("#8e44ad", "lid screw M3 x 8 flat head (4): lid only, into base columns (roof corners)"),
       ("#e2b33c", "board post (4): M3 x 6 into heat-set inserts in the base"),
       ("#ffffff", "driver hole (4): M3 x 5 from below into the tapped plate (driver only, bare)"),
       ("#555555", "driver-cover ear: 0.8 mm, between the plate and the standoff (no screws)")]
for i, (c, t) in enumerate(leg):
    circ(lx, Y2 + 40 + i * 30, 8, fill=c, stroke="#333"); text(lx + 16, Y2 + 44 + i * 30, t, 12, anc="start")
circ(lx, Y2 + 40 + 5 * 30, 8, fill="none", stroke="#c0392b", stroke_width=2); text(lx + 16, Y2 + 44 + 5 * 30, "plate cable hole 3/8 in (12 V + bus)", 12, anc="start")

# ---------------- 3. stacks ----------------
K3, Y3 = 6.0, 1490
text(60, Y3 - 300, "3. Fastener stacks (side view, to scale, z from the window bottom)", 18, anc="start", wt="bold")
def Z(z): return Y3 - z * K3
LAY = {"window": (0, 3.175, "#a9d6f5"), "L leg": (19.05, 22.225, "#c8cacd"), "VHB": (17.95, 19.05, "#8fa0c0"), "plate": (15.95, 17.95, "#2a2a2e")}
def stack(x, title, parts, bolts):
    text(x + 60, Y3 - 260, title, 13, wt="bold")
    for (z0, z1, c, lab) in parts:
        rect(x, Z(z1), x + 120, Z(z0), fill=c, stroke="#555")
        text(x + 128, (Z(z0) + Z(z1)) / 2 + 4, lab, 10, anc="start")
    for (z0, z1, w, c) in bolts: rect(x + 60 - w * K3 / 2, Z(z1), x + 60 + w * K3 / 2, Z(z0), fill=c, stroke="#222")
base = [(0, 3.175, "#a9d6f5", "window"), (3.975, 15.95, "#d4a73a", "M4 x 12 standoff"), (15.15, 15.95, "#555", "cover ear 0.8"),
        (15.95, 17.95, "#2a2a2e", "plate"), (17.95, 19.05, "#8fa0c0", "VHB"), (19.05, 22.225, "#c8cacd", "L top leg"), (22.225, 25.4, "#3a3d43", "base flange 1/8 in")]
stack(80, "module bolt (3)", base, [(25.4, 27.6, 7.6, "#111"), (11.6, 25.4, 4, "#777"), (-2.2, 0, 7.6, "#111"), (0, 6, 4, "#777")])
stack(420, "lid screw (4)", [(17.95, 19.15, "#3a3d43", "base floor"), (19.15, 32.9, "#4a4d55", "base column (insert at the top)"), (32.9, 34.925, "#2a2c31", "lid top 2 mm")],
      [(31.4, 34.925, 3, "#777"), (33.4, 34.925, 6, "#111")])
stack(760, "board post (4)", [(17.95, 19.15, "#3a3d43", "base floor"), (19.15, 23.0, "#4a4d55", "post + M3 insert"), (23.0, 24.6, "#2f7d3a", "CONTROL board")],
      [(19.6, 24.6, 3, "#777"), (24.6, 26.4, 5.5, "#111")])
stack(1100, "driver screw (4)", [(15.95, 17.95, "#2a2a2e", "plate (tapped M3)"), (15.45, 15.95, "#7a8aa0", "thermal pad 0.5"), (13.85, 15.45, "#3c8d4f", "driver board"), (13.35, 13.85, "#ddd", "nylon washer")],
      [(13.35 - 1.8, 13.35, 5.5, "#111"), (13.35, 17.85, 3, "#777")])
add(f'<line x1="60" y1="{Z(0):.1f}" x2="1940" y2="{Z(0):.1f}" stroke="#999" stroke-dasharray="4,4"/>')
text(1460, Y3 - 230, "Notes", 14, anc="start", wt="bold")
notes = ["Front center bolt: not possible. The STATUS / NET column, the inner switches and",
         "the board (0.8 mm over the L leg) are over the bolt line at the center.",
         "So the front keeps 2 module bolts, just outside the board (x = +-29.5 mm).",
         "Back: 1 center bolt (the 12 V lead passes 0.5 mm over its head).",
         "Lid: 4 M3 flat heads on the roof corners, into base columns: lid only.",
         "Module bolt heads are under the lid: no counterbores, no plugs at the lips.",
         "Driver: bare on the plate (4 x M3 x 5 into the tapped plate).",
         "Driver cover: 3 ears clamped under the 3 module-bolt standoffs; the ear",
         "replaces the 0.8 mm shim washer, so no height change and no cover screws.",
         "Window: 7-8 screws per side, max gap 9.45 in (48 in): enough for 1/8 in",
         "acrylic pulled flat against the L feet; the fill bolts are optional."]
for i, t in enumerate(notes): text(1460, Y3 - 205 + i * 18, t, 11, anc="start")

svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1530" viewBox="0 0 2000 1530"><rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>"
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "fastener_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"))
