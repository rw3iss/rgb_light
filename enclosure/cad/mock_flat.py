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
Z_FL = Z_LT + FL           # 25.4: outer foot of the front / back slopes
SL = 30                    # front / back slope, deg from horizontal
SS = 60                    # side slope, deg from horizontal (the sides stand on the plate)
CS, SN, TS = math.cos(math.radians(SL)), math.sin(math.radians(SL)), math.tan(math.radians(SL))
Z_TOP = 34.925             # top = rib top
RUN = (Z_TOP - Z_FL) / TS  # 16.5 mm
RUNS = (Z_TOP - Z_PL) / math.tan(math.radians(SS))   # 9.8 mm
EB = 0.40 * IN             # edge bolts from the outer face
BX = 27.0                  # module bolts: 2 front + 2 back at x = +-27 (the hood's center bay edge bolts)
PCB0, PCB1 = 23.0, 24.6    # combined board (upside down: parts below)
BDX, BDY0, BDY1 = 28.0, 6.0, 80.0   # board: +-28 x, y 6..80
MX = 42.0                  # module half-length at the plate (x)
NC, NB = 40.0, 50.0        # nose ellipse: center y, semi-axis y (front; the back is the mirror)
LEAD_Z, LEAD_TILT = 31.4, 10        # 12 V lead centered (x = 0), between the 2 back bolts

# I/O face: x across, s up the slope from the lip edge (s = 0 at y = 0, z = 25.4)
P = 9.0                                    # equal pitch: PWR, MODE, LEDs, +, -
BSIDE = 3.0                                # buttons: regular hexagons, point up/down, all sides 3.0 mm
BW, BH = BSIDE * math.sqrt(3), 2 * BSIDE   # 5.2 x 6.0
BTN = [("PWR", -2 * P, 12.5), ("MODE", -P, 14.0), ("+", P, 14.0), ("\u2212", 2 * P, 12.5)]
LW, LH, LPT = 3.6, 1.3, 0.75               # LED windows: flat, pointed left / right
LED = [("STATUS", 0.0, 15.0, "#7fdc8a", +1), ("NET", 0.0, 12.0, "#6fa8ff", -1)]   # label above / below
RND = 0.5                                  # corner round (mm)
S_MIN = 9.0                                # lowest cap edge with the switch on the board under it
S_TOP = RUN / CS                           # crest (19.05)

out = []
def add(s): out.append(s)
def attrs(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def poly(pts, **a): add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in pts)}" {attrs(a)}/>')
def line(x0, y0, x1, y1, c="#444", w=1, d=None):
    add(f'<line x1="{x0:.2f}" y1="{y0:.2f}" x2="{x1:.2f}" y2="{y1:.2f}" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{d}"' if d else "") + ' stroke-linecap="round"/>')
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.2f}" y="{y:.2f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')
def circ(x, y, r, **a): add(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{r:.2f}" {attrs(a)}/>')
def rpoly(pts, fill, edge, k):   # polygon with slightly rounded corners: inset, then a round-join stroke of the fill
    cx = sum(p[0] for p in pts) / len(pts); cy = sum(p[1] for p in pts) / len(pts)
    def ins(p, d):
        dx, dy = p[0] - cx, p[1] - cy; l = math.hypot(dx, dy); return (p[0] - dx / l * d, p[1] - dy / l * d)
    q = [ins(p, RND * k) for p in pts]
    add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in q)}" fill="{fill}" stroke="{fill}" stroke-width="{2 * RND * k:.2f}" stroke-linejoin="round"/>')
    add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in q)}" fill="none" stroke="{edge}" stroke-width="{2 * RND * k + 2.4:.2f}" stroke-linejoin="round" stroke-opacity="0.55" style="paint-order:stroke"/>')
    add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in q)}" fill="{fill}" stroke="{fill}" stroke-width="{2 * RND * k:.2f}" stroke-linejoin="round"/>')

def hexv(cx, cy, w, h):   # point up / down
    return [(cx, cy - h / 2), (cx + w / 2, cy - h / 4), (cx + w / 2, cy + h / 4), (cx, cy + h / 2), (cx - w / 2, cy + h / 4), (cx - w / 2, cy - h / 4)]
