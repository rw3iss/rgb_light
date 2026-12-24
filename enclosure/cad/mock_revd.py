#!/usr/bin/env python3
"""2D mocks from underneath (window off), 46 3/8 in hood center, to scale:
  1. driver rev D as built: JST PH sockets on the board edges, 69 mm wide driver cover, center gap 2.75 in.
  2. alternative: the rev C 49 mm cover with 8 bumps at the strip ends, each housing a PH socket on a pigtail
     (from the driver pads); the strip lead plugs in. The cover stays 49 mm between the strips.
Writes enclosure/flat/images/revd_mock.png."""
import os, subprocess

IN = 25.4
W = 6 * IN
TA = IN / 8
PL_Y = ((W - 5.73 * IN) / 2, W - (W - 5.73 * IN) / 2)
LANES = [(16.4, 26.4), (52.9, 62.9), (89.5, 99.5), (126.0, 136.0)]
SY = [(a + b) / 2 for a, b in LANES]
DRV = (-23, 15, 23, 123)
DRV_HP = [(20, 21.7), (-20, 21.7), (20, 119.5), (-20, 119.5)]
COVY = (13.9, 137.0)
PH_W, PH_D, PH_OUT = 11.9, 7.6, 4.5
GROUPS = [15 + 13 + 18.5 * k + 7 for k in range(4)]          # PH socket centers (hood y)
END_PAD = 0.65 * IN                                          # strip end to end face, the same padding as the front strip to the L wall
XR = 125.0                                                   # half-width of the view (mm from the hood center)

