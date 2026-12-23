#!/usr/bin/env python3
"""2D mockup of the 'flat' control module (no top beam): I/O face layout, side section, plan.
Writes enclosure/flat/images/flat_mock.svg + .png (rsvg-convert). Mockup only: not the model."""
import math, os, subprocess

IN = 25.4
W = 6 * IN                 # hood width (y)
Z_PL = 17.95               # plate top
Z_LT = 22.225              # L top (top leg upper face)
LEG = 0.75 * IN            # L top leg width
FL = 3.175                 # 1/8 in enclosure bottom over the L top leg
Z_FL = Z_LT + FL           # 25.4: outer foot of the slopes
SL = 30                    # slope, deg from horizontal
TS = math.tan(math.radians(SL))
Z_TOP = 34.925             # top = rib top
RUN = (Z_TOP - Z_FL) / TS  # 16.5 mm
EB = 0.40 * IN             # edge bolts from the outer face
PCB0, PCB1 = 23.0, 24.6    # combined board (upside down: parts below)
MX = 38.0                  # module half-length (x)
NC, NB = 40.0, 50.0        # nose ellipse center y and semi-axis
NB0 = 30.0                  # nose ellipse semi-axis (y); center at the L leg inner edge
LEAD_Z, LEAD_TILT, LEAD_X = 28.6, 10, -12.0

# I/O face: x across, s up the slope from the lip edge (s = 0 at y = 0, z = 25.4)
BW, BH, BP = 5.0, 8.0, 1.8         # button cap: width, length along the slope, point length
BTN = [("PWR", -19.0, 12.5), ("MODE", -8.0, 14.0), ("+", 8.0, 14.0), ("\u2212", 19.0, 12.5)]
LW, LH, LPT = 3.6, 1.4, 0.9        # LED window (flat, pointed left/right)
LED = [("STATUS", -13.5, 16.2), ("NET", 13.5, 16.2)]
S_MIN = 9.0                        # lowest cap edge with the switch on the board under it
S_TOP = RUN / math.cos(math.radians(SL))   # crest (19.05)

out = []
def add(s): out.append(s)
def poly(pts, **a):
    st = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
    add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in pts)}" {st}/>')
def line(x0, y0, x1, y1, c="#444", w=1, d=None):
    add(f'<line x1="{x0:.2f}" y1="{y0:.2f}" x2="{x1:.2f}" y2="{y1:.2f}" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.2f}" y="{y:.2f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')
def circ(x, y, r, **a):
    st = " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
    add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" {st}/>')

def hexv(cx, cy, w, h, p):   # vertical cap: rectangle with pointed top/bottom
    return [(cx, cy - h / 2), (cx + w / 2, cy - h / 2 + p), (cx + w / 2, cy + h / 2 - p), (cx, cy + h / 2), (cx - w / 2, cy + h / 2 - p), (cx - w / 2, cy - h / 2 + p)]
def hexh(cx, cy, w, h, p):   # flat LED window: pointed left/right
    return [(cx - w / 2, cy), (cx - w / 2 + p, cy - h / 2), (cx + w / 2 - p, cy - h / 2), (cx + w / 2, cy), (cx + w / 2 - p, cy + h / 2), (cx - w / 2 + p, cy + h / 2)]

