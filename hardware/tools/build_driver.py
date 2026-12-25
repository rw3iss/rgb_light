"""
Driver module PCB rev E (128.4 x 46 mm, 2 layers, flat): placement, power copper, hand-routed channel
columns, autoroute the logic, finish, DRC, fab outputs.

Run with KiCad's Python:  /usr/bin/python3 build_driver.py [--no-route] [--fab]

Mounting: component side DOWN under the hood's LED plate (back of the PCB on a thermal pad).
x = 0 is the FRONT short edge (hood y = 12), x = W the BACK short edge.
y = 0 edge = RIGHT hood half (J8..J11), y = H edge = LEFT hood half (J4..J7), seen from the front of the tank.
Rev E: the 8 PH sockets sit on the strip lane centers (x = 9.4, 45.9, 82.5, 119.0); notch at the front center for the
front edge-bolt standoff; cable notch at the back center (J2 opens into it, 12 V + bus go up through the plate there).

Power layout
- F.Cu: +12V band along each long edge (feeds every pin 1), joined by a +12V crossing at x = 63-66.
  12 V in: J1 (left, beside the back notch) -> F1 -> left band. Center: GND pour, MOSFETs, logic.
- B.Cu: one channel column per OUTn from the right socket pin to the left one. Groups B, C: straight columns
  (rev D pattern). Group A: legs to columns behind J3. Group D: columns in front of the back notch, legs above /
  below the socket pins (no crossings). The MOSFET drain drops onto its column with vias. GND pour elsewhere.
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center, place_pad

W, H = 128.4, 46.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.6, 0.25, 0.8, 0.4), ("HighCurrent", 0.8, 0.2, 1.0, 0.5)]
PATTERNS = [("HighCurrent", p) for p in ("+12V", "+12V_IN", "GND", "*OUT*")] + \
           [("Power", p) for p in ("+3V3", "+12V_BUS", "*+12V_LOGIC")]
RAILS = {"GND", "+3V3", "+12V", "+12V_IN", "+12V_BUS"}

b = L.Board("aqualight-driver", "driver", W, H, CLASSES, PATTERNS, RAILS)

PITCH = 3.5                   # column pitch (groups B, C)
GP = 36.5                     # strip group pitch = strip lane pitch
GC = [9.4, 45.9, 82.5, 119.0]  # socket centers (pin 3) = strip lane centers - 12 (hood y 21.4 / 57.9 / 94.5 / 131.0)
BAND_IN = 8.6                 # +12V bands: y < BAND_IN and y > H - BAND_IN
XING = 76.0                   # +12V crossing between the bands: 2 mm B.Cu track at x = 76 (lanes pass over it on F.Cu)
Q_DRAIN_Y = 12.5              # MOSFET drain pad row (groups B, C)
HOLES = {"H1": (27.65, 3.0), "H2": (27.65, H - 3.0), "H3": (100.75, 3.0), "H4": (100.75, H - 3.0)}   # rev E: symmetric in the hood
FN_C, FN_R = (-1.84, 23.0), 7.1                  # front notch (circle) around the front center standoff
BN = (104.5, 13.5, 32.5)                         # back cable notch: x from, y range (open to the back edge)
J2_PIN_X = 95.0               # J2 pin row: opening flush with the notch front (x = 104.5)
J3_PIN_X = 15.8               # J3 pin row: opening at x = 6.3 (behind the front notch)
J1_P1, J1_P2 = (112.6, 35.0), (106.6, 35.0)      # 12 V in: +12V_IN, GND (wires go straight into the back notch)
DW = 0.6                      # group A / D leg + column width


def pin_x(k, i):
    """x of column position i (0 = +12V, 1..4 = R G B W) of strip group k (3.5 mm pitch, centered on the socket)."""
    return GC[k] + PITCH * (i - 2)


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


# Autorouter-only keepouts (written into the DSN, not the board): keep signal tracks out of the +12V bands and the
# crossing on F.Cu (they would cut the strip current path) and out of the F.Cu GND channel from J1.
ROUTE_KEEPOUTS = [("F.Cu", (0.3, 0.3, 116.5, BAND_IN - 0.6)), ("F.Cu", (0.3, H - BAND_IN + 0.6, 116.5, H - 0.3)),
                  ("F.Cu", (91.0, 33.4, 104.4, 36.4)), ("F.Cu", (104.4, 33.0, 116.5, H - 0.3))] + \
                 [(l, r) for l in ("F.Cu", "B.Cu") for r in ((BN[0] - 0.45, BN[1] - 0.45, W, BN[2] + 0.45), (0, 15.6, 5.75, 30.4))]


def dsn_keepouts(path):
    txt = open(path).read()
    ko = ""
    for layer, (x0, y0, x1, y1) in ROUTE_KEEPOUTS:
        pts = [(x0, y0), (x1, y0), (x1, y1), (x0, y1), (x0, y0)]
        ko += f'    (keepout "" (polygon {layer} 0 ' + " ".join(
            f"{(L.OX + x) * 1000:.0f} {-(L.OY + y) * 1000:.0f}" for x, y in pts) + "))\n"
    i = txt.index("    (plane ")
    open(path, "w").write(txt[:i] + ko + txt[i:])


def mir(pts):
    return [(x, H - y) for x, y in pts]


# ---- channel geometry: B.Cu path (right pin -> left pin), drain via spots, MOSFET drain pad (x, y, rot), source via
A_LEV = [12.2, 10.8, 9.4, 8.0]                   # group A legs (R, G, B, W), right side; left = H - y
A_COL = [20.5, 24.0, 27.5, 31.0]                 # group A columns behind J3
A_QY = 19.6                                      # group A drain pad row
A_RY, A_LANE = 14.2, [9.4, 10.2, 11.0, 11.8]     # group A gate R row; PWM0-3 lanes above it
A_TURN = [39.6, 38.8, 38.0, 37.2]                # PWM0-3 turn north between groups A and B
HOP_B = 20.6                                     # group B: B.Cu hop vias just below the gate resistors
D_COL = {"W": 96.7, "B": 98.9, "R": 101.1, "G": 103.3}   # group D columns in front of the back notch
D_LEV = {"R": 7.75, "G": 8.7, "B": 6.7, "W": 5.8}         # group D right levels (left = H - y)
D_UP = {"B": (113.5, 4.7), "W": (112.5, 3.7)}             # B, W pass above (edge side of) the socket pins
D_Q = {"W": 93.5, "B": 97.6, "R": 102.2, "G": 106.5}      # group D MOSFETs (rot 90, drain row y = 9.9)
D_QY = 9.9
D_VIA = {"W": (96.7, 8.0), "B": (98.9, 7.6), "R": (101.1, 8.4), "G": (103.3, 9.4)}
D_DRAIN = {"W": [(93.5, D_QY), (94.6, 8.0), (96.7, 8.0)], "B": [(97.6, D_QY), (97.6, 8.6), (98.9, 7.6)],
           "R": [(102.2, D_QY), (102.2, 8.6), (101.1, 8.4)], "G": [(106.5, D_QY), (104.2, 9.4), (103.3, 9.4)]}


def chan(n):
    """dict: path (B.Cu pts), w, vias, drop (F.Cu pts), q (x, y, rot), src (F pts to the source via or None), rg, rp."""
    k, c = divmod(n, 4)
    px = ph_x(k, c + 1)
    if k == 0:                                   # rot 270: drain pad down, gate / source up; gate R above the MOSFET
        y, x = A_LEV[c], A_COL[c]
        right = [(px, PH_EDGE), (px, y), (x, y)]
        return dict(path=right + mir(right)[::-1], w=0.8, vias=[(x, A_QY + 1.7), (x, A_QY + 2.6)],
                    drop=[(x, A_QY), (x, A_QY + 2.6)], q=(x, A_QY, 270), src=None, rg=None, rp=None)
    if k in (1, 2):
        x = col_x(n)
        right = [(px, PH_EDGE), (px, 7.6), (x, 9.6)]
        return dict(path=right + mir(right)[::-1], w=1.0, vias=[(x, 10.0), (x, 10.9)], drop=[(x, 10.0), (x, Q_DRAIN_Y)],
                    q=(x, Q_DRAIN_Y, 90), src=(x + 1.75, 15.9), rg=(x - 0.95, 17.6), rp=(x + 0.95, 18.4))
    ch = "RGBW"[c]
    x, y = D_COL[ch], D_LEV[ch]
    right = [(px, PH_EDGE)]
    if ch in D_UP:
        tx, ty = D_UP[ch]
        right += [(px, ty), (tx, ty), (tx, y)]
    else:
        right += [(px, y)]
    right += [(x, y)]
    qx = D_Q[ch]
    return dict(path=right + mir(right)[::-1], w=DW, vias=[D_VIA[ch]], drop=D_DRAIN[ch], q=(qx, D_QY, 90),
                src=(95.25, 13.0) if ch == "W" else None,
                rg=(66.8 + 2.2 * c, 15.2), rp=(66.8 + 2.2 * c, 18.6))   # gate R (rot 270) + pull-down east of U1


def pwm_fanout_west(ch):
    """Hand-route PCA9685 LED0-7 (west pins) -> gate R pad 1 (locked).
    Group B (PWM4-7): lane at the pin y, via down in the finger left of the column, B.Cu up to HOP_B, F.Cu to the R.
    Group A (PWM0-3): lane at the pin y, north between A and B, west above the gate R row (A_LANE), down into the R.
    Returns [(net, pts, layer)]."""
    segs = []
    for n in range(8):
        net = f"PWM{n}"
        px, py = [L.xy(p.GetPosition()) for p in b.fps["U1"].Pads() if L.short(p.GetNetname()) == net][0]
        gx, gy = b.pad_xy(f"R{10 + 2 * n}", "1")
        if n >= 4:
            xt = col_x(n) - 1.75
            segs += [(net, [(px, py), (xt, py)], pcbnew.F_Cu), (net, [(xt, py), (xt, HOP_B)], pcbnew.B_Cu),
                     (net, [(xt, HOP_B), (gx, HOP_B - 0.8), (gx, gy)], pcbnew.F_Cu)]
        else:
            xn, ln = A_TURN[n], A_LANE[n]
            segs += [(net, [(px, py), (xn, py), (xn, ln), (gx, ln), (gx, gy)], pcbnew.F_Cu)]
    return segs


def pwm_fanout_east(ch):
    """Hand-route PCA9685 LED8-15 (east pins) -> gate R pad 1 (locked).
    Group C (PWM8-11): lane at the pin y, via down in the finger right of the column, B.Cu up to HOP_B, F.Cu to the R.
    Group D (PWM12-15): via next to the pin, B.Cu north and east (nested, no crossings) to a via above the gate R
    (rot 270, pad 1 up), F.Cu down into it."""
    segs = []
    for n in range(8, 12):
        net = f"PWM{n}"
        px, py = [L.xy(p.GetPosition()) for p in b.fps["U1"].Pads() if L.short(p.GetNetname()) == net][0]
        gx, gy = b.pad_xy(f"R{10 + 2 * n}", "1")
        xt = col_x(n) + 1.75
        segs += [(net, [(px, py), (xt, py)], pcbnew.F_Cu), (net, [(xt, py), (xt, HOP_B)], pcbnew.B_Cu),
                 (net, [(xt, HOP_B), (gx, HOP_B), (gx, gy)], pcbnew.F_Cu)]
    route = {15: (63.1, None, 10.6), 14: (64.0, None, 11.3), 13: (63.1, 64.8, 12.0), 12: (64.0, 65.4, 12.7)}
    for n, (vx, jx, lev) in route.items():
        net = f"PWM{n}"
        px, py = [L.xy(p.GetPosition()) for p in b.fps["U1"].Pads() if L.short(p.GetNetname()) == net][0]
        gx, gy = b.pad_xy(f"R{10 + 2 * n}", "1")
        vy = py - 0.5 if n == 14 else py                 # PWM14 via 0.5 mm up: clear of the PWM13 jog under it
        bpts = [(vx, vy)] + ([(jx, py), (jx, lev)] if jx else [(vx, lev)]) + [(gx, lev)]
        fpts = [(px, py), (vx, py)] + ([(vx, vy)] if vy != py else [])
        segs += [(net, fpts, pcbnew.F_Cu), (net, bpts, pcbnew.B_Cu), (net, [(gx, lev), (gx, gy)], pcbnew.F_Cu)]
    return segs


def rect_of(pts, m):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs) - m, min(ys) - m, max(xs) + m, max(ys) + m)


def outline():
    """Rounded rectangle with the front standoff notch (arc) and the back cable notch."""
    board = b.board
    r = 2.0

    def seg(p, q):
        s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(P(*p)); s.SetEnd(P(*q)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(L.mm(0.1)); board.Add(s)

    def arc(p, m, q):
        s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_ARC)
        s.SetArcGeometry(P(*p), P(*m), P(*q)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(L.mm(0.1)); board.Add(s)
    c45 = r * (1 - 0.7071)
    fy = (FN_R ** 2 - FN_C[0] ** 2) ** 0.5                                  # front notch meets x = 0 at y = 23 +- fy
    nx, ny0, ny1 = BN
    rr = 0.5
    seg((r, 0), (W - r, 0)); arc((W - r, 0), (W - c45, c45), (W, r))
    seg((W, r), (W, ny0)); seg((W, ny0), (nx + rr, ny0))
    arc((nx + rr, ny0), (nx + rr * (1 - 0.7071), ny0 + rr * (1 - 0.7071)), (nx, ny0 + rr))
    seg((nx, ny0 + rr), (nx, ny1 - rr))
    arc((nx, ny1 - rr), (nx + rr * (1 - 0.7071), ny1 - rr * (1 - 0.7071)), (nx + rr, ny1))
    seg((nx + rr, ny1), (W, ny1)); seg((W, ny1), (W, H - r)); arc((W, H - r), (W - c45, H - c45), (W - r, H))
    seg((W - r, H), (r, H)); arc((r, H), (c45, H - c45), (0, H - r))
    seg((0, H - r), (0, FN_C[1] + fy)); arc((0, FN_C[1] + fy), (FN_C[0] + FN_R, FN_C[1]), (0, FN_C[1] - fy))
    seg((0, FN_C[1] - fy), (0, r)); arc((0, r), (c45, c45), (r, 0))


def build():
    board = b.new_board()
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0):
        place_center(fps[ref], x, y, rot)
        placed.add(ref)

    # ---- edges: PH sockets on the strip lanes, bus connectors, 12 V input
    for k in range(4):
        place_pad(fps[f"J{8 + k}"], "1", ph_x(k, 4), PH_EDGE, 180)          # right edge: turned 180 deg, pin 1 = W
        place_pad(fps[f"J{4 + k}"], "1", ph_x(k, 0), H - PH_EDGE, 0)        # left edge: pin 1 = +12V
        placed |= {f"J{8 + k}", f"J{4 + k}"}
    place_pad(fps["J2"], "6", J2_PIN_X, 16.75, 90)       # opening -> back notch, pin 1 at y = 29.25
    place_pad(fps["J3"], "1", J3_PIN_X, 16.75, 270)      # opening -> front edge, pin 1 at y = 16.75
    for rot in (0, 90, 180, 270):                        # J1: pin 2 (GND) 6 mm toward the front of pin 1
        place_pad(fps["J1"], "1", *J1_P1, rot)
        if abs(b.pad_xy("J1", "2")[0] - J1_P2[0]) < 0.05 and abs(b.pad_xy("J1", "2")[1] - J1_P2[1]) < 0.05:
            break
    placed |= {"J1", "J2", "J3"}
    for ref, (x, y) in HOLES.items():
        fix(ref, x, y)

    # ---- 12 V: fuse above J1 (pad 1 = +12V_IN toward J1 pin 1), TVS in the right band, bulk caps in the B-C gaps
    for rot in (0, 180):
        fix("F1", 108.6, 39.0, rot)
        if b.pad_xy("F1", "1")[0] > b.pad_xy("F1", "2")[0]:
            break
    fix("D1", 93.2, 3.0, 0)
    fix("C1", 59.0, 5.35, 270); fix("C9", 70.0, 5.35, 270)
    fix("C10", 59.0, H - 5.35, 90); fix("C11", 70.0, H - 5.35, 90)
    fix("C2", 18.5, 4.0, 270); fix("C3", 18.5, H - 4.0, 90)
    fix("D4", 10.0, 10.9, 0)                             # bus diode: cathode toward J3 pin 1, anode up into the band

    # ---- MOSFETs on their columns, gate R + pull-down
    ch = [chan(n) for n in range(16)]
    for n, c in enumerate(ch):
        qx, qy, qr = c["q"]
        place_pad(fps[f"Q{n + 1}"], "3", qx, qy, qr)
        if n < 4:                                        # group A: gate R above the gate pad, pull-down beside it
            gx = b.pad_xy(f"Q{n + 1}", "1")[0]
            sg = 1 if gx > qx else -1
            c["rg"], c["rp"], c["src"] = (gx, A_RY), (qx + sg * 2.7, A_RY + 0.4), (qx - sg * 1.75, A_QY)
            place_center(fps[f"R{10 + 2 * n}"], *c["rg"], 270)
            place_center(fps[f"R{11 + 2 * n}"], *c["rp"], 90)
        else:
            place_center(fps[f"R{10 + 2 * n}"], *c["rg"], 270 if n >= 12 else 90)
            place_center(fps[f"R{11 + 2 * n}"], *c["rp"], 90)
        placed |= {f"Q{n + 1}", f"R{10 + 2 * n}", f"R{11 + 2 * n}"}
    # logic
    fix("U1", 58.9, 24.0, 0)
    fix("U3", 57.4, 13.8, 90)
    fix("U2", 69.5, 32.0, 0)
    for rot in (0, 180):
        fix("D2", 69.5, 23.5, rot)
        if b.pad_xy("D2", "2")[0] > b.pad_xy("D2", "1")[0]:
            break                                        # anode (pad 2) toward the +12V crossing
    fix("TP1", 35.0, 3.5)
    fix("TP3", 36.0, 29.0); fix("TP4", 36.0, 31.5); fix("TP5", 36.0, 34.0)
    fix("TP2", 59.0, 32.0)

    keep = [(0, 15.0, 6.4, 31.0), (BN[0] - 0.5, BN[1] - 0.5, W, BN[2] + 0.5),      # notches
            (0, 0, W, BAND_IN + 0.1), (0, H - BAND_IN - 0.1, W, H),                  # bands
            (90.5, 33.3, W, H)]                                                       # GND channel, J1 / F1
    ax, ay = b.pad_xy("D2", "2")
    keep += [(ax - 1.0, ay - 1.2, XING + 1.0, ay + 1.2)]                             # D2 anode track to the crossing
    fan = pwm_fanout_west(ch) + pwm_fanout_east(ch)
    keep += [rect_of(pts, 0.5) for net, pts, layer in fan]
    for c in ch:
        keep += [rect_of(c["drop"] + c["vias"], 0.7)]
        if c["src"]:
            keep += [rect_of([c["src"]], 0.7)]
    b.place_small(placed, keep, hints={"C7": ("U1", "28"), "C8": ("U3", "8"), "C6": ("U1", "28"),
                                       "C4": ("U2", "3"), "C5": ("U2", "2")},
                  first=("C4", "C5", "C7", "C6", "C8"), gap=0.25)
    outline()

    # ---- hand-routed channel copper (locked)
    for n, c in enumerate(ch):
        net = f"OUT{n}"
        b.track(net, c["path"], c["w"], layer=pcbnew.B_Cu)
        for vx, vy in c["vias"]:
            b.via(net, vx, vy, d=0.8, drill=0.4)
        b.track(net, c["drop"], 0.6 if n >= 12 else 0.8)
        if c["src"]:
            sx, sy = b.pad_xy(f"Q{n + 1}", "2")
            b.track("GND", [(sx, sy), c["src"]], 0.6)
            b.via("GND", *c["src"], d=0.8, drill=0.4)
    for net, pts, layer in fan:
        b.track(net, pts, 0.25, layer=layer)
        if layer == pcbnew.B_Cu:
            for vx, vy in (pts[0], pts[-1]):
                b.via(net, vx, vy, d=0.6, drill=0.3)
    # D4 anode up into the right band, D2 anode to the crossing
    ax, ay = b.pad_xy("D4", "2")
    b.track("+12V", [(ax, ay), (ax, BAND_IN - 0.6)], 1.2)
    ax, ay = b.pad_xy("D2", "2")
    b.track("+12V", [(ax, ay), (XING, ay)], 1.0)
    b.via("+12V", XING, ay, d=1.0, drill=0.5)
    # 12 V input: J1.1 -> F1.1 (wide); F1.2 sits in the left band
    b.track("+12V_IN", [b.pad_xy("J1", "1"), (J1_P1[0], 37.0), b.pad_xy("F1", "1")], 2.0)
    # J1 GND: F.Cu channel to the center pour, vias down to the B.Cu pour
    gx, gy = b.pad_xy("J1", "2")
    b.track("GND", [(gx, gy), (91.5, gy)], 2.0)
    for vx in (91.5, 92.6, 93.7):
        for vy in (gy - 0.55, gy + 0.55):
            b.via("GND", vx, vy, d=0.8, drill=0.4)
    # GND pads of the bulk parts -> B.Cu
    for ref in ("C1", "C9", "C11", "C10", "C2", "C3"):
        gnd_vias(ref, "2")
    dx, dy = b.pad_xy("D1", "2")
    b.track("GND", [(dx, dy), (97.1, dy)], 0.8)
    b.via("GND", 97.1, dy, d=0.8, drill=0.4)
    # +12V fences: locked copper along both edges (outside the M3 holes) + the crossing, with a stub to every +12V
    # pad. The pours merge with them; for the autorouter they make +12V complete (no router tracks on +12V).
    fy = 0.75
    for yf, sgn in ((fy, 1), (H - fy, -1)):
        b.track("+12V", [(1.5, yf), (115.6, yf)], 0.6)
        pads = [(ph_x(k, 0), PH_EDGE if sgn > 0 else H - PH_EDGE) for k in range(4)]
        refs = ("C1", "C9", "C2", "D1", "TP1") if sgn > 0 else ("C10", "C11", "C3", "F1")
        for ref in refs:
            for p in fps[ref].Pads():
                if L.short(p.GetNetname()) == "+12V":
                    pads.append(L.xy(p.GetPosition()))
        for px, py in pads:
            b.track("+12V", [(px, yf), (px, py)], 0.6)
    b.track("+12V", [(XING, 2.0), (XING, H - 2.0)], 2.0, layer=pcbnew.B_Cu)     # crossing on B.Cu
    for vy in (2.0, 3.5, 5.0, H - 2.0, H - 3.5, H - 5.0):
        b.via("+12V", XING, vy, d=1.0, drill=0.5)
    for p in fps["J1"].Pads():
        p.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)

    # ---- pours
    F, B = pcbnew.F_Cu, pcbnew.B_Cu
    b.zone("+12V", F, [(0.3, 0.3), (116.3, 0.3), (116.3, BAND_IN), (0.3, BAND_IN)], name="+12V_right", priority=2)
    b.zone("+12V", F, [(0.3, H - BAND_IN), (116.3, H - BAND_IN), (116.3, H - 0.3), (0.3, H - 0.3)], name="+12V_left", priority=2)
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
    silk = [("AQUALIGHT DRIVER  rev E  -  12 V, 4 x RGBW", 64.0, 20.0, 1.0, pcbnew.B_SilkS),
            ("JLCJLCJLCJLC", 64.0, 22.5, 0.8, pcbnew.B_SilkS),
            ("COMPONENT SIDE DOWN: THIS SIDE ON THE THERMAL PAD", 64.0, 25.0, 0.8, pcbnew.B_SilkS),
            ("< FRONT", 46.0, 33.0, 0.8, F), ("BACK >", 84.0, 33.0, 0.8, F),
            ("BUS IN", 99.0, 31.4, 0.8, F), ("+12V IN", J1_P1[0], 32.2 + 0.0, 0.7, F), ("GND", J1_P2[0], 32.2, 0.7, F)]
    for k in range(4):
        cx = pin_x(k, 2)
        silk += [(f"STRIP {'ABCD'[k]}  RIGHT", cx, 1.4, 0.8, pcbnew.B_SilkS), (f"STRIP {'ABCD'[k]}  LEFT", cx, H - 1.4, 0.8, pcbnew.B_SilkS)]
        for i, chn in enumerate("+RGBW"):
            silk += [(chn, ph_x(k, i), 8.45, 0.8, F), (chn, ph_x(k, i), H - 8.45, 0.8, F)]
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
