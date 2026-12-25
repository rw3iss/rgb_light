#!/usr/bin/env python3
"""2D / 2.5D drawing of the flat hood fasteners (final: 4 ribs, edge bolts at the ribs + mid-bay, module through the plate only): L-duct bolt pattern, center plan (lid, base, board,
driver, driver cover), and the stack of each fastener. Writes enclosure/flat/images/fastener_mock.svg + .png."""
import math, os, subprocess

IN = 25.4
L = 48 * IN
W = 6 * IN
TA, TUBE = IN / 8, IN / 2
EB = 0.40 * IN
LEG = 0.75 * IN
RIBX = [TA + TUBE / 2 + i * (L - 2 * TA - TUBE) / 3 for i in range(4)]
EDGE = sorted(RIBX + [(a + b) / 2 for a, b in zip(RIBX, RIBX[1:])])   # ribs + the middle of each rib bay
MX = 47                         # module half-length at the foot
LID_S = [(-34, 40), (34, 40), (-20, 112.75), (20, 112.75)]   # module columns: lid screw on top (all 4); the back ones sit on the back driver holes
BASE_S = [(-34, 40), (34, 40)]                          # front columns: base screw from under the plate
POSTS = [(-24, 28), (24, 28), (-24, 76), (24, 76)]     # control board posts
DRV = (-23, 12, 23, 140.4)                             # driver rev E board (x0, y0, x1, y1), notches not drawn
DRV_H = [(-20, 39.65), (20, 39.65)]                    # front driver holes (rev E), tapped plate
COVER = (-33.7, 10.5, 33.7, 141.9)
HOLE = (0, 128.2)
MBOLT_F = [(0, EB)]          # front center edge bolt: plain flush flat head (under the board)
MBOLT_R = [(0, W - EB)]      # back center edge bolt: plain flush flat head (under the back floor)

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
        rx = xs if len(xs) == 6 else RIBX
        for r in rx: rect(X1 + (r - TUBE / 2) * K1, yy - 8, X1 + (r + TUBE / 2) * K1, yy + 8, fill="#9aa0a6")
        for x in xs: circ(X1 + x * K1, yy, 4.2, fill="#c0392b" if any(abs(x - r) < 0.5 for r in rx) else "#1f6fd1")
        text(X1 - 8, yy + 4, "front" if k == 0 else "back", 11, anc="end")
        xs = sorted(xs)
        text(X1 + L * K1 + 10, yy + 4, f"{len(xs)} bolts, max gap {max(b - a for a, b in zip(xs, xs[1:])) / IN:.2f} in", 11, anc="start")
    text(X1 + L * K1 + 10, y + 50, note, 11, "#555", "start")
RIB6 = [TA + TUBE / 2 + i * (L - 2 * TA - TUBE) / 5 for i in range(6)]
row(Y1 + 20, "Before: 6 ribs, edge bolts only at the ribs", RIB6, RIB6, "12 holes; 9.45 in between window screws")
row(Y1 + 130, "FINAL: 4 ribs, edge bolts at the ribs + the middle of each rib bay (center bolt at L/2)", EDGE, EDGE, "14 holes in the L-ducts and the window; the module is fixed through the plate only")
circ(X1 + 10, Y1 + 345, 4.2, fill="#c0392b"); text(X1 + 20, Y1 + 349, "at a rib end (button head in the miter)", 11, anc="start")
circ(X1 + 300, Y1 + 345, 4.2, fill="#1f6fd1"); text(X1 + 310, Y1 + 349, "mid-bay: M4 flat head, flush in the L", 11, anc="start")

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
for y0, y1 in [(16.4, 26.4), (52.9, 62.9), (89.5, 99.5), (126, 136)]:   # strip lanes (under the plate, outside the center gap)
    for sx in (-1, 1): rect(*P(sx * 25.4, y0), *P(sx * 135, y1), fill="#f2e6a0", fill_opacity="0.55", stroke="none")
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
for p in LID_S: circ(*P(*p), 3.5 * K2, fill="#8e44ad" if p in BASE_S else "#c39bd3", stroke="#4a235a")
for p in MBOLT_F + MBOLT_R: circ(*P(*p), 3.8 * K2, fill="#1f6fd1", stroke="#0b3d80")
circ(*P(*HOLE), 4.76 * K2, fill="none", stroke="#c0392b", stroke_width=2)
text(*P(0, 50), "CONTROL board", 13, "#fff", wt="bold")
text(*P(0, 100), "driver (under the plate, dashed green)", 12, "#2b6a3a")
text(*P(0, 92), "driver cover (dashed black), on the 4 driver screws", 12, "#333")
text(*P(8, EB + 2), "front center bolt (flush, under the board)", 11, anc="start"); text(*P(8, W - EB + 2), "back center bolt (flush, under the back floor)", 11, anc="start")
lx = X2 + 145 * K2
leg = [("#8e44ad", "front column (2): M3 x 6 flat head in the lid top + M3 x 6 flat head from under the plate (countersunk flush)"),
       ("#c39bd3", "back column (2) ON the back driver hole: lid screw on top + the driver's M3 x 14 from below"),
       ("#1f6fd1", "center edge bolts: plain flush M4 flat heads (the module floors sit on them)"),
       ("#f2e6a0", "LED strip lanes under the plate (the column screws are between them)"),
       ("#e2b33c", "board post (4): M3 x 6 into heat-set inserts in the base"),
       ("#ffffff", "front driver hole (2, rev E): M3 x 10 from below through the cover post + driver into the tapped plate"),
       ("#9aa0a6", "rib (the next ribs are 15.75 in from the center at 48 in, off this view)")]
