#!/usr/bin/env python3
"""2D section from the front, through a strip lane at the hood center (driver rev E, 67.4 mm cover, gap 2.75 in), to scale.
Shows the first LEDs on each side, their 120 deg beams, and the rays that the driver cover blocks.
Writes enclosure/flat/images/revd_front_light.png."""
import math, os, subprocess

IN = 25.4
# z stack (hood_rib.scad)
Z_W, Z_P0, Z_P1 = IN / 8, 15.95, 17.95
LED_Z = Z_P0 - 2.0                      # LED face
DRV_Z1 = Z_P0 - 0.5; DRV_Z0 = DRV_Z1 - 1.6
DC_T, DC_XO, DC_CH = 1.2, 33.7, 2.6
DC_ZB = DRV_Z0 - 6.1 - 0.5 - DC_T; DC_ZE = DC_ZB + DC_CH
PH_D, PH_OUT, PH_H = 7.6, 4.5, 4.8
X1 = 2.75 * IN / 2                      # strip start (gap 2.75 in)
LEDS = [X1 + IN / 2 + IN * k for k in range(4)]
HALF = 60.0                             # beam half angle (120 deg)
CORNER = (DC_XO - DC_CH, DC_ZB)         # lowest cover edge seen from the LED (chamfer bottom)

XR, K = 118.0, 9.0
X0, ZB = 70 + XR * K, 470              # image origin: hood center, z = 0 (window bottom)
def P(x, z): return X0 + x * K, ZB - z * K

