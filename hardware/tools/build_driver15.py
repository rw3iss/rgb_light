"""
Driver module PCB rev F (15 V input, firmware-set strip voltage): same 128.4 x 46 mm outline, notches, M3 holes,
PH strip sockets, J1 / J2 / J3 and 16 channel columns as rev E (build_driver.py, kept as the 12 V design).

Run with KiCad's Python:  /usr/bin/python3 build_driver15.py [--no-route] [--finish-only] [--fab]

Coordinates as rev E: x = 0 is the FRONT short edge, y = 0 edge = RIGHT hood half (J8..J11), y = H = LEFT half (J4..J7).

Power layout (rev F)
- J1 (+VIN_IN, 9-20 V) -> F1 -> +VIN_F (TVS D1, LDO U2, bus diode D4) -> RS1 (5 mOhm, INA_IN) -> +VIN.
  +VIN_F runs west under D1 / F1 (F.Cu) and up the slot between L1 and J2 to RS1 (vertical).
- +VIN: F.Cu corridor y 22.75-25 from RS1 west to the input capacitors west of U4 (TPS55289, B.Cu GND under it).
- U4 (rot 270): VIN / PGND / VOUT leave the west end, SW1 / SW2 the east end to L1 (over the group C columns).
  West of U4: input caps (VIN pad north, GND south), GND spine, output caps (GND north, VREG south).
- VREG -> RS2 (5 mOhm, vertical, ISP / ISN + INA_OUT Kelvin through net ties) -> +VLED left band; the B.Cu crossing
  at x = 60.6 joins the two +VLED edge bands.
- PWM8-11 (U1 east pins, group C gates) go: via at the pin, B.Cu east and north, F.Cu lanes y 20.3-22.4 to the gates.
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center, place_pad

W, H = 128.4, 46.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.6, 0.25, 0.8, 0.4), ("HighCurrent", 0.8, 0.2, 1.0, 0.5)]
PATTERNS = [("HighCurrent", p) for p in ("+VLED", "+VIN", "+VIN_F", "+VIN_IN", "VREG", "SW1", "SW2", "GND", "*OUT*")] + \
           [("Power", p) for p in ("+3V3", "+12V_BUS")]
RAILS = {"GND", "+3V3", "+VLED", "+VIN", "+VIN_F", "+VIN_IN", "+12V_BUS", "VREG", "SW1", "SW2"}

b = L.Board("aqualight-driver15", "driver15", W, H, CLASSES, PATTERNS, RAILS)

PITCH = 3.5
GC = [9.4, 45.9, 82.5, 119.0]
BAND_IN = 8.6
XING = 60.6                   # +VLED crossing between the bands (B.Cu, under U1)
XW = 1.6
Q_DRAIN_Y = 12.5
HOLES = {"H1": (27.65, 3.0), "H2": (27.65, H - 3.0), "H3": (100.75, 3.0), "H4": (100.75, H - 3.0)}
FN_C, FN_R = (-1.84, 23.0), 7.1
BN = (104.5, 13.5, 32.5)
J2_PIN_X = 95.0
J3_PIN_X = 15.8
J1_P1, J1_P2 = (112.6, 35.0), (106.6, 35.0)
DW = 0.6

# regulator block
U4_XY = (74.4, 31.1)          # TPS55289, rot 270: SW end east, VIN / PGND / VOUT west
L1_XY = (82.7, 31.1)          # inductor, rot 270: pad 1 (SW1) north
RS1_XY = (90.08, 28.9)        # input shunt, vertical in the slot between L1 and J2: +VIN pad north, +VIN_F south
RS2_XY = (69.45, 38.3)         # output shunt, vertical: VREG pad north, +VLED pad south (in the band)
CORR = (22.75, 24.95)         # +VIN corridor y range
LANE = {8: 20.3, 9: 21.0, 10: 21.7, 11: 22.4}     # PWM8-11 F.Cu lanes
V_X = {11: 66.2, 10: 66.9, 9: 67.6, 8: 68.3}       # PWM8-11 B.Cu verticals
VIA_X = {11: 63.1, 10: 64.0, 9: 63.1, 8: 64.0}     # PWM8-11 vias next to the U1 pins


def pin_x(k, i):
    return GC[k] + PITCH * (i - 2)


def col_x(n):
    k, c = divmod(n, 4)
    return pin_x(k, c + 1)


PH_P = 2.0
PH_EDGE = 6.3


def ph_x(k, i):
    return pin_x(k, 2) + PH_P * (i - 2)


def vias_at(net, pts, d=0.8, drill=0.4):
    for x, y in pts:
        b.via(net, x, y, d=d, drill=drill)


def gnd_vias(ref, num, n=2, side=None):
    """Vias from an SMD GND pad down to the B.Cu GND pour, one each side of the pad (across its axis).
    side: -1 / +1 keeps only the via on that side (x or y)."""
    fp = b.fps[ref]
    pad = [p for p in fp.Pads() if p.GetNumber() == num][0]
    px, py = L.xy(pad.GetPosition())
    cx, cy = L.xy(fp.GetPosition())
    bb = pad.GetBoundingBox()
    if abs(px - cx) > abs(py - cy):
        off = bb.GetHeight() / 2e6 + 0.85
        spots = [(px, py - off), (px, py + off)]
    else:
        off = bb.GetWidth() / 2e6 + 0.85
        spots = [(px - off, py), (px + off, py)]
    if side is not None:
        spots = [spots[0] if side < 0 else spots[1]]
    spots = [s for s in spots if 0.9 <= s[0] <= W - 0.9 and 0.9 <= s[1] <= H - 0.9]
    for x, y in spots[:n]:
        b.track("GND", [(px, py), (x, y)], 0.8)
        b.via("GND", x, y, d=1.0, drill=0.5)


# regions (x0, y0, x1, y1) of the power copper: autorouter keep-outs on F.Cu
REG_KEEP = [(64.6, CORR[0] - 0.1, 92.1, CORR[1] + 0.1),          # +VIN corridor
            (64.6, 22.6, 72.0, 30.9),                              # input caps + spine
            (63.4, 29.2, 72.1, 36.6),                              # output caps + VREG
            (76.4, 25.0, 88.0, 37.0),                              # SW zones + L1
            (88.0, 25.0, 92.1, 33.0),                              # RS1 slot
            (88.0, 33.0, 107.5, 41.2), (88.0, 41.0, 97.2, 44.7)]   # +VIN_F, D1, U2, D4
ROUTE_KEEPOUTS = [("F.Cu", (0.3, 0.3, 116.5, BAND_IN - 0.6)), ("F.Cu", (0.3, H - BAND_IN + 0.6, 88.0, H - 0.3)),
                  ("F.Cu", (88.0, 44.8, 116.5, H - 0.3)), ("F.Cu", (104.4, 33.0, 116.5, H - 0.3))] + \
                 [("F.Cu", r) for r in REG_KEEP] + \
                 [("B.Cu", (0.0, 0.0, W, 0.4)), ("B.Cu", (0.0, H - 0.4, W, H))] + \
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


A_LEV = [12.2, 10.8, 9.4, 8.0]
A_COL = [20.5, 24.0, 27.5, 31.0]
A_QY = 19.6
A_RY, A_LANE = 14.2, [9.4, 10.2, 11.0, 11.8]
A_TURN = [39.6, 38.8, 38.0, 37.2]
HOP_B = 20.6
D_COL = {"W": 96.7, "B": 98.9, "R": 101.1, "G": 103.3}
D_LEV = {"R": 7.75, "G": 8.7, "B": 6.7, "W": 5.8}
D_UP = {"B": (113.5, 4.7), "W": (112.5, 3.7)}
D_Q = {"W": 93.5, "B": 97.6, "R": 102.2, "G": 106.5}
D_QY = 9.9
D_VIA = {"W": (96.7, 8.0), "B": (98.9, 7.6), "R": (101.1, 8.4), "G": (103.3, 9.4)}
D_DRAIN = {"W": [(93.5, D_QY), (94.6, 8.0), (96.7, 8.0)], "B": [(97.6, D_QY), (97.6, 8.6), (98.9, 7.6)],
           "R": [(102.2, D_QY), (102.2, 8.6), (101.1, 8.4)], "G": [(106.5, D_QY), (104.2, 9.4), (103.3, 9.4)]}


def chan(n):
    k, c = divmod(n, 4)
    px = ph_x(k, c + 1)
    if k == 0:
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
                rg=(66.8 + 2.2 * c, 15.2), rp=(66.8 + 2.2 * c, 18.6))


def u1_pin(net):
    return [L.xy(p.GetPosition()) for p in b.fps["U1"].Pads() if L.short(p.GetNetname()) == net][0]


def pwm_fanout_west(ch):
    """As rev E: PCA9685 LED0-7 (west pins) -> gate R pad 1 (locked)."""
    segs = []
    for n in range(8):
        net = f"PWM{n}"
        px, py = u1_pin(net)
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
    """PWM8-11 (rev F): via next to the pin, B.Cu east to V_X then north to the lane, F.Cu lane east to the gate
    column, up into gate R pad 1. Leaves y > 22.8 free for the regulator. PWM12-15 as rev E."""
    segs = []
    for n in range(8, 12):
        net = f"PWM{n}"
        px, py = u1_pin(net)
        gx, gy = b.pad_xy(f"R{10 + 2 * n}", "1")
        vx, ln = V_X[n], LANE[n]
        segs += [(net, [(px, py), (VIA_X[n], py)], pcbnew.F_Cu),
                 (net, [(VIA_X[n], py), (vx, py), (vx, ln)], pcbnew.B_Cu),
                 (net, [(vx, ln), (gx, ln), (gx, gy)], pcbnew.F_Cu)]
    route = {15: (63.1, None, 10.6), 14: (64.0, None, 11.3), 13: (63.1, 64.8, 12.0), 12: (64.0, 65.4, 12.7)}
    for n, (vx, jx, lev) in route.items():
        net = f"PWM{n}"
        px, py = u1_pin(net)
        gx, gy = b.pad_xy(f"R{10 + 2 * n}", "1")
        vy = py - 0.5 if n == 14 else py
        bpts = [(vx, vy)] + ([(jx, py), (jx, lev)] if jx else [(vx, lev)]) + [(gx, lev)]
        fpts = [(px, py), (vx, py)] + ([(vx, vy)] if vy != py else [])
        segs += [(net, fpts, pcbnew.F_Cu), (net, bpts, pcbnew.B_Cu), (net, [(gx, lev), (gx, gy)], pcbnew.F_Cu)]
    return segs


def rect_of(pts, m):
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    return (min(xs) - m, min(ys) - m, max(xs) + m, max(ys) + m)


def outline():
    board = b.board
    r = 2.0

    def seg(p, q):
        s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(P(*p)); s.SetEnd(P(*q)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(L.mm(0.1)); board.Add(s)

    def arc(p, m, q):
        s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_ARC)
        s.SetArcGeometry(P(*p), P(*m), P(*q)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(L.mm(0.1)); board.Add(s)
    c45 = r * (1 - 0.7071)
    fy = (FN_R ** 2 - FN_C[0] ** 2) ** 0.5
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


def place_regulator(fix):
    """TPS55289 block + input path parts. Returns a dict of pad positions used by the copper."""
    fix("U4", *U4_XY, 270)
    fix("L1", *L1_XY, 270)
    # boot caps right at the SW end (0402, rot 270 = pad 1 north)
    bx = U4_XY[0] + 2.4
    fix("C22", bx, U4_XY[1] - 1.04, 270)          # pad 1 BOOT1 (north, y0 - 1.52), pad 2 SW1
    fix("C23", bx, U4_XY[1] + 1.04, 90)           # pad 1 BOOT2 (south), pad 2 SW2
    fix("C24", 76.6, 35.5, 270)                      # VCC cap (pad 1 north) below the SE corner
    fix("R43", 74.0, 35.6, 270)                      # COMP -> R43 (pad 1 north) -> C25 -> GND
    fix("C26", 75.3, 36.0, 270)                      # COMP -> 100 pF (0402) -> GND
    fix("C25", 74.0, 37.95, 0)                       # in a notch of the +VLED band
    fix("R44", 75.9, 26.7, 270)                      # +VIN (north) -> EN (0402)
    fix("R45", 76.9, 26.7, 90)                       # EN (south) -> GND (0402)
    fix("TP6", 86.0, 23.85)                          # +VIN test point on the corridor
    fix("U5", 34.0, 24.5, 90)                        # INA_IN: B.Cu-free strip between groups A and B
    fix("U6", 38.6, 30.2, 270)                       # INA_OUT between group A and B columns (pin 1 NE)
    fix("C27", 35.0, 19.8, 90)                       # U5 VS cap (pad 1 south)
    fix("C28", 41.1, 29.6, 270)                      # U6 VS cap (pad 1 north)
    fix("R6", 45.6, 29.0, 270)                       # (DNP) SDA pull-up: pad 1 (+3V3) north, taps the INA +3V3
    # west: input caps (rot 270: pad 1 = +VIN north), output caps (rot 90: pad 1 = VREG south)
    for ref, x in (("C13", 66.0), ("C14", 68.45)):
        fix(ref, x, 26.55, 270)
    fix("C16", 70.5, 27.15, 270)                      # 100 nF VIN HF next to the riser
    for ref, x in (("C17", 64.75), ("C18", 67.2), ("C19", 69.65)):
        fix(ref, x, 31.9, 90)
    fix("RS2", *RS2_XY, 270)                         # pad 1 (VREG) north
    fix("RS1", *RS1_XY, 90)                          # pad 1 (+VIN_F) south, pad 2 (+VIN) north
    fix("R42", 72.15, 26.6, 90)                      # pad 1 (REG_FSW) south, pad 2 GND north
    # input side parts
    fix("D1", 100.8, 36.4, 0)                        # pad 1 (+VIN_F) west, pad 2 GND east
    fix("U2", 91.5, 36.7, 0)
    fix("C4", 95.6, 36.7, 90)
    fix("D4", 92.6, 42.6, 180)                       # anode (+VIN_F) east? checked below
    if b.pad_xy("D4", "2")[0] < b.pad_xy("D4", "1")[0]:
        fix("D4", 92.6, 42.6, 0)


FINE = """(rule "fine_pitch_ics"
  (condition "A.Type == 'Pad' && (A.memberOfFootprint('U4') || A.memberOfFootprint('U5') || A.memberOfFootprint('U6'))")
  (constraint clearance (min 0.14mm)))