def hexh(cx, cy, w, h, p):   # point left / right
    return [(cx - w / 2, cy), (cx - w / 2 + p, cy - h / 2), (cx + w / 2 - p, cy - h / 2), (cx + w / 2, cy), (cx + w / 2 - p, cy + h / 2), (cx - w / 2 + p, cy + h / 2)]

# ---------------- view 1: I/O face (unrolled, to scale) ----------------
K1, OX1, OY1 = 13.0, 420, 60
def f1(x, s): return OX1 + x * K1, OY1 + (S_TOP + 3 - s) * K1
text(OX1, 40, "1. I/O face, seen square to the 30\u00b0 slope (unrolled, 13 px/mm)", 17, wt="bold")
fx = 27.0
poly([f1(-fx, 0), f1(fx, 0), f1(fx, S_TOP), f1(-fx, S_TOP)], fill="#26282c", stroke="#000", stroke_width=1.5)
poly([f1(-fx, S_TOP), f1(fx, S_TOP), f1(fx, S_TOP + 3), f1(-fx, S_TOP + 3)], fill="#303338", stroke="#000")
x0, y0 = f1(-fx, S_MIN); x1, _ = f1(fx, S_MIN); line(x0, y0, x1, y0, "#e0a040", 1.2, "6,4")
text(f1(fx + 0.6, S_MIN)[0], y0 + 4, "lowest cap edge (s = 9: the switch fits under it)", 11, "#c08020", "start")
text(f1(fx + 0.6, 0)[0], f1(0, 0)[1] + 4, "lip edge (y = 0, z = 25.4)", 11, "#555", "start")
text(f1(fx + 0.6, S_TOP)[0], f1(0, S_TOP)[1] + 4, f"crest (s = {S_TOP:.1f}, z = 34.9): flat top above", 11, "#555", "start")
for name, x, s in BTN:
    rpoly([f1(px, py) for px, py in hexv(x, s, BW, BH)], "#3a3d43", "#9aa0a8", K1)
    text(f1(x, s - BH / 2 - 1.9)[0], f1(x, s - BH / 2 - 1.9)[1] + 4, name, 14 if len(name) == 1 else 10, "#d8dde3")
for name, x, s, c, side in LED:
    rpoly([f1(px, py) for px, py in hexh(x, s, LW, LH, LPT)], c, "#ffffff", K1 * 0.6)
    ls = s + 1.4 if side > 0 else s - 2.2
    text(f1(x, ls)[0], f1(x, ls)[1], name, 9, "#d8dde3")
for x in (-2 * P, -P, 0, P, 2 * P):
    text(f1(x, -2.2)[0], f1(x, -2.2)[1], f"x {x:+.0f}", 9, "#666")
text(OX1, f1(0, -4.0)[1], "equal 9 mm pitch: PWR, MODE, LEDs, +, \u2212; caps: regular hexagons, 3 mm sides (5.2 \u00d7 6.0); LED windows 3.6 \u00d7 1.3; corners rounded 0.5", 11, "#444")
text(OX1, f1(0, -5.4)[1], "s (mm, along the slope): PWR / \u2212 12.5, MODE / + 14.0 (stagger 1.5); STATUS LED 15.0, NET LED 12.0 (3 mm apart)", 11, "#444")

# ---------------- view 2: side section at x = 0 ----------------
K2, OX2, OY2 = 6.0, 40, 700
def f2(y, z): return OX2 + y * K2, OY2 - (z - 14) * K2
text(OX2 + W * K2 / 2, 500, "2. Section at x = 0 (front at left), 6 px/mm", 17, wt="bold")
poly([f2(-4, Z_PL - 2), f2(W + 4, Z_PL - 2), f2(W + 4, Z_PL), f2(-4, Z_PL)], fill="#2a2a2e")           # plate
for ya, yb in [(0, LEG), (W - LEG, W)]:
    poly([f2(ya, Z_LT - 3.175), f2(yb, Z_LT - 3.175), f2(yb, Z_LT), f2(ya, Z_LT)], fill="#c8cacd", stroke="#888")