out = []
def add(s): out.append(s)
def A(a): return " ".join(f'{k.replace("_", "-")}="{v}"' for k, v in a.items())
def poly(pts, **a): add(f'<polygon points="{" ".join("%.1f,%.1f" % P(*p) for p in pts)}" {A(a)}/>')
def box(x0, z0, x1, z1, **a): poly([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], **a)
def line(a, b, c="#444", w=1.0, d=None):
    (x1, y1), (x2, y2) = P(*a), P(*b)
    add(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{c}" stroke-width="{w}"' + (f' stroke-dasharray="{d}"' if d else "") + "/>")
def text(x, y, t, sz=13, c="#222", anc="middle", wt="normal"):
    add(f'<text x="{x:.1f}" y="{y:.1f}" font-family="DejaVu Sans" font-size="{sz}" fill="{c}" text-anchor="{anc}" font-weight="{wt}">{t}</text>')
def ttext(x, z, t, **k): text(*P(x, z), t, **k)
def note(at, tx, tz, t, anc="start", c="#a00"):
    line(at, (tx, tz + 0.6), c, 1.0); ttext(tx + (0.5 if anc == "start" else -0.5), tz, t, sz=13, anc=anc, c="#222")

def ang(led, pt): return math.degrees(math.atan2(led - pt[0], LED_Z - pt[1]))   # from straight down, toward the center
def blocked(a): return (1 - math.sin(math.radians(a))) / 2                      # Lambertian flux share past angle a (long wall)

# window, plate
box(-XR, 0, XR, Z_W, fill="#9fc3e6", fill_opacity="0.75", stroke="#5a86b0")
box(-XR, Z_P0, XR, Z_P1, fill="#222", stroke="#000")
# beams first (under the parts), clipped to the drawn length
add('<clipPath id="c"><rect x="%.1f" y="0" width="%.1f" height="2000"/></clipPath><g clip-path="url(#c)">' % (X0 - XR * K, 2 * XR * K))
for s in (-1, 1):
    for i, x in enumerate(LEDS):
        d = (LED_Z - Z_W) * math.tan(math.radians(HALF))
        poly([(s * x, LED_Z), (s * (x - d), Z_W), (s * (x + d), Z_W)], fill="#f6d55c", fill_opacity="0.30" if i else "0.45", stroke="none")
    x = LEDS[0]                                                      # first LED: blocked wedge + inner beam edge below the window
    poly([(s * x, LED_Z), (s * DC_XO, LED_Z), (s * DC_XO, DC_ZE), (s * CORNER[0], CORNER[1])], fill="#d62728", fill_opacity="0.55", stroke="none")
    zc = LED_Z - x / math.tan(math.radians(HALF))
    line((s * x, LED_Z), (0, zc), "#b8860b", 1.3, "6,4")
    # the blocked ray (first LED) to the window
    xa = x - (LED_Z - Z_W) * (x - CORNER[0]) / (LED_Z - CORNER[1])
    line((s * x, LED_Z), (s * xa, Z_W), "#d62728", 1.6)
    for xl in LEDS[1:3]:
        xb = xl - (LED_Z - Z_W) * (xl - CORNER[0]) / (LED_Z - CORNER[1])
        line((s * xl, LED_Z), (s * xb, Z_W), "#d62728", 1.0, "4,3")
add('</g>')
# no direct light on the window under the cover
xa0 = LEDS[0] - (LED_Z - Z_W) * (LEDS[0] - CORNER[0]) / (LED_Z - CORNER[1])
for x in range(-int(xa0), int(xa0), 3): line((x, 0.3), (x + 2.5, Z_W - 0.3), "#555", 0.8)
# strips + LEDs + cut lines
for s in (-1, 1):
    box(s * X1, LED_Z + 1.2, s * XR, Z_P0, fill="#ece8da", stroke="#b9b39c")
    for x in LEDS + [LEDS[-1] + IN]:
        if x < XR: box(s * (x - 2.5), LED_Z, s * (x + 2.5), LED_Z + 1.2, fill="#f4c430", stroke="#a87")
    line((s * (X1 + 3 * IN), LED_Z + 0.5), (s * (X1 + 3 * IN), Z_P0 + 0.6), "#a33", 1.2, "3,2")
# driver, PH socket + plug (behind the section: dashed), cover section
box(-23, DRV_Z0, 23, DRV_Z1, fill="#2e7d32", stroke="#1b5e20")
box(-20, DRV_Z1, 20, Z_P0, fill="#8fa3c0", stroke="none")
for s in (-1, 1):
    box(s * (23 - PH_D), DRV_Z0 - PH_H, s * 23, DRV_Z0, fill="#f2f2f2", stroke="#888", stroke_dasharray="3,2")
    box(s * 23, DRV_Z0 - PH_H + 0.4, s * (23 + PH_OUT), DRV_Z0 - 0.4, fill="#3a3a3a", fill_opacity="0.6", stroke="#111", stroke_dasharray="3,2")
box(10, DRV_Z0 - 6.1, 16.3, DRV_Z0, fill="#333", fill_opacity="0.35", stroke="#333", stroke_dasharray="3,2")   # 100 uF cap
def prof(o): return [(-DC_XO + o, Z_P0), (-DC_XO + o, DC_ZE + o * 0.41), (-DC_XO + DC_CH + o * 0.414, DC_ZB + o),
                     (DC_XO - DC_CH - o * 0.414, DC_ZB + o), (DC_XO - o, DC_ZE + o * 0.41), (DC_XO - o, Z_P0)]
poly(prof(0) + prof(DC_T)[::-1], fill="#18181b", stroke="#000", stroke_width=1)
# LED dots
for s in (-1, 1):
    for x in LEDS[:3]: add('<circle cx="%.1f" cy="%.1f" r="3" fill="#d62728"/>' % P(s * x, LED_Z))

# angles + numbers
a = [ang(x, CORNER) for x in LEDS]
b = [blocked(v) * 100 for v in a]
gap_led = 2 * LEDS[0] / IN
zc = LED_Z - LEDS[0] / math.tan(math.radians(HALF))

# labels
text(70, 46, "FRONT VIEW SECTION  hood center through a strip lane, driver rev E (67.4 mm cover), center gap 2.75 in, to scale", 21, anc="start", wt="bold")
text(70, 74, "Seen from the front of the tank. Window, plate, strips and cover are cut; the PH plugs, socket and cap behind the cut are dashed. Control module above the plate not drawn.", 14, "#444", "start")
ttext(0, Z_P1 + 1.2, "plate 2 mm (black top)", sz=13, c="#222")
ttext(0, 11.0, "driver rev E", sz=13, c="#1b5e20", wt="bold")
ttext(0, 7.6, "cover 67.4 mm", sz=13, c="#000", wt="bold")
ttext(-XR + 1, 1.0, "window 1/8 in acrylic", sz=12, anc="start", c="#123")
note((LEDS[0], LED_Z - 0.2), 52, 30, f"LED 1: {LEDS[0] / IN:.2f} in from the center ({LEDS[0]:.1f} mm), face {LED_Z - Z_W:.1f} mm over the window")
note((X1 + 3 * IN, Z_P0 + 0.4), 112, 24, "3 in cut line", anc="end")
note((-DC_XO, 12), -40, 30, f"cover wall {X1 - DC_XO:.1f} mm from the strip end, {Z_P0 - DC_ZE:.1f} mm deep + {DC_CH} mm chamfer", anc="end", c="#000")
note((-CORNER[0] - 0.3, CORNER[1] - 0.3), -45, -6, f"cover bottom {DC_ZB:.1f} mm ({DC_ZB - Z_W:.1f} mm over the window)", anc="end", c="#000")
note((LEDS[0] - 7, LED_Z - 1.0), 50, -6, f"red: rays into the cover, {a[0]:.0f} to 90 deg from straight down (beam edge: 60 deg)")
note((xa0 - 3, 0), 40, -12, f"no direct light on the window for |x| &lt; {xa0:.1f} mm (hatched), all under the cover")
note((LEDS[1] - 40, LED_Z - 5.0), 60, -18, f"LED 2, 3: blocked past {a[1]:.0f} / {a[2]:.0f} deg (dashed)")
add('<circle cx="%.1f" cy="%.1f" r="4" fill="#b8860b"/>' % P(0, zc))
note((0, zc), -20, zc - 6, f"the two LED 1 beam edges (60 deg) meet {-zc:.1f} mm ({-zc / IN:.2f} in) under the window", anc="end", c="#b8860b")
# scale bar
line((-XR, -26), (-XR + IN, -26), "#222", 2); ttext(-XR + IN / 2, -28.5, "1 in", sz=12)

notes = [
    f"LED 1 (each side, 4 strips): the cover's lowest edge (chamfer bottom) is {a[0]:.1f} deg from straight down. The 120 deg beam (+-60 deg) passes it: the cover does not cut the beam.",
    f"It only catches the side light past {a[0]:.0f} deg toward the center: about {b[0]:.1f} % of LED 1's light (Lambertian, cover as a long wall). LED 2: {b[1]:.1f} %, LED 3: {b[2]:.2f} %, LED 4: {b[3]:.2f} %.",
    f"Total for the 4 LEDs next to the cover on each strip: {sum(b) / 4:.1f} % of their light, {sum(b) / 14 / 4 * 4:.2f} % of a 14-LED half strip (46 3/8 in: 7 x 3 in segments per side).",
    f"Most of that light would hit the window at &gt; {a[0]:.0f} deg anyway, where acrylic reflects 10-25 %, so the real loss is smaller.",
    f"Dark band: LED to LED across the center {gap_led:.2f} in (1 in elsewhere). The beams fill it {-zc / IN:.2f} in under the window, above the water in a normal setup.",
]
for i, t in enumerate(notes): text(70, ZB + 330 + i * 24, t, 14, "#222", "start")

H = ZB + 330 + len(notes) * 24 + 30
Wd = int(2 * X0)
svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{Wd}" height="{H}" viewBox="0 0 {Wd} {H}">'
       '<rect width="100%" height="100%" fill="#f5f5f3"/>' + "".join(out) + "</svg>")
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "flat", "images")
p = os.path.join(d, "revd_front_light.svg"); open(p, "w").write(svg)
subprocess.run(["rsvg-convert", "-o", p[:-4] + ".png", p], check=True)
print(os.path.normpath(p[:-4] + ".png"), "angles", [round(v, 1) for v in a], "blocked%", [round(v, 2) for v in b],
      "dark_x", round(xa0, 1), "meet_z", round(zc, 1), "cover_zb", round(DC_ZB, 2))
