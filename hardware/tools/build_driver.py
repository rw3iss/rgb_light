"""
Driver module PCB rev D (108 x 46 mm, 2 layers, flat): placement, power copper, hand-routed channel
columns, autoroute the logic, finish, DRC, fab outputs.

Run with KiCad's Python:  /usr/bin/python3 build_driver.py [--no-route] [--fab]

Mounting: component side DOWN under the hood's LED plate (back of the PCB on a thermal pad).
x = 0 is the FRONT short edge, x = W the BACK short edge (J1 12 V + J2 BUS IN, next to the grommet).
y = 0 edge = RIGHT hood half (J8..J11), y = H edge = LEFT hood half (J4..J7), seen from the front of the tank.

Power layout
- Both long edges: 20 solder holes for strip wires (4 groups x +12V R G B W), the two rows in parallel.
- F.Cu: +12V band along each long edge (feeds every pin 1) joined by a +12V strip at the back
  (bulk caps, TVS, fuse output). Center: GND pour, MOSFETs, logic, and a 3 mm GND spine above the
  lower band that carries the return current to the back (vias to B.Cu), then B.Cu to J1 GND.
- B.Cu: one 1.0 mm vertical column per channel from the top hole to the bottom hole (OUTn); the
  MOSFET drain drops onto it with two vias. GND pour fills between the columns and the whole back.
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center, place_pad

W, H = 108.0, 46.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.6, 0.25, 0.8, 0.4), ("HighCurrent", 0.8, 0.2, 1.0, 0.5)]
PATTERNS = [("HighCurrent", p) for p in ("+12V", "+12V_IN", "GND", "*OUT*")] + \
           [("Power", p) for p in ("+3V3", "+12V_BUS", "*+12V_LOGIC")]
RAILS = {"GND", "+3V3", "+12V", "+12V_IN", "+12V_BUS"}

b = L.Board("aqualight-driver", "driver", W, H, CLASSES, PATTERNS, RAILS)

PITCH = 3.5                   # wire hole pitch
GP = 18.5                     # strip group pitch
X0 = 13.0                     # pin 1 (+12V) of strip A
ROW_R, ROW_L = 4.0, H - 4.0   # hole rows: right half (y = 0 edge), left half (y = H edge)
BAND_IN = 8.6                 # +12V bands: y < BAND_IN and y > H - BAND_IN
STRIP_X = (87.2, 97.5)        # +12V strip at the back joining the two bands
Q_DRAIN_Y = 12.5              # MOSFET drain pad row
SPINE_Y, SPINE_W = 35.0, 3.0  # F.Cu GND spine
SPINE_X = (12.0, 85.1)
SPINE_VIAS = [(x, y) for x in (84.0, 85.1, 86.2) for y in (34.2, 35.2, 36.2)]
# bus corridor J3 (front) -> back, above the spine: (net, J3 pin, corridor y, riser x at J3, via x at the back, width)
CORRIDOR = [("+12V_BUS", "1", 30.7, 13.4, 86.0, 0.6), ("I2C_SDA", "3", 31.6, 12.5, 85.2, 0.25),
            ("I2C_SCL", "4", 32.25, 11.9, 84.4, 0.25), ("BUS_OE_N", "5", 32.9, 11.3, 83.6, 0.25)]
HOLES = {"H1": (6.7, 3.0), "H2": (6.7, H - 3.0), "H3": (W - 3.5, 3.0), "H4": (W - 3.5, H - 3.0)}   # rev C: front holes 3.2 mm in (clear of the hood L leg)
BUS_PIN_X = W - 9.5           # J2 pin row (opening flush with the back edge); J3 mirrored at the front
J1_XY = (102.0, 29.5)         # J1 pin 1 (+12V_IN); pin 2 (GND) 6 mm below


def pin_x(k, i):
    """x of hole i (0 = +12V, 1..4 = R G B W) of strip group k."""
    return X0 + GP * k + PITCH * i


def col_x(n):
    k, c = divmod(n, 4)
    return pin_x(k, c + 1)


# rev D: strip connectors = JST PH 2.0 mm 5-pin side entry (S5B-PH-K-S), opening flush with each long edge.
# Physical order on both edges (low x -> high x): +12V, R, G, B, W, centered on the old 3.5 mm hole group.
PH_P = 2.0
PH_EDGE = 6.3                 # pin row from the edge (mating face 0.05 mm inside the edge)


def ph_x(k, i):
    """x of PH pin position i (0 = +12V, 1..4 = R G B W) of strip group k."""
    return pin_x(k, 2) + PH_P * (i - 2)


def gnd_vias(ref, num, n=2):
    """Vias from an SMD GND pad down to the B.Cu GND pour, one each side of the pad (across its axis)."""
    fp = b.fps[ref]
    pad = [p for p in fp.Pads() if p.GetNumber() == num][0]
    px, py = L.xy(pad.GetPosition())
    cx, cy = L.xy(fp.GetPosition())
    bb = pad.GetBoundingBox()
    if abs(px - cx) > abs(py - cy):                # pads side by side in x: vias above / below
        off = bb.GetHeight() / 2e6 + 0.85
        spots = [(px, py - off), (px, py + off)]
    else:
        off = bb.GetWidth() / 2e6 + 0.85
        spots = [(px - off, py), (px + off, py)]
    spots = [s for s in spots if 0.9 <= s[0] <= W - 0.9 and 0.9 <= s[1] <= H - 0.9]   # never off the board edge
    for x, y in spots[:n]:
        b.track("GND", [(px, py), (x, y)], 0.8)
        b.via("GND", x, y, d=1.0, drill=0.5)


# Autorouter-only keepouts (written into the DSN, not the board): keep signal tracks out of the +12V bands
# and strip on F.Cu (they would cut the strip current path) and out of the 10 A GND path on the back B.Cu.
ROUTE_KEEPOUTS = [("F.Cu", (0.3, 0.3, 88.0, BAND_IN - 1.0)), ("F.Cu", (0.3, H - BAND_IN + 1.0, 88.0, H - 0.3)),
                  ("F.Cu", (88.0, 0.3, 95.5, H - 0.3)), ("B.Cu", (83.5, 33.8, W - 0.3, H - 0.3))]


def dsn_keepouts(path):
    txt = open(path).read()
    ko = ""
    for layer, (x0, y0, x1, y1) in ROUTE_KEEPOUTS:
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
        ko += f'    (keepout "" (polygon {layer} 0 ' + " ".join(
            f"{(L.OX + x) * 1000:.0f} {-(L.OY + y) * 1000:.0f}" for x, y in pts) + "))\n"
    i = txt.index("    (plane ")
    open(path, "w").write(txt[:i] + ko + txt[i:])


HOP_Y = 20.4          # row of the B.Cu hop vias just below the gate resistors


def pwm_fanout():
    """Hand-route PCA9685 LEDn -> gate resistor n (locked). The PCA9685 pin order runs against the channel
    order, so every line hops over the others on B.Cu (in the GND finger next to its column).
    Left pins (LED0-7) and right pins LED8-11: lane at the pin's y. LED12-15 rise first to lanes above U2.
    Returns keep-out rectangles for the small-part placer."""
    rects, segs = [], []

    def seg(net, pts, layer=pcbnew.F_Cu):
        b.track(net, pts, 0.25, layer=layer)
        if layer == pcbnew.F_Cu:
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                rects.append((min(x0, x1) - 0.45, min(y0, y1) - 0.45, max(x0, x1) + 0.45, max(y0, y1) + 0.45))

    for n in range(16):
        net = f"PWM{n}"
        px, py = [L.xy(p.GetPosition()) for p in b.fps["U1"].Pads() if L.short(p.GetNetname()) == net][0]
        gx, gy = [L.xy(p.GetPosition()) for p in b.fps[f"R{10 + 2 * n}"].Pads() if L.short(p.GetNetname()) == net][0]
        cx = col_x(n)
        if n < 8:                                     # left: lane at pin y, hop in the finger left of the column
            xt, lane = cx - 1.75, [(px, py)]
            ly = py
        elif n < 12:                                  # right, near: lane at pin y, hop right of the column
            xt, lane = cx + 1.75, [(px, py)]
            ly = py
        else:                                         # right, far: rise to a lane above U2
            j = 15 - n
            xr, ly = 53.55 + 0.65 * j, 21.05 + 0.65 * j
            xt, lane = cx + 1.75, [(px, py), (xr, py), (xr, ly)]
        lane.append((xt, ly))
        seg(net, lane)
        if n == 15:                                   # top lane: nothing above it, straight up on F.Cu
            seg(net, [(xt, ly), (xt, HOP_Y), (gx, HOP_Y), (gx, gy)])
            continue
        b.via(net, xt, ly, d=0.6, drill=0.3)
        seg(net, [(xt, ly), (xt, HOP_Y)], layer=pcbnew.B_Cu)
        b.via(net, xt, HOP_Y, d=0.6, drill=0.3)
        if n < 8:
            seg(net, [(xt, HOP_Y), (gx, HOP_Y - 0.8), (gx, gy)])
        else:
            seg(net, [(xt, HOP_Y), (gx, HOP_Y), (gx, gy)])
    return rects


def build():
    board = b.new_board()
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0):
        place_center(fps[ref], x, y, rot)
        placed.add(ref)

    # ---- edges: strip holes (pin 1 = +12V toward the front), bus connectors, 12 V input
    for k in range(4):
        place_pad(fps[f"J{8 + k}"], "1", ph_x(k, 4), PH_EDGE, 180)          # right edge: turned 180 deg, pin 1 = W
        place_pad(fps[f"J{4 + k}"], "1", ph_x(k, 0), H - PH_EDGE, 0)        # left edge: pin 1 = +12V
        placed |= {f"J{8 + k}", f"J{4 + k}"}
    place_pad(fps["J2"], "6", BUS_PIN_X, 10.5, 90)     # opening -> back edge, pin 1 at the bottom
    place_pad(fps["J3"], "1", W - BUS_PIN_X, 15.75, 270)  # opening -> front edge, pin 1 at the top
    place_pad(fps["J1"], "1", J1_XY[0], J1_XY[1], 270)  # pin 2 (GND) below pin 1
    placed |= {"J1", "J2", "J3"}
    for ref, (x, y) in HOLES.items():
        fix(ref, x, y)

    # ---- back +12V strip: bulk caps (GND pad down), TVS, fuse
    for ref, y in (("C1", 5.35), ("C9", 15.25), ("C11", 25.15)):
        fix(ref, 91.4, y, 270)
    fix("D1", 91.0, 35.0, 0)
    fix("C10", 91.2, H - 4.4, 0)
    fix("F1", 97.8, 30.5, 90)                         # vertical: pad 2 (+12V) up into the strip
    if b.pad_xy("F1", "2")[1] > b.pad_xy("F1", "1")[1]:
        fix("F1", 97.8, 30.5, 270)
    # front: bus diode next to J3 pin 1, ceramic bulk in the bands
    fix("D4", 8.0, 10.9, 0)
    fix("C2", 2.0, 4.5, 90)                          # rev C: in the corner, outside the moved H1 / H2
    fix("C3", 2.0, H - 4.5, 90)

    # ---- MOSFET row: drain (pad 3) up on its column, gate R + pull-down below
    for n in range(16):
        x = col_x(n)
        place_pad(fps[f"Q{n + 1}"], "3", x, Q_DRAIN_Y, 90)
        place_center(fps[f"R{10 + 2 * n}"], x - 0.95, 17.6, 90)
        place_center(fps[f"R{11 + 2 * n}"], x + 0.95, 18.4, 90)
        placed |= {f"Q{n + 1}", f"R{10 + 2 * n}", f"R{11 + 2 * n}"}
    # logic
    fix("U1", 49.5, 25.6, 0)
    fix("U3", (col_x(7) + col_x(8)) / 2, 13.2, 90)
    fix("U2", 76.0, 27.0, 0)
    fix("D2", 84.1, 24.0, 0)
    if b.pad_xy("D2", "2")[0] < b.pad_xy("D2", "1")[0]:
        fix("D2", 84.1, 24.0, 180)                     # anode (pad 2) toward the +12V strip
    # test points: on their own copper where it is free (12 V band, GND spine) or next to the J3 risers
    fix("TP1", 4.6, 7.8)
    fix("TP3", 14.5, SPINE_Y)
    for ref, x in (("TP2", 3.0), ("TP4", 5.8), ("TP5", 8.6)):
        fix(ref, x, 34.6)
    fix("C8", 49.5, 17.3, 0)
    fix("C6", 49.5, 19.0, 0)
    lanes = pwm_fanout()
    keepouts = [(0, 0, STRIP_X[0], 20.2), (0, 30.4, W, H), (84.0, 0, W, H), (0, 0, 13.0, H)] + lanes
    b.place_small(placed, keepouts, hints={"C7": ("U1", "28"),
                                           "C4": ("U2", "3"), "C5": ("U2", "2"), },
                  first=("C4", "C5", "C7"), gap=0.25)
    b.outline()

    # ---- hand-routed high-current copper (locked)
    for n in range(16):
        k, c = divmod(n, 4)
        x = col_x(n)
        px = ph_x(k, c + 1)                                                          # column + jogs to the PH pins
        b.track(f"OUT{n}", [(px, PH_EDGE), (px, 7.6), (x, 9.6), (x, H - 9.6), (px, H - 7.6), (px, H - PH_EDGE)],
                1.0, layer=pcbnew.B_Cu)
        for vy in (10.0, 10.9):
            b.via(f"OUT{n}", x, vy, d=0.8, drill=0.4)
        b.track(f"OUT{n}", [(x, 10.0), (x, Q_DRAIN_Y)], 0.8)                       # drain drop
        sx, sy = b.pad_xy(f"Q{n + 1}", "2")                                         # source -> B.Cu GND
        b.track("GND", [(sx, sy), (x + 1.75, 15.9)], 0.6)
        b.via("GND", x + 1.75, 15.9, d=0.8, drill=0.4)
    # rev D: the F.Cu GND island at U3 (LM75B) between the band and the drain drops: one via down to the B.Cu GND pour
    ux, uy = b.pad_xy("U3", "5")
    b.via("GND", ux - 0.75, BAND_IN + 0.8, d=0.6, drill=0.3)
    # GND spine + vias to the back B.Cu pour
    b.track("GND", [(SPINE_X[0], SPINE_Y), (SPINE_X[1], SPINE_Y)], SPINE_W)
    for x, y in SPINE_VIAS:
        b.via("GND", x, y, d=1.0, drill=0.5)
    # bus corridor: J3 pins -> risers -> corridor -> vias to B.Cu at the back (router finishes to J2)
    for net, pin, cy, rx, vx, w in CORRIDOR:
        px, py = b.pad_xy("J3", pin)
        b.track(net, [(px, py), (rx, py), (rx, cy), (vx, cy)], w)
        b.via(net, vx, cy, d=0.8 if w > 0.3 else 0.6, drill=0.4 if w > 0.3 else 0.3)
    kx, ky = b.pad_xy("D4", "1")                                                    # D4 cathode -> J3 pin 1
    px, py = b.pad_xy("J3", "1")
    b.track("+12V_BUS", [(kx, ky), (kx, py), (px, py)], 0.6)
    # +12V fences: locked +12V copper inside the bands and the strip. The pour merges with them; for the
    # autorouter they are obstacles, so no signal track can cut the 12 V current path.
    for y, w, x0 in ((1.6, 2.1, 11.5), (3.9, 2.0, 10.5), (H - 1.6, 2.1, 11.5), (H - 3.9, 2.0, 12.6)):   # rev D: outside the PH pin rows
        b.track("+12V", [(x0, y), (86.0, y)], w)
    b.track("+12V", [(87.8, BAND_IN - 0.6), (87.8, H - BAND_IN + 0.6)], 0.8)
    ax, ay = b.pad_xy("D2", "2")
    b.track("+12V", [(ax, ay), (87.8, ay)], 1.0)
    # 12 V input: J1.1 -> F1.1 (wide), F1 out sits in the strip pour
    b.track("+12V_IN", [b.pad_xy("J1", "1"), b.pad_xy("F1", "1")], 3.0)
    # D4 anode up into the top band
    ax, ay = b.pad_xy("D4", "2")
    b.track("+12V", [(ax, ay), (ax, BAND_IN - 0.6)], 1.2)
    # GND pads of the bulk parts -> B.Cu
    for ref in ("C1", "C9", "C11", "C10"):
        gnd_vias(ref, "2")
    gnd_vias("D1", "2")
    for ref in ("C2", "C3"):
        gnd_vias(ref, "2")
    # J1 GND: solid to both pours (10 A)
    for p in fps["J1"].Pads():
        p.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)

    # ---- pours
    F, B = pcbnew.F_Cu, pcbnew.B_Cu
    sx0, sx1 = STRIP_X
    b.zone("+12V", F, [(0.3, 0.3), (sx1, 0.3), (sx1, H - 0.3), (0.3, H - 0.3), (0.3, H - BAND_IN),
                       (sx0, H - BAND_IN), (sx0, BAND_IN), (0.3, BAND_IN)], priority=2, thermal=True)
    b.zone("+12V_IN", F, [(95.9, 31.7), (99.6, 31.7), (99.6, 26.8), (W - 0.3, 26.8), (W - 0.3, 32.4),
                          (100.4, 32.4), (100.4, 34.3), (95.9, 34.3)], priority=3, thermal=False)
    b.zone("GND", F, b.full_rect(), priority=0)
    b.zone("GND", B, b.full_rect(), priority=0)
    b.save_and_dsn()
    dsn_keepouts(b.dsn)


def drop_router_out_tracks(board):
    """The channel columns are complete (locked); drop any extra loop the router adds on an OUTn net."""
    extra = [t for t in board.GetTracks() if not t.IsLocked() and L.short(t.GetNetname()).startswith("OUT")]
    for t in extra:
        board.Remove(t)
    if extra:
        print("removed router tracks on OUT nets:", len(extra))


def finish():
    F = pcbnew.F_SilkS
    silk = [("AQUALIGHT DRIVER  rev D  -  12 V, 4 x RGBW", W / 2, 22.0, 1.0, pcbnew.B_SilkS),
            ("JLCJLCJLCJLC", W / 2, 24.5, 0.8, pcbnew.B_SilkS),
            ("COMPONENT SIDE DOWN: THIS SIDE ON THE THERMAL PAD", W / 2, 27.0, 0.8, pcbnew.B_SilkS),
            ("AQUALIGHT DRIVER rev D", 50.0, SPINE_Y, 0.9, F),
            ("< FRONT", 22.0, SPINE_Y, 0.8, F), ("BACK >", 100.0, 1.4, 0.8, F),
            ("BUS IN", 101.0, 6.8, 0.8, F), ("+12V", 106.2, J1_XY[1], 0.8, F), ("GND", 106.2, J1_XY[1] + 6.0, 0.8, F)]
    for k in range(4):
        cx = pin_x(k, 2)
        silk += [(f"STRIP {'ABCD'[k]}  RIGHT", cx, 1.4, 0.8, pcbnew.B_SilkS), (f"STRIP {'ABCD'[k]}  LEFT", cx, H - 1.4, 0.8, pcbnew.B_SilkS)]
        for i, ch in enumerate("+RGBW"):
            silk += [(ch, ph_x(k, i), 8.45, 0.8, F), (ch, ph_x(k, i), H - 8.45, 0.8, F)]
    L.finish(b, b.ses, silk, extra=drop_router_out_tracks)
    L.drc(b)


if __name__ == "__main__":
    if "--finish-only" not in sys.argv:
        build()
        if "--no-route" in sys.argv:
            raise SystemExit
        b.autoroute(passes=200)
    finish()
    if "--fab" in sys.argv:
        L.fab(b)