# ---------------- view 1: I/O face (unrolled, to scale) ----------------
K1, OX1, OY1 = 12.0, 420, 60           # px/mm, origin = face center x, lip edge
def f1(x, s): return OX1 + x * K1, OY1 + (S_TOP + 3 - s) * K1
text(OX1, 40, "1. I/O face, seen square to the 30\u00b0 slope (unrolled, 12 px/mm)", 17, wt="bold")
fx = 26.0
poly([f1(-fx, 0), f1(fx, 0), f1(fx, S_TOP), f1(-fx, S_TOP)], fill="#26282c", stroke="#000", stroke_width=1.5)
poly([f1(-fx, S_TOP), f1(fx, S_TOP), f1(fx, S_TOP + 3), f1(-fx, S_TOP + 3)], fill="#303338", stroke="#000")
x0, y0 = f1(-fx, S_MIN); x1, _ = f1(fx, S_MIN); line(x0, y0, x1, y0, "#e0a040", 1.2, "6,4")
text(f1(fx + 0.6, S_MIN)[0], y0 + 4, "lowest cap edge (s = 9: the switch fits under it)", 11, "#c08020", "start")
text(f1(fx + 0.6, 0)[0], f1(0, 0)[1] + 4, "lip edge (y = 0, z = 25.4)", 11, "#555", "start")
text(f1(fx + 0.6, S_TOP)[0], f1(0, S_TOP)[1] + 4, f"crest (s = {S_TOP:.1f}, z = 34.9): flat top above", 11, "#555", "start")
circ(*f1(0, EB / math.cos(math.radians(SL))), 0.5 * 7.6 * K1, fill="none", stroke="#777", stroke_dasharray="4,3")
text(f1(0, 3.0)[0], f1(0, 3.0)[1], "front bolt (under)", 10, "#888")
for name, x, s in BTN:
    poly([f1(px, py) for px, py in hexv(x, s, BW, BH, BP)], fill="#3a3d43", stroke="#9aa0a8", stroke_width=1.4)
    text(f1(x, s - BH / 2 - 1.6)[0], f1(x, s - BH / 2 - 1.6)[1] + 5, name, 13 if len(name) == 1 else 10, "#d8dde3")
for name, x, s in LED:
    poly([f1(px, py) for px, py in hexh(x, s, LW, LH, LPT)], fill="#7fdc8a" if name == "STATUS" else "#6fa8ff", stroke="#cfd")
    text(f1(x, s + 1.3)[0], f1(x, s + 1.3)[1], name, 9, "#d8dde3")
for name, x, s in BTN + LED:
    text(f1(x, s)[0], f1(x, -1.6)[1] + 14 if False else f1(x, -2.2)[1], f"x {x:+.1f}", 9, "#666")
text(OX1, f1(0, -4.0)[1], "caps 5 \u00d7 8 mm, pointed ends; outer pair 1.5 mm lower than the inner pair; LED windows 3.6 \u00d7 1.4 mm", 11, "#444")
text(OX1, f1(0, -5.4)[1], "s (mm, along the slope): PWR / \u2212 12.5, MODE / + 14.0, LEDs 16.2", 11, "#444")

# ---------------- view 2: side section at x = 0 ----------------
K2, OX2, OY2 = 6.0, 40, 700            # px/mm; y to the right, z up
def f2(y, z): return OX2 + y * K2, OY2 - (z - 14) * K2
text(OX2 + W * K2 / 2, 500, "2. Section at x = 0 (front at left), 6 px/mm", 17, wt="bold")
poly([f2(-4, Z_PL - 2), f2(W + 4, Z_PL - 2), f2(W + 4, Z_PL), f2(-4, Z_PL)], fill="#2a2a2e")           # plate
for ya, yb in [(0, LEG), (W - LEG, W)]:
    poly([f2(ya, Z_LT - 3.175), f2(yb, Z_LT - 3.175), f2(yb, Z_LT), f2(ya, Z_LT)], fill="#c8cacd", stroke="#888")
for yv in [0, W - 3.175]:
    poly([f2(yv, Z_LT - 19.05), f2(yv + 3.175, Z_LT - 19.05), f2(yv + 3.175, Z_LT), f2(yv, Z_LT)], fill="#c8cacd", stroke="#888")
prof = [(0, Z_LT), (0, Z_FL), (RUN, Z_TOP), (W - RUN, Z_TOP), (W, Z_FL), (W, Z_LT)]
add('<polyline points="' + " ".join(f"{f2(y, z)[0]:.1f},{f2(y, z)[1]:.1f}" for y, z in prof) + '" fill="#4a4d55" fill-opacity="0.25" stroke="#111" stroke-width="2"/>')
for yb in [EB, W - EB]:
    poly([f2(yb - 2.15, Z_PL - 2 - 3), f2(yb + 2.15, Z_PL - 2 - 3), f2(yb + 2.15, Z_FL + 2.2), f2(yb - 2.15, Z_FL + 2.2)], fill="#b0b4ba", stroke="#555")