for yv in [0, W - 3.175]:
    poly([f2(yv, Z_LT - 19.05), f2(yv + 3.175, Z_LT - 19.05), f2(yv + 3.175, Z_LT), f2(yv, Z_LT)], fill="#c8cacd", stroke="#888")
def arc(c, r, a0, a1, n=12): return [(c[0] + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), c[1] + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
RL, RC = 1.5, 6.0   # lip round, crest round (section)
dl, dc = RL * math.tan(math.radians((180 - 90 - SL) / 2)), RC * math.tan(math.radians(SL / 2))
lip = arc((RL, Z_FL - dl), RL, 180, 90 + SL)                                  # vertical lip face -> 30 deg slope
crest = arc((RUN + dc, Z_TOP - RC), RC, 90 + SL, 90)                          # 30 deg slope -> flat top
prof = [(0, Z_LT)] + lip + crest + [(W - y, z) for y, z in reversed(crest)] + [(W - y, z) for y, z in reversed(lip)]
prof += [(W, Z_LT)]
add('<polyline points="' + " ".join(f"{f2(y, z)[0]:.1f},{f2(y, z)[1]:.1f}" for y, z in prof) + '" fill="#4a4d55" fill-opacity="0.25" stroke="#111" stroke-width="2" stroke-linejoin="round"/>')
for ya, yb_ in [(0, BDY0), (W - LEG, W)]:
    poly([f2(ya, Z_LT), f2(yb_, Z_LT), f2(yb_, Z_FL), f2(ya, Z_FL)], fill="#6a6d75", stroke="#222")
poly([f2(BDY0, PCB0), f2(BDY1, PCB0), f2(BDY1, PCB1), f2(BDY0, PCB1)], fill="#2f7d3a", stroke="#174")
for _, x, s in BTN[1:3]:
    yc = s * CS; zc = Z_FL + s * SN
    poly([f2(yc - 3, PCB1), f2(yc + 3, PCB1), f2(yc + 3, PCB1 + 3.5), f2(yc - 3, PCB1 + 3.5)], fill="#ddd", stroke="#666")
    poly([f2(yc - 1.2, PCB1 + 3.5), f2(yc + 1.2, PCB1 + 3.5), f2(yc + 1.2, zc + 0.4), f2(yc - 1.2, zc + 0.4)], fill="#9aa0a8", stroke="#555")
for _, x, s, c, _s in LED:
    yc = s * CS; zc = Z_FL + s * SN
    poly([f2(yc - 0.7, PCB1), f2(yc + 0.7, PCB1), f2(yc + 0.7, zc), f2(yc - 0.7, zc)], fill=c, stroke="#555", stroke_width=0.6)
poly([f2(100, Z_TOP - 2.2), f2(130, Z_TOP - 2.2), f2(130, Z_TOP - 2.0), f2(100, Z_TOP - 2.0)], fill="#e8a33a", stroke="#a60")
ly = W - (LEAD_Z - Z_FL) / TS
tt = math.tan(math.radians(LEAD_TILT))
pts = [(ly + 14, LEAD_Z + 14 * tt), (ly, LEAD_Z), (ly - 12, LEAD_Z - 12 * tt), (128.2, Z_PL + 4)]
add('<polyline points="' + " ".join(f"{f2(y, z)[0]:.1f},{f2(y, z)[1]:.1f}" for y, z in pts) + f'" fill="none" stroke="#c33" stroke-width="{6.5 * K2:.1f}" stroke-opacity="0.45" stroke-linecap="round" stroke-linejoin="round"/>')
for (y, z, t, a) in [(0, Z_FL, "25.4", "end"), (RUN, Z_TOP, "34.9 (rib top)", "middle"), (W, Z_FL, "25.4", "start")]:
    x, yy = f2(y, z); text(x + (-6 if a == "end" else 6 if a == "start" else 0), yy - 8, t, 12, "#111", a)
text(*f2(9, Z_TOP + 5.5), "MODE / + switches and caps, STATUS / NET LEDs + light pipes (projected)", 10, "#555", "start")
text(*f2(115, Z_TOP + 1.4), "FPC antenna, 32.9 (15 mm over the plate)", 11, "#a60")
text(*f2(W - 4, Z_TOP + 6.5), "12 V lead, centered, into the rear slope (10\u00b0 down), then down to the plate hole", 11, "#c33", "end")
text(*f2(60, Z_PL - 9), "combined brain + I/O board (parts down, \u2264 3.4 mm), PCB 23.0\u201324.6", 11, "#174")
text(*f2(W - 30, Z_PL - 12.5), "1/8 in bottom on the L legs (dark); open under the board front", 10, "#333")
text(*f2(W / 2, Z_PL - 5), "plate", 11, "#ccc")
text(*f2(W / 2, Z_TOP + 10), "module bolts at x = \u00b127 (not in this section): 2 front, 2 back", 10, "#555")

# ---------------- view 3: plan ----------------
K3, OX3, OY3 = 3.6, 1250, 120
def f3(x, y): return OX3 + (x + 60) * K3, OY3 + y * K3
text(f3(0, 0)[0], 60, "3. Plan (front at top), 3.6 px/mm", 17, wt="bold")
poly([f3(-60, 0), f3(60, 0), f3(60, LEG), f3(-60, LEG)], fill="#d8dadc"); poly([f3(-60, W - LEG), f3(60, W - LEG), f3(60, W), f3(-60, W)], fill="#d8dadc")
def nose(ax, by, c, ycut):
    f = [(ax * math.cos(math.radians(180 + i)), max(ycut, c + by * math.sin(math.radians(180 + i)))) for i in range(0, 181, 3)]
    return f + [(x, W - y) for x, y in reversed(f)]
o = nose(MX, NB, NC, 0.0)
poly([f3(x, y) for x, y in o], fill="#4a4d55", fill_opacity="0.35", stroke="#111", stroke_width=2, stroke_linejoin="round")
poly([f3(x, y) for x, y in nose(MX - RUNS, NB - RUN, NC, RUN)], fill="none", stroke="#111", stroke_dasharray="6,4")
bd = [(-BDX + 6, BDY0), (BDX - 6, BDY0), (BDX, BDY0 + 12), (BDX, BDY1), (-BDX, BDY1), (-BDX, BDY0 + 12)]
poly([f3(x, y) for x, y in bd], fill="#2f7d3a", fill_opacity="0.55", stroke="#174")
for name, x, s in BTN: poly([f3(px, py * CS) for px, py in hexv(x, s, BW, BH)], fill="#9aa0a8")
for name, x, s, c, _s in LED: poly([f3(px, py * CS) for px, py in hexh(x, s, LW, LH, LPT)], fill=c)
for yb in [EB, W - EB]:
    for xb in (-BX, BX): circ(*f3(xb, yb), 3.8 * K3, fill="#b0b4ba", stroke="#555")
poly([f3(-20, 100), f3(20, 100), f3(20, 112), f3(-20, 112)], fill="#e8a33a")
circ(*f3(-18, 128.2), 4.76 * K3, fill="none", stroke="#c33", stroke_width=2)
line(*f3(0, W + 12), *f3(0, ly), "#c33", 6.5 * K3)
line(*f3(0, ly), *f3(-18, 128.2), "#c33", 6.5 * K3 * 0.5, "5,4")
text(*f3(0, 50), "board 56 \u00d7 74", 11, "#fff")
text(*f3(0, 92), "flat top 34.9 (dashed: crest)", 10, "#222")
text(*f3(0, 108), "antenna", 11, "#432")
text(*f3(34, 128.2 + 1.5), "plate cable hole", 10, "#c33", "start")
text(*f3(0, W + 18), "12 V lead (centered)", 11, "#c33")
text(*f3(46, LEG / 2 + 1.5), "front L top leg", 10, "#555", "start")
text(*f3(46, W - LEG / 2 + 1.5), "back L top leg", 10, "#555", "start")
text(*f3(0, W + 26), f"base {2 * MX:.0f} mm long; 30\u00b0 front / back, 60\u00b0 sides; top {2 * (MX - RUNS):.0f} mm", 10, "#333")

svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1700" height="790" viewBox="0 0 1700 790"><rect width="100%" height="100%" fill="#f4f4f2"/>' + "".join(out) + "</svg>"
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images"); os.makedirs(d, exist_ok=True)
p = os.path.join(d, "flat_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"))