for i, (c, t) in enumerate(leg):
    circ(lx, Y2 + 40 + i * 30, 8, fill=c, stroke="#333"); text(lx + 16, Y2 + 44 + i * 30, t, 12, anc="start")
circ(lx, Y2 + 40 + len(leg) * 30, 8, fill="none", stroke="#c0392b", stroke_width=2); text(lx + 16, Y2 + 44 + len(leg) * 30, "plate cable hole 3/8 in (12 V + bus)", 12, anc="start")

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
stack(80, "edge bolt at a rib (8)", [b for b in base if "ear" not in b[3] and "flange" not in b[3]] + [(22.225, 23.8, "#9aa0a6", "rib bottom wall")],
      [(23.8, 26.0, 7.6, "#111"), (11.8, 23.8, 4, "#777"), (-2.2, 0, 7.6, "#111"), (0, 6, 4, "#777")])
stack(420, "front column (2)", [(15.95, 17.95, "#2a2a2e", "plate (countersunk from below)"), (17.95, 32.9, "#4a4d55", "base column, M3 insert at each end"), (32.9, 34.925, "#2a2c31", "lid top 2 mm")],
      [(28.9, 34.925, 3, "#777"), (33.2, 34.925, 6, "#111"), (15.95, 21.95, 3, "#777"), (15.95, 17.65, 6, "#111")])
stack(760, "back center bolt (plain)", [b for b in base if "ear" not in b[3] and "flange" not in b[3]] + [(22.225, 23.425, "#3a3d43", "module back floor 1.2"), (23.625, 29.625, "#111", "12 V lead")],
      [(19.925, 22.225, 8, "#111"), (9.925, 19.925, 4, "#777"), (-2.2, 0, 7.6, "#111"), (0, 6, 4, "#777")])
stack(1100, "board post (4)", [(17.95, 19.15, "#3a3d43", "base floor"), (19.15, 23.0, "#4a4d55", "post + M3 insert"), (23.0, 24.6, "#2f7d3a", "CONTROL board")],
      [(19.6, 24.6, 3, "#777"), (24.6, 26.4, 5.5, "#111")])
stack(1440, "front driver screw (2)", [(15.95, 17.95, "#2a2a2e", "plate (tapped M3)"), (15.45, 15.95, "#7a8aa0", "thermal pad 0.5"), (13.85, 15.45, "#3c8d4f", "driver board"), (13.35, 13.85, "#ddd", "nylon washer")],
      [(13.35 - 1.8, 13.35, 5.5, "#111"), (13.35, 17.85, 3, "#777")])
add(f'<line x1="60" y1="{Z(0):.1f}" x2="2240" y2="{Z(0):.1f}" stroke="#999" stroke-dasharray="4,4"/>')
text(1760, Y3 - 230, "Notes", 14, anc="start", wt="bold")
notes = ["4 ribs; L-ducts and window: 7 holes per side (14),",
         "at the ribs + the middle of each bay (7.9 in apart at 48 in).",
         "Center bolts: M4 flat heads, flush (Kapton under the board front).",
         "Module base: floors over both L legs (front: beside the board),",
         "2 x M3 x 6 flat heads up through the plate (front, flush) + the 2 back driver",
         "screws (M3 x 14) up into the back columns.",
         "Lid: 4 x M3 x 6 flat heads, flush in the flat top.",
         "Board: 4 x M3 x 6 into the base posts.",
         "Driver rev E + cover: 2 x M3 x 10 into the tapped plate (front).",
         "No bolts at the module lips; no plugs."]
for i, t in enumerate(notes): text(1760, Y3 - 205 + i * 18, t, 11, anc="start")

svg = '<svg xmlns="http://www.w3.org/2000/svg" width="2300" height="1530" viewBox="0 0 2300 1530"><rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>"
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "fastener_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"))