yb0, yb1 = 6.0, 76.0
poly([f2(15.0, PCB0), f2(yb1, PCB0), f2(yb1, PCB1), f2(15.0, PCB1)], fill="#2f7d3a", stroke="#174")
poly([f2(yb0, PCB0), f2(15.0, PCB0), f2(15.0, PCB1), f2(yb0, PCB1)], fill="none", stroke="#174", stroke_dasharray="4,3")
for ya, yb_ in [(0, 6.0), (15.0, LEG), (W - LEG, W)]: poly([f2(ya, Z_LT), f2(yb_, Z_LT), f2(yb_, Z_FL), f2(ya, Z_FL)], fill="#6a6d75", stroke="#222")
text(*f2((yb0 + yb1) / 2, PCB1 + 1.0), "", 1)
for s in (12.5, 14.0):
    yc = s * math.cos(math.radians(SL)); zc = Z_FL + s * math.sin(math.radians(SL))
    poly([f2(yc - 3, PCB1), f2(yc + 3, PCB1), f2(yc + 3, PCB1 + 3.5), f2(yc - 3, PCB1 + 3.5)], fill="#ddd", stroke="#666")
    poly([f2(yc - 1.2, PCB1 + 3.5), f2(yc + 1.2, PCB1 + 3.5), f2(yc + 1.2, zc + 0.6), f2(yc - 1.2, zc + 0.6)], fill="#9aa0a8", stroke="#555")
poly([f2(100, Z_TOP - 2.2), f2(130, Z_TOP - 2.2), f2(130, Z_TOP - 2.0), f2(100, Z_TOP - 2.0)], fill="#e8a33a", stroke="#a60")
ly = W - (LEAD_Z - Z_FL) / TS
pts = [(ly + 14, LEAD_Z + 14 * math.tan(math.radians(LEAD_TILT))), (ly, LEAD_Z), (ly - 18, LEAD_Z - 18 * math.tan(math.radians(LEAD_TILT)))]
add('<polyline points="' + " ".join(f"{f2(y, z)[0]:.1f},{f2(y, z)[1]:.1f}" for y, z in pts) + f'" fill="none" stroke="#c33" stroke-width="{6.5 * K2:.1f}" stroke-opacity="0.45" stroke-linecap="round"/>')
for (y, z, t, a) in [(0, Z_FL, "25.4", "end"), (RUN, Z_TOP, "34.9 (rib top)", "middle"), (W, Z_FL, "25.4", "start")]:
    x, yy = f2(y, z); text(x + (-6 if a == "end" else 6 if a == "start" else 0), yy - 8, t, 12, "#111", a)
text(*f2(62, Z_PL - 9), "combined brain + I/O board (parts down, \u2264 3.4 mm), PCB 23.0\u201324.6; notch around the front bolt (dashed)", 11, "#174")
text(*f2(9, Z_TOP + 5.5), "switches + caps at x \u00b18 / \u00b119 (projected)", 10, "#555", "start")
text(*f2(W - 30, Z_PL - 12.5), "1/8 in bottom over the L legs, open under the board front (dark)", 10, "#333")
text(*f2(115, Z_TOP + 1.4), "FPC antenna, 32.9 (15 mm over the plate)", 11, "#a60")
text(*f2(W - 4, Z_TOP + 6.5), "12 V lead (at x = \u221212), into the rear slope, 10\u00b0 down", 11, "#c33", "end")
text(*f2(EB + 10, Z_LT - 6), "front bolt", 11, "#555", "start")
text(*f2(W - EB - 10, Z_LT - 6), "rear bolt", 11, "#555", "end")
text(*f2(W / 2, Z_PL - 5), "plate", 11, "#ccc")
text(*f2(10, Z_LT + 5.2), "", 1)

