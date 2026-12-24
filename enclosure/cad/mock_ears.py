#!/usr/bin/env python3
"""2D mock of design E: the driver cover with "ears" between the strip lanes that hold the strip connectors
(JST-SM 5-pin wire-to-wire pairs), driver rev C with solder-pad pigtails, center gap back to 2.0 in.
Plan from below (front at the bottom) + a section through one ear. Writes enclosure/flat/images/ears_mock.png."""
import os, subprocess

IN = 25.4
W = 6 * IN
G2 = 1.0 * IN                       # half center gap (2.0 in)
LANES = [(16.4, 26.4), (52.9, 62.9), (89.5, 99.5), (126.0, 136.0)]
GAPS = [(26.4, 52.9), (62.9, 89.5), (99.5, 126.0)]
DRV = (-23, 15, 23, 123)            # driver board (x0, y0, x1, y1), x from the hood center
COV = 24.5                          # cover half-width (rev C cover)
COVY = (13.9, 137.0)
SM = (26.0, 15.0)                   # JST-SM 5-pin mated pair: length (x), width (y) -- estimate
EAR_W, EAR_T = 18.0, 1.2            # ear width (y) and wall
PADS = [13 + 18.5 * k + 7 for k in range(4)]   # rev C pad groups (bx centers) -> hood y = 15 + bx
# connector assignment: strip -> (gap index, slot along x: 0 = next to the cover, 1 = behind it)
ASSIGN = {"A": (0, 0), "B": (0, 1), "C": (1, 0), "D": (2, 0)}