(rule "neckdown_fine"
  (condition "A.Type == 'Track'")
  (constraint track_width (min 0.12mm)))
"""


def build():
    board = b.new_board()
    with open(b.pcb.replace(".kicad_pcb", ".kicad_dru"), "a") as f:
        f.write(FINE)
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0):
        place_center(fps[ref], x, y, rot)
        placed.add(ref)

    for k in range(4):
        place_pad(fps[f"J{8 + k}"], "1", ph_x(k, 4), PH_EDGE, 180)
        place_pad(fps[f"J{4 + k}"], "1", ph_x(k, 0), H - PH_EDGE, 0)
        placed |= {f"J{8 + k}", f"J{4 + k}"}
    place_pad(fps["J2"], "6", J2_PIN_X, 16.75, 90)
    place_pad(fps["J3"], "1", J3_PIN_X, 16.75, 270)
    for rot in (0, 90, 180, 270):
        place_pad(fps["J1"], "1", *J1_P1, rot)
        if abs(b.pad_xy("J1", "2")[0] - J1_P2[0]) < 0.05 and abs(b.pad_xy("J1", "2")[1] - J1_P2[1]) < 0.05:
            break
    placed |= {"J1", "J2", "J3"}
    for ref, (x, y) in HOLES.items():
        fix(ref, x, y)

    for rot in (0, 180):                              # F1 pad 1 (+VIN_IN) toward J1 pin 1
        fix("F1", 108.6, 39.0, rot)
        if b.pad_xy("F1", "1")[0] > b.pad_xy("F1", "2")[0]:
            break
    fix("C1", 56.2, 5.35, 270); fix("C9", 70.0, 5.35, 270)
    fix("C10", 56.2, H - 5.35, 90); fix("C11", 63.8, H - 5.35, 90)
    fix("C2", 18.5, 4.0, 270); fix("C3", 18.5, H - 4.0, 90)

    ch = [chan(n) for n in range(16)]
    for n, c in enumerate(ch):
        qx, qy, qr = c["q"]
        place_pad(fps[f"Q{n + 1}"], "3", qx, qy, qr)
        if n < 4:
            gx = b.pad_xy(f"Q{n + 1}", "1")[0]
            sg = 1 if gx > qx else -1
            c["rg"], c["rp"], c["src"] = (gx, A_RY), (qx + sg * 2.7, A_RY + 0.4), (qx - sg * 1.75, A_QY)
            place_center(fps[f"R{10 + 2 * n}"], *c["rg"], 270)
            place_center(fps[f"R{11 + 2 * n}"], *c["rp"], 90)
        else:
            place_center(fps[f"R{10 + 2 * n}"], *c["rg"], 270 if n >= 12 else 90)
            place_center(fps[f"R{11 + 2 * n}"], *c["rp"], 90)
        placed |= {f"Q{n + 1}", f"R{10 + 2 * n}", f"R{11 + 2 * n}"}
    fix("U1", 58.9, 24.0, 0)
    fix("U3", 57.4, 13.8, 90)
    fix("TP1", 35.0, 3.5)
    fix("TP3", 30.5, 29.0); fix("TP4", 30.5, 31.5); fix("TP5", 30.5, 34.0)
    place_regulator(fix)

    keep = [(0, 15.0, 6.4, 31.0), (BN[0] - 0.5, BN[1] - 0.5, W, BN[2] + 0.5),
            (0, 0, W, BAND_IN + 0.1), (0, H - BAND_IN - 0.1, W, H)] + REG_KEEP + \
           [(XING - 1.2, 0, XING + 1.2, 9.0), (XING - 1.2, H - 9.0, XING + 1.2, H)] + \
           [(40.5, 27.4, 45.0, 28.8), (35.9, 21.0, 36.9, 33.0)]       # INA +3V3 hand tracks (ina_local)
    fan = pwm_fanout_west(ch) + pwm_fanout_east(ch)
    keep += [rect_of(pts, 0.5) for net, pts, layer in fan if layer == pcbnew.F_Cu]
    for c in ch:
        keep += [rect_of(c["drop"] + c["vias"], 0.7)]
        if c["src"]:
            keep += [rect_of([c["src"]], 0.7)]
    b.place_small(placed, keep, hints={"C7": ("U1", "28"), "C8": ("U3", "8"), "C6": ("U1", "28"),
                                       "C5": ("U2", "3"), "C27": ("U5", "6"), "C28": ("U6", "6"),
                                       "U5": ("RS1", "1"), "U6": ("RS2", "1"), "TP6": ("RS1", "2"),
                                       "R1": ("U2", "3"), "D3": ("U2", "3"), "R5": ("J3", "3"), "R6": ("J3", "4")},
                  first=("C5", "U6", "C28", "U5", "C27", "C7", "C6", "C8"),
                  gap=0.25)
    outline()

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

    regulator_copper()

    # +VIN_IN: J1.1 -> F1.1
    b.track("+VIN_IN", [b.pad_xy("J1", "1"), (J1_P1[0], 37.0), b.pad_xy("F1", "1")], 2.0)
    gx, gy = b.pad_xy("J1", "2")                      # J1 GND -> F.Cu pour + vias into the B.Cu strip west of J2
    for vx in (93.0, 94.2, 95.4):
        for vy in (32.75, 33.65):
            b.via("GND", vx, vy, d=0.8, drill=0.4)
    for ref in ("C1", "C10"):
        gnd_vias(ref, "2", side=-1)
    for ref in ("C9", "C11", "C2", "C3"):
        gnd_vias(ref, "2")
    dx, dy = b.pad_xy("D1", "2")
    b.track("GND", [(dx, dy), (dx, 33.4)], 1.2)
    # +VLED fences along both edges + crossing
    fy = 0.75
    for yf, sgn in ((fy, 1), (H - fy, -1)):
        b.track("+VLED", [(1.5, yf), (115.6, yf)], 0.6)
        pads = [(ph_x(k, 0), PH_EDGE if sgn > 0 else H - PH_EDGE) for k in range(4)]
        refs = ("C1", "C9", "C2", "TP1") if sgn > 0 else ("C10", "C11", "C3", "RS2")
        for ref in refs:
            for p in fps[ref].Pads():
                if L.short(p.GetNetname()) == "+VLED":
                    pads.append(L.xy(p.GetPosition()))
        for px, py in pads:
            b.track("+VLED", [(px, yf), (px, py)], 0.6)
    b.track("+VLED", [(XING, 2.0), (XING, H - 2.0)], XW, layer=pcbnew.B_Cu)
    for vy in (2.0, 3.5, 5.0, H - 2.0, H - 3.5, H - 5.0):
        b.via("+VLED", XING, vy, d=1.0, drill=0.5)
    for ref in ("J1", "J2", "J3"):
        for p in fps[ref].Pads():
            if ref == "J1" or L.short(p.GetNetname()) == "GND":
                p.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)

    F, B = pcbnew.F_Cu, pcbnew.B_Cu
    b.zone("+VLED", F, [(0.3, 0.3), (116.3, 0.3), (116.3, BAND_IN), (0.3, BAND_IN)], name="+VLED_right", priority=2)
    b.zone("+VLED", F, [(0.3, H - BAND_IN), (72.0, H - BAND_IN), (72.0, 38.9), (76.3, 38.9), (76.3, H - BAND_IN), (88.0, H - BAND_IN), (88.0, 44.85), (112.4, 44.85), (112.4, 38.0),
                        (116.3, 38.0), (116.3, H - 0.3), (0.3, H - 0.3)], name="+VLED_left", priority=2)
    b.zone("GND", F, b.full_rect(), priority=0)
    b.zone("GND", B, b.full_rect(), priority=0)
    b.save_and_dsn()
    dsn_keepouts(b.dsn)


def pz(net, pts, name, pri=4):
    """Power zone: solid pad connection."""
    z = b.zone(net, pcbnew.F_Cu, pts, name=name, priority=pri, clearance=0.25, thermal=False)
    z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_AREA)      # (ALWAYS drops the whole fill before connectivity is built)
    z.SetMinIslandArea(int(1.0 * 1e12))
    return z


def ina_local():
    """+3V3 / ADDR0 / GND of the two INA226 (the router left them unconnected in the crowded strip)."""
    P = b.pad_xy
    u5 = {n: P("U5", n) for n in ("2", "6", "7")}
    u6 = {n: P("U6", n) for n in ("1", "2", "6", "7")}
    tx = 36.4                                                        # +3V3 trunk, west of U6
    c27, c28, r6 = P("C27", "1"), P("C28", "1"), P("R6", "1")
    b.track("+3V3", [c27, (u5["6"][0], u5["6"][1] - 0.8), u5["6"]], 0.25)
    b.track("+3V3", [(u5["6"][0], u5["6"][1] - 0.8), (tx, u5["6"][1] - 0.8), (tx, u6["6"][1]), u6["6"]], 0.25)
    # U6 VS (SW) <-> A1 (NE) under the body
    b.track("+3V3", [u6["6"], (u6["6"][0], u6["6"][1] - 0.9), (u6["1"][0], u6["1"][1] + 1.3), u6["1"]], 0.25)
    b.track("+3V3", [u6["1"], (u6["1"][0] + 0.7, u6["1"][1] + 0.7), c28], 0.25)
    b.track("+3V3", [c28, (c28[0], r6[1]), r6], 0.25)
    # GND: vias under U5, south of U6, at the caps
    b.track("GND", [u5["7"], (u5["7"][0], u5["7"][1] + 1.2)], 0.25); b.via("GND", u5["7"][0], u5["7"][1] + 1.3, d=0.6, drill=0.3)
    gx, gy = u6["7"]
    b.track("GND", [(gx, gy), (gx, gy + 0.9), (gx - 0.5, gy + 1.4)], 0.25); b.via("GND", gx - 0.7, gy + 1.6, d=0.6, drill=0.3)
    b.track("GND", [(gx - 0.5, gy + 1.4), (gx - 0.7, gy + 1.6)], 0.25)
    for ref in ("C27", "C28"):
        x, y = P(ref, "2")
        d = -0.8 if ref == "C27" else 0.8
        b.track("GND", [(x, y), (x, y + d)], 0.3); b.via("GND", x, y + d, d=0.6, drill=0.3)
    # ADDR0: U6 A0 (north row) -> via -> B.Cu under both bodies -> via under U5 -> U5 A0
    ax, ay = u6["2"]
    v6 = (ax + 0.75, ay - 1.35)
    b.track("ADDR0", [(ax, ay), (ax, ay - 1.0), v6], 0.25); b.via("ADDR0", *v6, d=0.6, drill=0.3)
    v5 = (u5["2"][0] - 0.1, u5["2"][1] - 1.7)
    b.track("ADDR0", [u5["2"], (u5["2"][0], u5["2"][1] - 0.9), v5], 0.25); b.via("ADDR0", *v5, d=0.6, drill=0.3)
    b.track("ADDR0", [v6, (40.7, v6[1] + 0.85), (40.7, 30.2), (35.9, 30.2), (35.9, 27.4), v5], 0.25, layer=pcbnew.B_Cu)


def regulator_copper():
    x0, y0 = U4_XY
    xw, xe = x0 - 1.7, x0 + 1.7                       # bar ends (west, east)
    xi = xw + 0.7                                     # zone edges reach 0.7 mm into the bars (same-net copper)
    # +VIN: corridor, RS1 north pad, input caps, riser and neck to the VIN bar (y0 - 1.04)
    pz("+VIN", [(64.7, CORR[0]), (92.0, CORR[0]), (92.0, 26.7), (88.1, 26.7), (88.1, CORR[1]), (71.95, CORR[1]),
                (71.95, y0 - 1.5), (xi, y0 - 1.5), (xi, y0 - 0.45), (71.0, y0 - 0.45), (71.0, 26.3),
                (64.7, 26.3)], "+VIN")
    # locked backbone: freerouting ignores F.Cu keepouts under a plane, so block the corridor with +VIN copper
    ym = (CORR[0] + CORR[1]) / 2
    b.track("+VIN", [(67.3, ym), (91.0, ym)], CORR[1] - CORR[0] - 0.2)
    # VREG: neck from the VOUT bar (y0 + 1.04), riser, output caps' VREG pads, RS2 north pad
    pz("VREG", [(xi, y0 + 0.45), (xi, y0 + 1.5), (72.0, y0 + 1.5), (72.0, 36.3), (63.4, 36.3),
                (63.4, 32.4), (71.0, 32.4), (71.0, y0 + 0.45)], "VREG")
    # GND spine: PGND bar west end -> both caps rows' GND pads (on top of the base pour: solid connection)
    pz("GND", [(xi, y0 - 0.2), (xi, y0 + 0.2), (70.9, y0 + 0.2), (70.9, 31.15), (63.4, 31.15),
               (63.4, 29.0), (64.7, 28.0), (70.9, 28.0), (70.9, y0 - 0.2)], "PGND", pri=3)
    # locked PGND neck (a router track cut the 0.33 mm zone neck once)
    b.track("GND", [(xi - 0.5, y0), (70.4, y0)], 0.3)
    # SW1 (north bar y0 - 0.54) -> C22 pad 2 -> L1 pad 1 (north); SW2 mirrored about y0
    xo = xe + 0.15
    for net, s, pad in (("SW1", -1, "8"), ("SW2", 1, "10")):
        b.track(net, [(xe - 0.6, y0 + s * 0.54), b.pad_xy("C22" if s < 0 else "C23", "2")], 0.25)
        pts = [(xo, 0.85), (xo, 0.25), (77.9, 0.25), (81.2, 2.2), (84.7, 2.2), (84.7, 5.8), (80.7, 5.8),
               (80.7, 3.5), (77.5, 1.5), (77.5, 0.85)]
        pz(net, [(x, y0 + s * d) for x, d in pts], net)
        # locked spine (the router ignores keepouts under planes): SW pin -> C22/C23 -> L1 pad
        b.track(net, [(xe - 0.3, y0 + s * 0.54), (77.7, y0 + s * 0.54)], 0.25)
        b.track(net, [(77.7, y0 + s * 0.54), (80.95, y0 + s * 2.85), (82.7, y0 + s * 4.0)], 0.8)
    # VREG neck spine + ISP escape (Kelvin line leaves the pad west, under the neck, to a via)
    b.track("VREG", [(xi - 0.1, y0 + 1.04), (71.9, y0 + 1.04)], 0.25)
    b.track("VREG", [(71.9, y0 + 1.04), (71.5, y0 + 1.04), (71.5, 33.4)], 0.5)
    # locked VREG backbone: output caps' VREG pads -> RS2 pad 1 (keeps router tracks out of the VREG pour)
    b.track("VREG", [(64.0, 33.4), (71.2, 33.4), b.pad_xy("RS2", "1")], 1.2)
    # +VIN_F: F1.2 west under D1, through the U2 / D4 area, up the slot to RS1 pad 1
    pz("+VIN_F", [(107.4, 37.2), (107.4, 41.1), (97.2, 41.1), (97.2, 44.75), (88.1, 44.75), (88.1, 32.0),
                  (92.0, 32.0), (92.0, 34.3), (96.9, 34.3), (96.9, 35.0), (100.3, 35.0), (100.3, 37.8),
                  (104.7, 37.8), (104.7, 37.2)], "+VIN_F")
    # boot / FSW / DITH hand traces
    bt1 = b.pad_xy("U4", "20"); bt2 = b.pad_xy("U4", "19")
    b.track("REG_BOOT1", [(xe, bt1[1]), b.pad_xy("C22", "1")], 0.3)
    b.track("REG_BOOT2", [(xe, bt2[1]), b.pad_xy("C23", "1")], 0.3)
    fx, fy = b.pad_xy("U4", "6")
    r1 = b.pad_xy("R42", "1"); r2 = b.pad_xy("R42", "2")
    b.track("REG_FSW", [(xw, fy), (r1[0], fy), r1], 0.25)
    dx, dy = b.pad_xy("U4", "5")
    b.track("GND", [(xw + 0.3, dy), (xw + 0.3, r2[1]), r2], 0.25)
    b.via("GND", xw + 0.3, r2[1] - 0.15, d=0.6, drill=0.3)
    # EN divider (0402, north of the IC); EXTVCC tied to EN (logic high = internal LDO)
    ex, ey = b.pad_xy("U4", "1")
    r44a, r44b = b.pad_xy("R44", "1"), b.pad_xy("R44", "2")
    r45a, r45b = b.pad_xy("R45", "1"), b.pad_xy("R45", "2")
    b.track("REG_EN", [(ex, ey - 0.3), (ex + 0.25, ey - 0.55), (ex + 0.25, r44b[1]), r44b, r45a], 0.2)
    tx, ty = b.pad_xy("U4", "21")
    b.track("REG_EN", [(tx - 0.3, ty), (ex + 0.05, ey + 0.1)], 0.2)
    b.track("+VIN", [r44a, (r44a[0], CORR[1] - 0.4)], 0.4)
    b.track("GND", [r45b, (r45b[0], r45b[1] - 0.75)], 0.3)
    b.via("GND", r45b[0], r45b[1] - 0.75, d=0.6, drill=0.3)
    # VCC pin -> C24 pad 1; C24 GND -> via
    vx, vy = b.pad_xy("U4", "18")
    c1, c2 = b.pad_xy("C24", "1"), b.pad_xy("C24", "2")
    b.track("REG_VCC", [(xe - 0.1, vy), (c1[0], vy + 0.66), c1], 0.25)
    b.track("GND", [c2, (c2[0], c2[1] + 0.8)], 0.4)
    b.via("GND", c2[0], c2[1] + 0.8, d=0.6, drill=0.3)
    # south face: AGND -> via; COMP -> R43 / C26; R43 -> C25; C25 / C26 GND -> vias
    ax, ay = b.pad_xy("U4", "17")
    b.track("GND", [(ax, ay), (ax, ay + 0.65)], 0.25)
    b.via("GND", ax, ay + 0.65, d=0.6, drill=0.3)
    cx, cy = b.pad_xy("U4", "15")
    r43a, r43b = b.pad_xy("R43", "1"), b.pad_xy("R43", "2")
    c26a, c26b = b.pad_xy("C26", "1"), b.pad_xy("C26", "2")
    b.track("REG_COMP", [(cx, cy), (cx, r43a[1] - 0.45), r43a], 0.25)
    b.track("REG_COMP", [r43a, (c26a[0] - 0.3, r43a[1]), c26a], 0.25)
    c25a, c25b = b.pad_xy("C25", "1"), b.pad_xy("C25", "2")
    b.track("REG_RC", [r43b, (r43b[0], c25a[1] - 0.6), c25a], 0.25)
    b.track("GND", [c26b, (c26b[0], c26b[1] + 0.7)], 0.25)
    b.via("GND", c26b[0], c26b[1] + 0.7, d=0.6, drill=0.3)
    b.track("GND", [c25b, (c25b[0] + 0.9, c25b[1])], 0.3)
    b.via("GND", c25b[0] + 0.9, c25b[1], d=0.6, drill=0.3)
    # ISP / ISN escapes to B.Cu (router takes them to the RS2 net ties and INA_OUT)
    nx, ny = b.pad_xy("U4", "13")
    b.track("REG_ISN", [(nx - 0.05, ny), (73.05, 35.4)], 0.2)
    b.via("REG_ISN", 73.05, 35.4, d=0.6, drill=0.3)
    # U1 VSS and U2 GND -> vias (their pour islands are boxed in by tracks)
    px, py = b.pad_xy("U1", "14")
    b.track("GND", [(px - 0.6, py), (54.6, 28.9)], 0.3); b.via("GND", 54.6, 28.9, d=0.6, drill=0.3)
    ux, uy = b.pad_xy("U2", "1")
    b.track("GND", [(ux, uy), (88.35, uy)], 0.5); b.via("GND", 88.35, uy, d=0.6, drill=0.3)
    # GND vias: PGND end, spine between the cap rows
    vias_at("GND", [(xw - 0.6, y0 - 0.05)] + [(x, 29.2) for x in (64.0, 65.45, 66.9, 68.35, 69.8)], d=0.6, drill=0.3)
    ina_local()
    # net ties on the shunt pads (Kelvin taps)
    for nt, rs, pad, side in (("NT1", "RS1", "1", 1), ("NT2", "RS1", "2", 1), ("NT3", "RS2", "1", 1), ("NT4", "RS2", "2", 1)):
        px, py = b.pad_xy(rs, pad)
        place_pad(b.fps[nt], "1", px + side * 1.575, py, 0)
    # ISP: pad west, under the VREG neck, down to the NT3 Kelvin tap (all F.Cu)
    x0, y0 = U4_XY
    ix, iy = b.pad_xy("U4", "12")
    nt = b.pad_xy("NT3", "2")
    b.track("REG_ISP", [(ix, iy), (ix - 0.45, iy), (72.3, iy + 0.36), (72.3, nt[1] - 0.35), nt], 0.15)


def drop_router_out_tracks(board):
    extra = [t for t in board.GetTracks() if not t.IsLocked() and L.short(t.GetNetname()).startswith("OUT")]
    for t in extra:
        board.Remove(t)
    if extra:
        print("removed router tracks on OUT nets:", len(extra))


def hide_hole_refs(board):
    drop_router_out_tracks(board)
    for fp in board.GetFootprints():
        if fp.GetReference().startswith("H"):
            fp.Reference().SetVisible(False)


def finish():
    F = pcbnew.F_SilkS
    silk = [("AQUALIGHT DRIVER  rev F  -  9-20 V IN, 4 x RGBW", 64.0, 20.0, 1.0, pcbnew.B_SilkS),
            ("JLCJLCJLCJLC", 64.0, 22.5, 0.8, pcbnew.B_SilkS),
            ("COMPONENT SIDE DOWN: THIS SIDE ON THE THERMAL PAD", 64.0, 25.0, 0.8, pcbnew.B_SilkS),
            ("ADDR: JP1 ONLY (JP2 NOT ON REV F)", 64.0, 27.5, 0.8, pcbnew.B_SilkS),
            ("< FRONT        BACK >", 40.0, 36.6, 0.8, F),
            ("BUS IN", 99.0, 31.4, 0.8, F), ("VIN", J1_P1[0], 32.2, 0.7, F), ("GND", J1_P2[0], 32.2, 0.7, F)]
    for k in range(4):
        cx = pin_x(k, 2)
        silk += [(f"STRIP {'ABCD'[k]}  RIGHT", cx, 1.4, 0.8, pcbnew.B_SilkS), (f"STRIP {'ABCD'[k]}  LEFT", cx, H - 1.4, 0.8, pcbnew.B_SilkS)]
        for i, chn in enumerate("+RGBW"):
            silk += [(chn, ph_x(k, i), 8.45, 0.8, F), (chn, ph_x(k, i), H - 8.45, 0.8, F)]
    L.finish(b, b.ses, silk, extra=hide_hole_refs)
    repair(b.board)
    L.drc(b)


def gnd_clusters(board, f):
    """Union-find over GND pour outlines, vias, pads and tracks -> list of clusters (sets of outline ids)."""
    par = {}

    def find(k):
        par.setdefault(k, k)
        while par[k] != k:
            par[k] = par[par[k]]; k = par[k]
        return k

    def union(a, c):
        par[find(a)] = find(c)

    outl = [(Ly, i, ol) for Ly in f for i, ol in enumerate(f[Ly])]
    for Ly, i, ol in outl:
        find(("o", Ly, i))

    def touch(key, pos, layers):
        for Ly, i, ol in outl:
            if Ly in layers and ol.PointInside(pos):
                union(key, ("o", Ly, i))

    both = (pcbnew.F_Cu, pcbnew.B_Cu)
    pads = [p for fp in board.GetFootprints() for p in fp.Pads() if p.GetNetname() == "GND"]
    for k, p in enumerate(pads):
        lays = [Ly for Ly in both if p.IsOnLayer(Ly)]
        touch(("p", k), p.GetPosition(), lays)
    tr = [t for t in board.GetTracks() if t.GetNetname() == "GND"]
    pts = []
    for k, t in enumerate(tr):
        if t.Type() == pcbnew.PCB_VIA_T:
            touch(("t", k), t.GetPosition(), both)
            pts.append((("t", k), t.GetPosition(), both))
        else:
            for q in (t.GetStart(), t.GetEnd()):
                touch(("t", k), q, (t.GetLayer(),))
                pts.append((("t", k), q, (t.GetLayer(),)))
    for k, p in enumerate(pads):
        for key, q, lays in pts:
            if any(p.IsOnLayer(Ly) for Ly in lays) and p.HitTest(q):
                union(key, ("p", k))
    for a in range(len(pts)):
        for c in range(a + 1, len(pts)):
            qa, qc = pts[a][1], pts[c][1]
            if abs(qa.x - qc.x) < 2000 and abs(qa.y - qc.y) < 2000 and set(pts[a][2]) & set(pts[c][2]):
                union(pts[a][0], pts[c][0])
    cl = {}
    for Ly, i, ol in outl:
        cl.setdefault(find(("o", Ly, i)), []).append((Ly, ol))
    return list(cl.values())


def join_gnd(board, f):
    """Add one via joining the largest GND cluster with each other cluster where their pours overlap."""
    V2 = pcbnew.VECTOR2I
    cls = gnd_clusters(board, f)
    if len(cls) < 2:
        return 0
    cls.sort(key=lambda c: -sum(ol.Area() for _, ol in c))
    holes = [p.GetPosition() for fp in board.GetFootprints() for p in fp.Pads()] + \
            [t.GetPosition() for t in board.GetTracks() if t.Type() == pcbnew.PCB_VIA_T]
    r = L.mm(0.35)
    added = 0
    for small in cls[1:]:
        if sum(ol.Area() for _, ol in small) < 0.3e12:
            continue
        done = False
        for big in cls:
            if big is small or done:
                continue
            for La, a in small:
                for Lb, bo in big:
                    if done or La == Lb or not a.BBox().Intersects(bo.BBox()):
                        continue
                    ib = a.BBox().Intersect(bo.BBox())
                    yy = ib.GetTop() + r
                    while yy < ib.GetBottom() - r and not done:
                        xx = ib.GetLeft() + r
                        while xx < ib.GetRight() - r and not done:
                            ring = [V2(int(xx + dx * r), int(yy + dy * r)) for dx, dy in
                                    ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))]
                            c = ring[0]
                            if all(a.PointInside(q) and bo.PointInside(q) for q in ring) and \
                                    all((h.x - c.x) ** 2 + (h.y - c.y) ** 2 > L.mm(0.95) ** 2 for h in holes):
                                v = pcbnew.PCB_VIA(board); v.SetPosition(c); v.SetWidth(L.mm(0.6)); v.SetDrill(L.mm(0.3))
                                v.SetNet(board.FindNet("GND")); board.Add(v)
                                holes.append(c); added += 1; done = True
                            xx += L.mm(0.2)
                        yy += L.mm(0.2)
        if done:
            return added          # re-cluster after every join
    return added


def repair(board):
    """After the fill: drop unlocked vias that touch their net's pour on one layer only (router plane vias
    in the bands), then join every overlapping F.Cu / B.Cu GND pour pair that has no via yet (the router's
    B.Cu tracks cut the GND planes into islands)."""
    V2 = pcbnew.VECTOR2I
    filler = pcbnew.ZONE_FILLER(board)
    filler.Fill(board.Zones())

    def fills(net):
        out = {pcbnew.F_Cu: [], pcbnew.B_Cu: []}
        for z in [board.GetArea(i) for i in range(board.GetAreaCount())]:
            if z.GetNetname() != net:
                continue
            for Ly in out:
                if z.IsOnLayer(Ly):
                    ps = z.GetFilledPolysList(Ly)
                    out[Ly] += [ps.Outline(k) for k in range(ps.OutlineCount())]
        return out

    tracks = list(board.GetTracks())
    ends = {}
    for t in tracks:
        if t.Type() != pcbnew.PCB_VIA_T:
            for q in (t.GetStart(), t.GetEnd()):
                ends.setdefault(t.GetNetname(), []).append(q)
    dropped = 0
    for v in [t for t in tracks if t.Type() == pcbnew.PCB_VIA_T and not t.IsLocked()]:
        net = v.GetNetname()
        f = fills(net) if net in ("GND", "+VLED") else None
        if not f:
            continue
        c = v.GetPosition()
        if any(abs(q.x - c.x) < 1000 and abs(q.y - c.y) < 1000 for q in ends.get(net, [])):
            continue
        if not all(any(ol.PointInside(c) for ol in f[Ly]) for Ly in f):
            board.Remove(v); dropped += 1
    filler.Fill(board.Zones())
    added = 0
    for _ in range(40):
        n = join_gnd(board, fills("GND"))
        added += n
        filler.Fill(board.Zones())
        if not n:
            break
    filler.Fill(board.Zones())
    pcbnew.SaveBoard(b.pcb, board)
    print(f"repair: dropped {dropped} one-sided vias, added {added} GND joins")


def drop_netties_from_hand_list():
    """Net ties (NT1-NT4) are copper only: no part to buy or solder."""
    import os
    path = os.path.join(b.prj, "fab", b.name + "-hand-solder.csv")
    rows = open(path).read().splitlines(True)
    open(path, "w").write("".join(r for r in rows if "NetTie" not in r))



if __name__ == "__main__":
    if "--finish-only" not in sys.argv:
        build()
        if "--no-route" in sys.argv:
            raise SystemExit
        b.autoroute(passes=200)
    finish()
    if "--fab" in sys.argv:
        L.fab(b)
        drop_netties_from_hand_list()