out = []
def add(s): out.append(s)
def A(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def rect(x0, y0, x1, y1, **a): add(f'<rect x="{min(x0, x1):.1f}" y="{min(y0, y1):.1f}" width="{abs(x1 - x0):.1f}" height="{abs(y1 - y0):.1f}" {A(a)}/>')
def poly(pts, **a): add(f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" {A(a)}/>')
def pline(pts, c="#444", w=1.0, d=None): add(f'<polyline points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="none" stroke="{c}" stroke-width="{w}" stroke-linejoin="round"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
def text(x, y, t, sz=12, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')
def hexagon(P, x, y, af=7.0, **a):
    import math
    r = af / 2 / math.cos(math.radians(30))
    poly([P(x + r * math.cos(math.radians(60 * i)), y + r * math.sin(math.radians(60 * i))) for i in range(6)], **a)


def panel(Y0, title, sub, x_strip, cover):
    K, X0 = 3.6, 60 + XR * 3.6
    def P(x, y): return X0 + x * K, Y0 + (W - y) * K       # from below: front at the bottom, the hood's left on the left
    text(40, Y0 - 44, title, 19, anc="start", wt="bold")
    text(40, Y0 - 20, sub, 13, "#444", "start")
    rect(*P(-XR, 0), *P(XR, W), fill="#c8cacd")                                   # L walls / frame (window off)
    rect(*P(-XR, PL_Y[0]), *P(XR, PL_Y[1]), fill="#2b2c30")                        # plate underside (black)
    for y in (TA,):
        pass
    # strips + LEDs + 3 in cut marks
    for (y0, y1) in LANES:
        for s in (-1, 1):
            rect(*P(s * x_strip, y0), *P(s * XR, y1), fill="#ece8da", stroke="#b9b39c")
            x = x_strip
            while x + 3 * IN <= XR + 1e-6:
                x += 3 * IN
                add(f'<line x1="{P(s * x, y0)[0]:.1f}" y1="{P(0, y0)[1]:.1f}" x2="{P(s * x, y1)[0]:.1f}" y2="{P(0, y1)[1]:.1f}" stroke="#a33" stroke-width="1" stroke-dasharray="3,2"/>')
            x = x_strip + IN / 2
            while x < XR:
                rect(*P(s * x - 2.5, (y0 + y1) / 2 - 2.5), *P(s * x + 2.5, (y0 + y1) / 2 + 2.5), fill="#f4d35e", stroke="#a88")
                x += IN
    for i, (y0, y1) in enumerate(LANES):
        text(*P(-XR + 3, (y0 + y1) / 2 - 1.3), f"strip {'ABCD'[i]}", 11, "#333", "start")
    # center edge-bolt standoffs (front, back)
    for y in (0.40 * IN, W - 0.40 * IN):
        hexagon(P, 0, y, fill="#c9a43a", stroke="#7a5")
    cover(P)
    # dims
    yd = -3.0
    pline([P(-x_strip, yd), P(x_strip, yd)], "#222", 1.2)
    for s in (-1, 1): pline([P(s * x_strip, yd - 1.5), P(s * x_strip, yd + 1.5)], "#222", 1.2)
    text(*P(0, yd - 4.2), f"center gap {2 * x_strip / IN:.2f} in ({2 * x_strip:.1f} mm)", 13, "#111", wt="bold")
    text(*P(-XR + 2, W - 1.0), "back", 11, "#333", "start"); text(*P(-XR + 2, 0.6), "front", 11, "#333", "start")
    return P, K


def plug_box(P, x0, x1, yc, w, **a): rect(*P(x0, yc - w / 2), *P(x1, yc + w / 2), **a)


# ---------------- 1. rev D as built ----------------
X1 = 34.925                                                  # strip start (gap 2.75 in)
def cover_revd(P):
    xo, ch = 34.5, 2.6
    rect(*P(-xo, COVY[0]), *P(xo, COVY[1]), fill="#18181b", fill_opacity="0.82", stroke="#000", stroke_width=1.5)
    rect(*P(-xo + ch, COVY[0] + 1.2), *P(xo - ch, COVY[1] - 1.2), fill="none", stroke="#555", stroke_dasharray="4,3")   # chamfer line
    rect(*P(*DRV[:2]), *P(*DRV[2:]), fill="none", stroke="#4caf50", stroke_width=1.3, stroke_dasharray="6,4")
    for x, y in DRV_HP:
        add(f'<circle cx="{P(x, y)[0]:.1f}" cy="{P(x, y)[1]:.1f}" r="{3.1 * 3.6:.1f}" fill="#555" stroke="#999"/>')
    for s in (-1, 1):
        for k, gy in enumerate(GROUPS):
            plug_box(P, s * (23 - PH_D), s * 23, gy, PH_W, fill="#f2f2f2", stroke="#888")                 # socket
            plug_box(P, s * 23, s * (23 + PH_OUT), gy, PH_W - 0.6, fill="#3a3a3a", stroke="#111")         # plug
            for e in (-1, 1):                                                                              # retainer posts
                rect(*P(s * 28.7 - 0.8, gy + e * (PH_W / 2 - 0.6) - 0.6), *P(s * 28.7 + 0.8, gy + e * (PH_W / 2 - 0.6) + 0.6), fill="#777")
            xi = s * 31.0
            slot_y = SY[k] if abs(SY[k] - 21.7) >= 4.4 else 21.7 + 4.4
            pline([P(s * (23 + PH_OUT), gy), P(xi, gy), P(xi, slot_y), P(s * (X1 + 2), slot_y), P(s * (X1 + 2), SY[k])], "#3d7dd8", 2.4)
            rect(*P(s * 33.3, slot_y - 3.3), *P(s * 34.5, slot_y + 3.3), fill="#e67e22")                    # pinch slot
            text(*P(s * 16.5, gy - 1.2), "ABCD"[k], 11, "#000", wt="bold")
    text(*P(0, 112), "driver cover rev D", 13, "#eee", wt="bold")
    text(*P(0, 106), "69 x 123 mm", 11, "#ccc")
    text(*P(0, 101), "(driver rev D, dashed)", 10, "#9c9")

# ---------------- 2. narrow cover + 8 bumps at the strip ends ----------------
BX0, BWALL = 24.5, 1.2
BUMP_X1 = BX0 + PH_D                                         # socket back at the cover wall line, opening flush with the bump face (pins + pigtail inside the cover)
X2 = BUMP_X1 + PH_OUT + 2.5                                  # strip start: plug + lead bend
BUMP_W = PH_W + 2 * BWALL + 0.6
def cover_bumps(P):
    xo = 24.5
    pts = []
    rect(*P(-xo, COVY[0]), *P(xo, COVY[1]), fill="#18181b", fill_opacity="0.82", stroke="#000", stroke_width=1.5)
    for s in (-1, 1):
        for k in range(4):
            yc = SY[k]
            rect(*P(s * xo, yc - BUMP_W / 2), *P(s * BUMP_X1, yc + BUMP_W / 2), fill="#18181b", fill_opacity="0.82", stroke="#000", stroke_width=1.5)
            plug_box(P, s * (BUMP_X1 - PH_D), s * BUMP_X1, yc, PH_W, fill="#f2f2f2", stroke="#888")          # socket on its pigtail
            plug_box(P, s * BUMP_X1, s * (BUMP_X1 + PH_OUT), yc, PH_W - 0.6, fill="#3a3a3a", stroke="#111")  # strip plug
            pline([P(s * (BUMP_X1 + PH_OUT), yc), P(s * (X2 + 1.5), yc)], "#3d7dd8", 2.4)                     # strip lead
            gy = GROUPS[k]
            pline([P(s * 19, gy), P(s * 21.5, gy), P(s * 21.5, yc), P(s * (BUMP_X1 - PH_D), yc)], "#e67e22", 2.4, "5,3")   # pigtail (inside)
            text(*P(s * (BUMP_X1 - PH_D / 2), yc - 1.3), "ABCD"[k], 11, "#000", wt="bold")
    rect(*P(*DRV[:2]), *P(*DRV[2:]), fill="none", stroke="#4caf50", stroke_width=1.3, stroke_dasharray="6,4")
    for x, y in DRV_HP:
        add(f'<circle cx="{P(x, y)[0]:.1f}" cy="{P(x, y)[1]:.1f}" r="{3.1 * 3.6:.1f}" fill="#555" stroke="#999"/>')
    text(*P(0, 80), "rev C cover", 12, "#eee", wt="bold")
    text(*P(0, 74), "49 x 123 mm", 11, "#ccc")
    text(*P(0, 69), f"+ 8 bumps {BUMP_X1 - xo:.1f} x {BUMP_W:.1f}", 11, "#ccc")
    text(*P(0, 64), "(driver rev C, dashed)", 10, "#9c9")

end1 = (46.375 * IN / 2 - X1 - 21 * IN) / IN
end2 = (46.375 * IN / 2 - X2 - 21 * IN) / IN
P1, K = panel(120, "1. Driver rev D as built, from underneath (window off), 46 3/8 in hood center, to scale",
              f"JST PH sockets on both board edges, plugs inside the 69 mm cover, cables pinched in the wall slots. Strip ends {end1:.2f} in from the end faces.", X1, cover_revd)
P2, _ = panel(120 + 152.4 * 3.6 + 150, "2. Rev C cover + 8 bumps at the strip ends (each houses a PH socket on a pigtail from the driver pads)",
              f"Cover stays 49 mm between the strips. Strips start after the plugs: gap {2 * X2 / IN:.2f} in, strip ends {end2:.2f} in from the end faces (limit 0.65 in).", X2, cover_bumps)

# legend
lx, ly = 60 + 2 * XR * 3.6 + 40, 140
leg = [("#18181b", "driver cover (printed, black), seen from below"), ("#f2f2f2", "JST PH 5-pin socket (S5B-PH-K-S), 11.9 x 7.6 mm"),
       ("#3a3a3a", "PH plug (PHR-5), sticks out 4.5 mm"), ("#3d7dd8", "strip cable (5 x 24 AWG)"), ("#e67e22", "1: pinch slot in the cover wall / 2: pigtail to the driver pads"),
       ("#ece8da", "LED strip, 10 mm (red dashes: 3 in cut lines)"), ("#f4d35e", "LED (1 / in)"), ("#c9a43a", "center edge-bolt standoff"), ("#c8cacd", "L walls (window off)")]
for i, (c, t) in enumerate(leg):
    rect(lx, ly + i * 26 - 9, lx + 18, ly + i * 26 + 9, fill=c, stroke="#333"); text(lx + 28, ly + i * 26 + 5, t, 13, anc="start")
notes = ["Both at 46 3/8 in: 7 x 3 in segments per side, same as now.",
         "End padding kept >= 0.65 in = the front strip's 13.2 mm",
         "to the L wall (strip end to the end face).",
         f"1: gap 2.75 in, ends {end1:.2f} in. 2: gap {2 * X2 / IN:.2f} in, ends {end2:.2f} in.",
         "2 needs the driver back at rev C (pads) + 8 pigtails,",
         "and the bumps sit on the strip lanes (no LED there).",
         "Sizes: board 108 x 46, PH from the JST drawing,",
         "plug overhang and bends estimated (+-1 mm)."]
for i, t in enumerate(notes): text(lx, ly + 260 + i * 20, t, 13, "#333", "start")

H = int(120 + 2 * 152.4 * 3.6 + 150 + 70)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="1900" height="{H}" viewBox="0 0 1900 {H}">'
       '<rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>")
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "revd_mock.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"), f"gap1={2 * X1 / IN:.3f} gap2={2 * X2 / IN:.3f} end1={end1:.3f} end2={end2:.3f} bump={BUMP_X1 - 24.5:.1f}x{BUMP_W:.1f}")