# ---------------- view 3: plan ----------------
K3, OX3, OY3 = 3.6, 1250, 120
def f3(x, y): return OX3 + (x + 60) * K3, OY3 + y * K3
text(f3(0, 0)[0], 60, "3. Plan (front at top), 3.6 px/mm", 17, wt="bold")
poly([f3(-60, 0), f3(60, 0), f3(60, LEG), f3(-60, LEG)], fill="#d8dadc"); poly([f3(-60, W - LEG), f3(60, W - LEG), f3(60, W), f3(-60, W)], fill="#d8dadc")
def outline():
    pts = []
    for i in range(0, 181, 5):
        t = math.radians(180 + i); x, y = MX * math.cos(t), LEG + NB * math.sin(t)
        if y >= 0: pts.append((x, y))
        elif not pts or pts[-1][1] != 0: pts.append((x, 0))
    pts = [p for p in pts]
    back = [(x, W - y) for x, y in reversed(pts)]
    return [(-MX, LEG)] + pts + [(MX, LEG), (MX, W - LEG)] + back[::-1][::-1] + [(-MX, W - LEG)]
o = []
for i in range(0, 181, 3):
    t = math.radians(180 + i); o.append((MX * math.cos(t), max(0.0, NC + NB * math.sin(t))))
o += [(MX, W - NC)]
o += [(MX * math.cos(math.radians(i)), min(W, W - NC + NB * math.sin(math.radians(i)))) for i in range(0, 181, 3)]
poly([f3(x, y) for x, y in o], fill="#4a4d55", fill_opacity="0.35", stroke="#111", stroke_width=2)
poly([f3(-32, 6), f3(32, 6), f3(32, 76), f3(-32, 76)], fill="#2f7d3a", fill_opacity="0.55", stroke="#174")
for name, x, s in BTN:
    poly([f3(px, py * math.cos(math.radians(SL))) for px, py in hexv(x, s, BW, BH, BP)], fill="#9aa0a8")
for name, x, s in LED:
    poly([f3(px, py * math.cos(math.radians(SL))) for px, py in hexh(x, s, LW, LH, LPT)], fill="#7fdc8a" if name == "STATUS" else "#6fa8ff")
for yb in [EB, W - EB]: circ(*f3(0, yb), 3.8 * K3, fill="#b0b4ba", stroke="#555")
poly([f3(-20, 100), f3(20, 100), f3(20, 112), f3(-20, 112)], fill="#e8a33a")
circ(*f3(-18, 128.2), 4.76 * K3, fill="none", stroke="#c33", stroke_width=2)
line(*f3(LEAD_X, W + 12), *f3(LEAD_X, ly), "#c33", 6.5 * K3)
line(*f3(LEAD_X, ly), *f3(-18, 128.2), "#c33", 6.5 * K3 * 0.5, "5,4")
cr = [(x, y) for x, y in [((MX - RUN) * math.cos(math.radians(180 + i)), NC + (NB - RUN) * math.sin(math.radians(180 + i))) for i in range(0, 181, 3)]]
cr = [(x, max(y, RUN)) for x, y in cr] + [(x, W - y) for x, y in reversed([(x, max(y, RUN)) for x, y in cr])]
poly([f3(x, y) for x, y in cr], fill="none", stroke="#111", stroke_dasharray="6,4")
text(*f3(0, 92), "flat top 34.9 (dashed: crest)", 10, "#222")
text(*f3(0, 45), "board 64 \u00d7 70", 11, "#fff")
text(*f3(0, 108), "antenna", 11, "#432")
text(*f3(34, 128.2 + 1.5), "plate cable hole", 10, "#c33", "start")
text(*f3(LEAD_X, W + 18), "12 V lead", 11, "#c33")
text(*f3(48, LEG / 2 + 1.5), "front L top leg", 10, "#555", "start")
text(*f3(48, W - LEG / 2 + 1.5), "back L top leg", 10, "#555", "start")

svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="1700" height="760" viewBox="0 0 1700 760"><rect width="100%" height="100%" fill="#f4f4f2"/>' + "".join(out) + "</svg>"
d = os.path.join(os.path.dirname(__file__), "..", "flat", "images"); os.makedirs(d, exist_ok=True)
p = os.path.join(d, "flat_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(p[:-4] + ".png")
