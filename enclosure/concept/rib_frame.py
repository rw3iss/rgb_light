#!/usr/bin/env python3
"""Rough concept drawings for the rib-frame hood (2 mm plate, 1/2 in ribs, 1 in L sides).
Writes rib_section.svg/png (section through a rib + length layout) and end_cap.svg/png."""
import math, subprocess, pathlib

OUT = pathlib.Path(__file__).parent
FONT = 'font-family="DejaVu Sans, Arial, sans-serif"'

def poly(pts, fill, stroke="#222", sw=1.2, extra=""):
    p = " ".join(f"{x:.1f},{y:.1f}" for x, y in pts)
    return f'<polygon points="{p}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>'

def text(x, y, s, size=13, anchor="start", weight="normal", fill="#111"):
    return f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" text-anchor="{anchor}" font-weight="{weight}" fill="{fill}" {FONT}>{s}</text>'

def line(x1, y1, x2, y2, stroke="#333", sw=1, dash=None):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" stroke-width="{sw}"{d}/>'

def render(name, w, h, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">' \
          f'<rect width="{w}" height="{h}" fill="white"/>' + "".join(body) + "</svg>"
    (OUT / f"{name}.svg").write_text(svg)
    subprocess.run(["rsvg-convert", "-o", str(OUT / f"{name}.png"), str(OUT / f"{name}.svg")], check=True)

# ---------------------------------------------------------------- section
S = 120                      # px per inch
X0, BASE = 230, 470          # screen origin of (0 in, 0 in)
def P(x, y): return (X0 + x * S, BASE - y * S)
def R(x1, y1, x2, y2, fill, **k): return poly([P(x1, y1), P(x2, y1), P(x2, y2), P(x1, y2)], fill, **k)

T_ACR, L, T_L, T_PL, RIB, BEAM = 0.125, 1.0, 0.125, 0.079, 0.5, 0.5
yA = T_ACR                   # acrylic top
yLt = yA + L                 # L top = plate underside
yPt = yLt + T_PL             # plate top
yRt = yPt + RIB              # rib top
yBt = yRt + BEAM             # beam top
BX = [0.75, 5.25]            # edge bolt line (from the front face)
STRIPS = [2.062, 2.687, 3.312, 3.937]

b = []
b.append(text(40, 40, "Rib-frame hood: section through a rib (front → back), 48 in hood", 22, weight="bold"))
b.append(text(40, 64, "Rough concept, true scale (1 in = 120 px). Front of the tank on the left.", 14, fill="#555"))

# acrylic
b.append(R(0, 0, 6, yA, "#bfe3f5"))
# L angles
for m in (False, True):
    f = (lambda x: 6 - x) if m else (lambda x: x)
    pts = [(0, yA), (0, yLt), (1.0, yLt), (1.0, yLt - T_L), (T_L, yLt - T_L), (T_L, yA)]
    b.append(poly([P(f(x), y) for x, y in pts], "#9aa3ab"))
# LED strips + outer beam edge
for c in STRIPS:
    b.append(R(c - 0.197, yLt - 0.079, c + 0.197, yLt, "#f6d55c"))
ly = yLt - 0.079
for c, sgn in ((STRIPS[0], -1), (STRIPS[-1], 1)):
    dx = math.tan(math.radians(60)) * (ly - yA)
    b.append(line(*P(c, ly), *P(c + sgn * dx, yA), stroke="#e0a800", sw=1, dash="5,4"))
# plate
b.append(R(0, yLt, 6, yPt, "#5d6670"))
# rib (mitered ends): far wall light, walls dark
rib_o = [(0, yPt), (6, yPt), (5.5, yRt), (0.5, yRt)]
b.append(poly([P(*p) for p in rib_o], "#7f8a94"))
w = 0.0625; o = w * math.sqrt(2)
rib_i = [(w + o - w, yPt + w), (6 - o, yPt + w), (6 - (yRt - w - yPt) - o, yRt - w), ((yRt - w - yPt) + o, yRt - w)]
rib_i = [(o, yPt + w), (6 - o, yPt + w), (6 - o - (RIB - 2 * w), yRt - w), (o + (RIB - 2 * w), yRt - w)]
b.append(poly([P(*p) for p in rib_i], "#d5dade", sw=0.8))
# beam
b.append(R(2.75, yRt, 3.25, yBt, "#7f8a94"))
b.append(R(2.75 + w, yRt + w, 3.25 - w, yBt - w, "#ffffff", sw=0.8))
# eye bolt
cx, cy = P(3.0, yBt + 0.32)
b.append(f'<circle cx="{cx}" cy="{cy}" r="{0.13*S:.1f}" fill="none" stroke="#222" stroke-width="3"/>')
b.append(R(2.98, yBt, 3.02, yBt + 0.19, "#222"))

def screw_down(x, head_y, tip_y, head_on_top=True):
    out = [R(x - 0.079, tip_y, x + 0.079, head_y, "#444", sw=0.6)]
    out.append(R(x - 0.15, head_y, x + 0.15, head_y + 0.087, "#222", sw=0.6))
    return out

# edge bolts at a rib: access hole in rib top wall, head on rib bottom wall, F-F standoff, screw up from below
for x in BX:
    b.append(R(x - 0.19, yRt - w - 0.01, x + 0.19, yRt + 0.01, "white", stroke="white", sw=0))   # access hole
    b.append(R(x - 0.14, yA, x + 0.14, yLt - T_L, "#c9a227", sw=0.8))                              # standoff
    b += screw_down(x, yPt + w, yLt - T_L - 0.25)                                                   # top screw
    b.append(R(x - 0.079, yA - 0.03, x + 0.079, yA + 0.3, "#444", sw=0.6))                         # bottom screw shank
    b.append(R(x - 0.17, -0.03, x + 0.17, 0, "#f2f2f2", sw=0.6))                                    # nylon washer
    b.append(R(x - 0.15, -0.117, x + 0.15, -0.03, "#222", sw=0.6))                                  # head
# beam-to-rib through bolt (centre): head in the beam, nyloc under the plate, crush sleeve in the rib
b.append(R(3 - 0.19, yBt - w - 0.01, 3 + 0.19, yBt + 0.01, "white", stroke="white", sw=0))
b.append(R(3 - 0.11, yPt + w, 3 + 0.11, yRt - w, "#c9a227", sw=0.8))                              # sleeve
b.append(R(3 - 0.079, yLt - 0.12, 3 + 0.079, yRt + w, "#444", sw=0.6))
b.append(R(3 - 0.15, yRt + w, 3 + 0.15, yRt + w + 0.087, "#222", sw=0.6))
b.append(R(3 - 0.14, yLt - 0.12, 3 + 0.14, yLt, "#222", sw=0.6))                                   # nut

# callouts (number, anchor point in inches, label position px, text)
calls = [
    ("1", (3.0, yBt + 0.32), (930, 90), "Top beam 1/2 in sq. tube, lengthwise, + eye bolt / hook"),
    ("2", (4.6, yRt - 0.03), (930, 130), "Rib 1/2 in sq. tube, 6 in, 45° mitered ends (4 ribs)"),
    ("3", (3.0, yRt - 0.25), (930, 170), "Beam-rib bolt M4: head inside the beam (3/8 in access hole),"),
    ("4", (4.6, yPt - 0.04), (930, 230), "Plate 2 mm (0.080 in) aluminum, 6 × 48 in, top painted black"),
    ("5", (STRIPS[2], yLt - 0.05), (930, 270), "LED strips on the plate underside (4 at 0.625 in pitch)"),
    ("6", (5.85, 0.6), (930, 310), "Side L 1 × 1 × 1/8 in, 47.75 in, top leg under the plate"),
    ("7", (BX[1], 0.55), (930, 350), "Standoff M4 hex F-F 22 mm (fills the 0.875 in inside the L)"),
    ("8", (BX[1], yPt + 0.1), (930, 410), "Top screw M4 × 10: head inside the rib (access hole),"),
    ("9", (BX[1] + 0.12, -0.08), (930, 470), "Bottom screw M4 × 8 button head + nylon washer,"),
    ("10", (1.2, 0.06), (930, 530), "Window 1/8 in acrylic, 6 × 48 in, flush with the outside"),
]
extra = {"3": "sleeve in the rib, nyloc nut under the plate (strip-free zone)",
         "8": "through plate + L top leg into the standoff",
         "9": "up through the acrylic: removes the window alone"}
for n, (ax, ay), (lx, ly2), s in calls:
    lx += 110
    px, py = P(ax, ay)
    b.append(line(px, py, lx - 16, ly2 - 5, stroke="#c0392b", sw=1))
    b.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="3" fill="#c0392b"/>')
    b.append(f'<circle cx="{lx-4}" cy="{ly2-5}" r="11" fill="#c0392b"/>')
    b.append(text(lx - 4, ly2 - 1, n, 12, "middle", "bold", "white"))
    b.append(text(lx + 14, ly2, s, 13))
    if n in extra:
        b.append(text(lx + 14, ly2 + 17, extra[n], 13, fill="#444"))

# height dims (left)
for y, s in ((0, "0"), (yA, "0.125 acrylic"), (yLt, "1.125 plate underside"), (yPt, "1.204 plate top"),
             (yRt, "1.704 rib top"), (yBt, "2.204 beam top")):
    px, py = P(0, y)
    b.append(line(px - 66, py, px - 6, py, stroke="#999", sw=0.8, dash="3,3"))
    dy = {"1.125 plate underside": 10, "1.204 plate top": -4}.get(s, 4)
    b.append(text(px - 72, py + dy, s + " in", 11, "end", fill="#444"))
px1, py1 = P(0, -0.35); px2, _ = P(6, -0.35)
b.append(line(px1, py1, px2, py1, stroke="#444")); b.append(text((px1 + px2) / 2, py1 + 18, "6.0 in", 13, "middle"))
for x, lbl in ((BX[0], "0.75"), (BX[1], "5.25")):
    px, py = P(x, -0.2); b.append(text(px, py + 14, lbl, 10, "middle", fill="#666"))
b.append(text(P(3, 0.45)[0], P(3, 0.45)[1], "LED face 0.92 in above the window · 120° beams clear the L legs", 11, "middle", fill="#8a6d00"))
b.append(text(P(3, 0.3)[0], P(3, 0.3)[1], "bay: 25 mm clear under the plate for the boards", 11, "middle", fill="#555"))

# ---------------------------------------------------------------- length layout (front elevation)
K = 23.0; LX0, LB = 110, 800
def Q(x, y): return (LX0 + x * K, LB - y * K)
def RQ(x1, y1, x2, y2, fill, **k): return poly([Q(x1, y1), Q(x2, y1), Q(x2, y2), Q(x1, y2)], fill, **k)
b.append(text(40, 640, "Front view along the length (48 in, 1 in = 23 px, heights × 1)", 16, weight="bold"))
b.append(RQ(0, 0, 48, yA, "#bfe3f5", sw=0.6))
b.append(RQ(0.125, yA, 47.875, yLt, "#9aa3ab", sw=0.6))
b.append(RQ(0, yA, 0.125, yLt + 0.0, "#6c757d", sw=0.6)); b.append(RQ(47.875, yA, 48, yLt, "#6c757d", sw=0.6))
b.append(RQ(0, yLt, 48, yPt, "#5d6670", sw=0.6))
RIBS = [0.5, 22.0, 26.0, 47.5]
for r in RIBS:
    b.append(RQ(r - 0.25, yPt, r + 0.25, yRt, "#7f8a94", sw=0.6))
b.append(RQ(0.25, yRt, 47.75, yBt, "#7f8a94", sw=0.6))
b.append(RQ(22.25, yA + 0.05, 25.75, yLt - 0.05, "#e8f4e8", stroke="#2e7d32", sw=0.8, extra='stroke-dasharray="4,3"'))
b.append(text(Q(24, 0.5)[0], Q(24, 0.5)[1] + 4, "bay", 11, "middle", fill="#2e7d32"))
BOLTS = [(0.5, "rib"), (11.25, "mid"), (22.0, "rib"), (26.0, "rib"), (36.75, "mid"), (47.5, "rib")]
for x, kind in BOLTS:
    col = "#c0392b"
    b.append(line(*Q(x, -0.15), *Q(x, yPt + 0.05), stroke=col, sw=1.4, dash="3,2"))
    b.append(text(Q(x, 0)[0], Q(x, 0)[1] + 22, f"{x:g}", 10, "middle", fill=col))
b.append(text(Q(0, 0)[0], LB + 44, "Edge bolts (red): 6 per long side, max gap 11 in; each = top screw + 22 mm standoff + bottom screw. "
              "End caps add 2 more each (16 total).", 12, fill="#333"))
b.append(text(Q(0, 0)[0], LB + 62, "Ribs at 0.5 / 22 / 26 / 47.5 in, all over strip-free plate (strip runs 0.75–21.75 and 26.25–47.25 in). "
              "Window holes 6 mm (acrylic grows 3× more than aluminum).", 12, fill="#333"))
render("rib_section", 1600, 880, b)

# ---------------------------------------------------------------- end cap, cabinet oblique
C = 85; OX, OY = 160, 470
def I(X, Y, Z):
    k = 0.5
    return (OX + (X + k * Y * math.cos(math.radians(40))) * C, OY - (Z + k * Y * math.sin(math.radians(40))) * C)
e = []
e.append(text(40, 40, "End cap: 1 × 1 × 1/8 in L, 6.0 in long, top leg notched 1 in at each end", 22, weight="bold"))
e.append(text(40, 64, "Seen from outside the hood end, from above. Y = into the hood. Ghost = side L and plate it meets.", 14, fill="#555"))
t = 0.125
# ghost side L's running into the hood (behind) at both corners
for xo, m in ((0, 1), (6, -1)):
    for yy in (t, 3.0):
        pass
    pts_far = [(xo, 3.0, 0), (xo, 3.0, 1), (xo + m * 1, 3.0, 1), (xo + m * 1, 3.0, 1 - t), (xo + m * t, 3.0, 1 - t), (xo + m * t, 3.0, 0)]
    e.append(poly([I(*p) for p in pts_far], "none", stroke="#7a9cc6", sw=1, extra='stroke-dasharray="5,4"'))
    for (x, z) in ((xo, 0), (xo, 1), (xo + m * 1, 1), (xo + m * 1, 1 - t)):
        e.append(line(*I(x, t, z), *I(x, 3.0, z), stroke="#7a9cc6", dash="5,4"))
# ghost plate outline above (Z = 1 .. 1.079)
for zz in (1.079 + 0.0,):
    e.append(poly([I(0, 0, 1.079 + 0.35), I(6, 0, 1.079 + 0.35), I(6, 3.0, 1.079 + 0.35), I(0, 3.0, 1.079 + 0.35)],
                  "none", stroke="#aaa", sw=1, extra='stroke-dasharray="2,4"'))
e.append(text(*I(6.15, 2.6, 1.45), "plate (lifted to show)", 12, fill="#888"))
# +X faces visible: right end of vertical leg, right notch face of the tab
e.append(poly([I(6, 0, 0), I(6, t, 0), I(6, t, 1), I(6, 0, 1)], "#7d868e"))
e.append(poly([I(5, t, 1 - t), I(5, 1, 1 - t), I(5, 1, 1), I(5, t, 1)], "#7d868e"))
# top surface
top = [(0, 0), (6, 0), (6, t), (5, t), (5, 1), (1, 1), (1, t), (0, t)]
e.append(poly([I(x, y, 1) for x, y in top], "#c3cad0"))
# front face
e.append(poly([I(0, 0, 0), I(6, 0, 0), I(6, 0, 1), I(0, 0, 1)], "#a7b0b8"))
# holes in tab
for hx in (2.25, 3.75):
    cx, cy = I(hx, 0.5, 1)
    e.append(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="9" ry="4" fill="#333"/>')
# optional face cut-outs (dashed)
cx, cy = I(3.0, 0, 0.5)
e.append(f'<rect x="{cx-0.75*C:.1f}" y="{cy-0.18*C:.1f}" width="{1.5*C:.1f}" height="{0.36*C:.1f}" fill="none" stroke="#555" stroke-dasharray="4,3"/>')
# acrylic under
e.append(poly([I(0, 0, -t), I(6, 0, -t), I(6, 0, 0), I(0, 0, 0)], "#bfe3f5"))
e.append(poly([I(6, 0, -t), I(6, 3.0, -t), I(6, 3.0, 0), I(6, 0, 0)], "#d8eef9", sw=0.8))
# callouts
ec = [((0.5, 0.55, 1), (40, 120), "Notch 1 × 1 in at each end: the side L top leg sits here,"),
      ((3.0, 0.6, 1), (40, 160), "Tab 4 in: under the plate, same level as the side L top legs"),
      ((2.25, 0.5, 1), (560, 120), "2 × M4 at 2.25 / 3.75 in, 0.5 in in: end rib → plate → tab → standoff → acrylic"),
      ((3.0, 0, 0.5), (560, 640), "Face 6 × 1 in covers the side L ends; optional panel / DC cut-out (dashed)"),
      ((1.0, 0, -t / 2), (40, 640), "Window runs under the cap, flush with its face")]
ext = {0: "both legs square: one cap closes the corner, no miters"}
for i, ((X, Y, Z), (lx, ly2), s) in enumerate(ec):
    px, py = I(X, Y, Z)
    e.append(line(px, py, lx + (0 if lx > 300 else 10), ly2 + 6, stroke="#c0392b"))
    e.append(f'<circle cx="{px:.1f}" cy="{py:.1f}" r="3" fill="#c0392b"/>')
    e.append(text(lx, ly2, s, 13))
    if i in ext: e.append(text(lx, ly2 + 17, ext[i], 13, fill="#444"))
render("end_cap", 1240, 700, e)
print("ok")