out = []
def add(s): out.append(s)
def A(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def rect(x0, y0, x1, y1, **a): add(f'<rect x="{min(x0, x1):.1f}" y="{min(y0, y1):.1f}" width="{abs(x1 - x0):.1f}" height="{abs(y1 - y0):.1f}" {A(a)}/>')
def circ(x, y, r, **a): add(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" {A(a)}/>')
def line(x0, y0, x1, y1, c="#444", w=1.0, d=None): add(f'<line x1="{x0:.1f}" y1="{y0:.1f}" x2="{x1:.1f}" y2="{y1:.1f}" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
def pline(pts, c="#444", w=1.0): add(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"/>')
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')

# ---------------- 1. plan from below ----------------
K, X0, Y0, XR = 4.2, 520, 120, 115
def P(x, y): return X0 + x * K, Y0 + (W - y) * K        # front at the bottom
text(40, 50, "Design E: driver cover with connector ears between the strip lanes (from below, front at the bottom, 48 in hood center)", 20, anc="start", wt="bold")
text(40, 78, "Center gap back to 2.0 in. Driver rev C (solder pads). Strips plug into JST-SM 5-pin pairs held in the ears: no LED is covered.", 14, "#444", "start")
rect(*P(-XR, 0), *P(XR, W), fill="#2a2a2e")                                   # plate underside (dark)
for y0, y1 in [(0, 3.4), (W - 3.4, W)]: rect(*P(-XR, y0), *P(XR, y1), fill="#c8cacd")   # L walls at the window edge
for y0, y1 in LANES:                                                           # strips
    for s in (-1, 1):
        rect(*P(s * G2, y0), *P(s * XR, y1), fill="#e9e6da", stroke="#bbb")
        x = G2 + 12.7
        while x < XR:
            rect(*P(s * x - 2.5, (y0 + y1) / 2 - 2.5), *P(s * x + 2.5, (y0 + y1) / 2 + 2.5), fill="#f4d35e", stroke="#a88")
            x += IN
for i, (y0, y1) in enumerate(LANES):
    text(*P(-XR + 4, (y0 + y1) / 2 - 1.2), f"strip {'ABCD'[i]}", 12, "#333", "start")
# cover + ears
ears = []
for s in (-1, 1):
    for name, (g, slot) in ASSIGN.items():
        gy = sum(GAPS[g]) / 2
        xa = COV + 1.0 + slot * (SM[0] + 3.0)
        ears.append((s, name, gy, xa))
def ear_rect(s, gy, n_slots):
    x1 = COV + 1.0 + n_slots * (SM[0] + 3.0) + 1.0
    return (s * COV, gy - EAR_W / 2, s * x1, gy + EAR_W / 2)
for s in (-1, 1):
    for g in range(3):
        n = 1 + max(slot for (gg, slot) in ASSIGN.values() if gg == g)
        x0, y0, x1, y1 = ear_rect(s, sum(GAPS[g]) / 2, n)
        rect(*P(x0, y0), *P(x1, y1), fill="#18181b", stroke="#000", stroke_width=1.5)
rect(*P(-COV, COVY[0]), *P(COV, COVY[1]), fill="#18181b", stroke="#000", stroke_width=1.5)
rect(*P(*DRV[:2]), *P(*DRV[2:]), fill="none", stroke="#3c8d4f", stroke_width=1.5, stroke_dasharray="6,4")
text(*P(0, 70), "driver cover", 14, "#ddd", wt="bold")
text(*P(0, 64), "(driver rev C inside, dashed)", 11, "#9c9")
# connectors + pigtails + strip leads
for s, name, gy, xa in ears:
    x0, x1 = s * xa, s * (xa + SM[0])
    rect(*P(x0, gy - SM[1] / 2), *P((x0 + x1) / 2, gy + SM[1] / 2), fill="#f2f2f2", stroke="#777")     # pigtail half (white)
    rect(*P((x0 + x1) / 2, gy - SM[1] / 2), *P(x1, gy + SM[1] / 2), fill="#d9d9d9", stroke="#777")     # strip half
    text(*P((x0 + x1) / 2, gy - 1.6), name, 13, "#000", wt="bold")
    k = "ABCD".index(name)
    py = 15 + PADS[k]
    pline([P(s * 19, py), P(s * (COV - 3), py), P(s * (COV - 3), gy), P(x0, gy)], "#e67e22", 2.5)       # pigtail: pads -> ear (inside the cover)
    ly = sum(LANES[k]) / 2
    ey = gy + (EAR_W / 2 + 2) * (1 if ly > gy else -1)
    pline([P(x1, gy), P(x1 + s * 2.5, gy), P(x1 + s * 2.5, ey), P(s * (G2 + 2), ey), P(s * (G2 + 2), ly)], "#3d7dd8", 2.5)   # strip lead -> strip end
# dims
line(*P(-G2, 3.5), *P(G2, 3.5), "#fff", 1.2)
text(*P(0, 5.2), "center gap 2.0 in (50.8 mm)", 12, "#fff")
x0, y0, x1, y1 = ear_rect(1, sum(GAPS[0]) / 2, 2)
text(*P((x0 + x1) / 2, y1 + 2.2), f"ear {x1 - COV:.0f} x {EAR_W:.0f} mm (A + B in line)", 11, "#ddd")
x0, y0, x1, y1 = ear_rect(1, sum(GAPS[1]) / 2, 1)
text(*P((x0 + x1) / 2 + 6, y1 + 2.2), f"ear {x1 - COV:.0f} x {EAR_W:.0f} mm", 11, "#ddd")
text(*P(XR - 2, 140), "back", 12, "#ddd", "end"); text(*P(XR - 2, 8), "front", 12, "#ddd", "end")

# legend
lx, ly = X0 + XR * K + 40, Y0 + 20
leg = [("#18181b", "driver cover + ears (printed, black)"), ("#f2f2f2", "JST-SM 5-pin: pigtail half, held in the ear pocket"),
       ("#d9d9d9", "JST-SM 5-pin: strip half (unplugs by hand)"), ("#e67e22", "pigtail: driver pads -> ear (inside the cover, stays connected)"),
       ("#3d7dd8", "strip lead: strip end -> ear, along the LED-free space"), ("#f4d35e", "LEDs (1 / in): no ear covers any LED")]
for i, (c, t) in enumerate(leg):
    rect(lx, ly + i * 28 - 9, lx + 18, ly + i * 28 + 9, fill=c, stroke="#333"); text(lx + 28, ly + i * 28 + 5, t, 13, anc="start")
notes = ["Strips run right up to the 49 mm cover again (gap 2.0 in, as rev C).",
         "4 strips, 3 LED-free spaces between the lanes (26.5 mm each):",
         "  A + B share the front space (in line), C the middle, D the back.",
         "Each side the same (left half mirrored).",
         "Service: window off, unplug the 8 JST-SM, 4 screws: the driver",
         "  and the cover come down together (pigtails stay connected).",
         "JST-SM size is an estimate (26 x 15 mm mated, 6.5 mm tall).",
         "Ears show through the window between the strips (black)."]
for i, t in enumerate(notes): text(lx, ly + 200 + i * 20, t, 13, "#333", "start")

# ---------------- 2. section through an ear ----------------
KS, SX, SY = 7.0, 60, 960
text(40, SY - 150, "Section through the front ear (A + B), seen from the front: z from the window bottom", 18, anc="start", wt="bold")
def S(x, z): return SX + x * KS, SY - z * KS
ZW, ZP0, ZP1 = 3.175, 15.95, 17.95
rect(*S(0, 0), *S(85, ZW), fill="#a9d6f5", stroke="#6a9")
rect(*S(0, ZP0), *S(85, ZP1), fill="#2a2a2e")
xe0 = COV; xe1 = COV + 1.0 + 2 * (SM[0] + 3.0) + 1.0
xo = -(COV - 12) + 2                                              # show the last 12 mm of the cover
def X(x): return x + xo
rect(*S(X(COV - 12), 6.0), *S(X(COV), ZP0), fill="#18181b")        # cover (outer part)
rect(*S(X(xe0), ZP0 - 9.5), *S(X(xe1), ZP0), fill="#18181b")       # ear
for slot, name in ((0, "A"), (1, "B")):
    xa = COV + 1.0 + slot * (SM[0] + 3.0)
    rect(*S(X(xa), ZP0 - 8.2), *S(X(xa + SM[0] / 2), ZP0 - 1.7), fill="#f2f2f2", stroke="#777")
    rect(*S(X(xa + SM[0] / 2), ZP0 - 8.2), *S(X(xa + SM[0]), ZP0 - 1.7), fill="#d9d9d9", stroke="#777")
    text(*S(X(xa + SM[0] / 2), ZP0 - 5.6), name, 14, "#000", wt="bold")
for z, t, dz in [(ZP1, "plate top 17.95", -5), (ZP0, "plate underside 15.95", 9), (ZP0 - 9.5, "ear bottom 6.45", 4), (ZW, "window top 3.175", 4)]:
    line(*S(X(xe1) + 2, z), *S(X(xe1) + 14, z), "#777", 1, "3,3"); text(S(X(xe1) + 15, z)[0], S(0, z)[1] + dz, f"{t} mm", 12, "#333", "start")
text(*S(X(COV - 6), 10.5), "cover", 12, "#ddd")
text(*S(40, 4.6), "3.3 mm clear over the window under the ear", 12, "#246")

svg = ('<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1000" viewBox="0 0 1800 1000">'
       '<rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>")
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "ears_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"))
