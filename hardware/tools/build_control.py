"""
Control PCB rev A (56 x 76 mm, 2 layers): brain + front panel on one board for the "flat" hood.
All parts on F.Cu (JLC one-side assembly); the board mounts F side UP.

Board coordinates: origin at the top-left of the outline, x to the right, y down. y = 0 is the FRONT edge
(toward the user), y = 76 the back edge. The enclosure fixes the outline, the switch and LED centers, the
4 mounting holes, J4 / J2 on the back edge, and the height zones:
  y < 16  : 0.8 mm above the aluminum L-duct. Only parts <= 2.0 mm tall (switches, LEDs, 0603 passives), no THT.
  y >= 16 : parts <= 7.0 mm tall, THT pin ends OK on the bottom.

Run with KiCad's Python:  /usr/bin/python3 build_control.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center, place_pad

W, H = 56.0, 76.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.5, 0.2, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3", "+5V", "VBUS", "+12V_BUS", "*VIN", "*VIN_F",
                                   "*+5V_BUCK", "*BUCK_SW")]
RAILS = {"GND", "+3V3", "+5V", "VBUS"}

# Outline (fixed by the enclosure): front corners cut away for the clamp bolts at (0, 6.16) and (56, 6.16)
OUTLINE = [(6, 0), (50, 0), (50, 12.5), (56, 18.5), (56, 76), (0, 76), (0, 18.5), (6, 12.5)]
FRONT_Y = 16.0                                     # low zone (y < 16): <= 2.0 mm parts, no THT
# Front panel (fixed by the enclosure): plunger / LED centers
# The board is parts UP with the front edge (y = 0) toward the user: seen from the front, the user's left is HIGH x.
# So POWER (user's far left) is at x = 46 and DOWN (far right) at x = 10 (hood x = 28 - board x).
BTN = {"SW3": (46.0, 4.227), "SW4": (37.0, 5.526), "SW5": (19.0, 5.526), "SW6": (10.0, 4.227)}   # POWER MODE UP DOWN (3 mm lower on the face than rev 1)
LEDS = {"D7": (28.0, 6.392), "D8": (28.0, 2.149)}                                                 # STATUS green, NET blue (NET 1.9 mm lower on the face: label baseline on the PWR / - baseline)
HOLES = {"H1": (4.0, 24.0), "H2": (52.0, 24.0), "H3": (52.0, 72.0), "H4": (4.0, 72.0)}
J4_PIN1 = (11.0, 66.8)          # side-entry XH 6, opening on the back edge (body edge at y = 76)
J2_X = 40.0                     # USB-C on the back edge
U3_C = (38.0, 59.3)             # module courtyard center, turned 180 deg: U.FL toward the back
# Small silk labels for the panel (also kept free of parts)
LABELS = [("POWER", 46.0, 8.40), ("MODE", 37.0, 9.70), ("UP +", 19.0, 9.70), ("DOWN -", 10.0, 8.40),
          ("STATUS", 28.0, 8.15), ("NET", 31.3, 2.15)]

b = L.Board("aqualight-control", "control", W, H, CLASSES, PATTERNS, RAILS)


def inside(x, y):
    """Point inside the board outline (even-odd test)."""
    n, c = len(OUTLINE), False
    for i in range(n):
        (x1, y1), (x2, y2) = OUTLINE[i], OUTLINE[(i + 1) % n]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


def outline():
    for a, c in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
        s = pcbnew.PCB_SHAPE(b.board); s.SetShape(pcbnew.SHAPE_T_SEGMENT)
        s.SetStart(P(*a)); s.SetEnd(P(*c)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(L.mm(0.1))
        b.board.Add(s)


def build():
    b.new_board()
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0):
        place_center(fps[ref], x, y, rot)
        placed.add(ref)

    # JLCPCB minimum drill 0.3 mm: open the module's thermal vias
    for p in fps["U3"].Pads():
        if p.GetAttribute() == pcbnew.PAD_ATTRIB_PTH and p.GetDrillSize().x < pcbnew.FromMM(0.3):
            p.SetDrillSize(pcbnew.VECTOR2I(pcbnew.FromMM(0.3), pcbnew.FromMM(0.3)))
    # ---- fixed by the enclosure
    for ref, (x, y) in BTN.items():
        fix(ref, x, y, 0)
    for ref, (x, y) in LEDS.items():
        fix(ref, x, y, 0)
    for ref, (x, y) in HOLES.items():
        fix(ref, x, y)
    place_pad(fps["J4"], "1", *J4_PIN1, 0); placed.add("J4")
    fps["J2"].SetOrientationDegrees(0); fps["J2"].SetPosition(P(J2_X, H - 3.1)); placed.add("J2")
    fix("U3", *U3_C, 180)
    # ---- the rest of the large parts
    fix("SW1", 40.0, 46.6); fix("SW2", 48.4, 46.6)          # RESET, BOOT: in front of the module, lid open
    fix("BT1", 39.5, 35.2)
    fix("U4", 30.5, 21.5, 0)
    fix("U2", 27.0, 46.5, 0)
    place_pad(fps["J6"], "1", 11.2, 54.0, 180); placed.add("J6")   # DNP: right-angle pins toward the left edge
    # 5 V buck (brain rev A.1 loop, moved to the left): tight loops, far from the module
    dx, dy = -33.0, -14.0
    for ref, x, y, r in [("U1", 47.1, 45.8, -90), ("C2", 43.6, 46.1, -90), ("F1", 47.1, 39.7, -90),
                         ("L1", 51.3, 46.0, -90), ("C3", 47.6, 49.0, 180), ("C5", 54.7, 48.0, 90),
                         ("C4", 54.7, 51.6, 90)]:
        fix(ref, x + dx, y + dy, r)

    # ---- small parts: first the panel 0603 parts in the low front zone, then the rest behind it
    corners = [(0, 0, 6.6, 20.0), (49.4, 0, 56, 20.0)]
    labels = [(x - 0.45 * len(s) - 0.2, y - 0.6, x + 0.45 * len(s) + 0.2, y + 0.6) for s, x, y in LABELS]
    front = [f"R{i}" for i in range(10, 16)] + [f"C{i}" for i in range(14, 18)]      # button pull-ups / caps, LED resistors
    b.place_small(placed, corners + labels + [(0, FRONT_Y, W, H)], only=front)
    rest_ko = [(0, 0, W, FRONT_Y), (0, FRONT_Y, 3.2, 18.6), (W - 3.2, FRONT_Y, W, 18.6)]
    b.place_small(placed, rest_ko, hints={"C9": ("U3", "1"), "C10": ("U3", "1"), "C13": ("U4", "8"),
                                          "C12": ("J2", "A4"), "C6": ("U2", "3"), "C7": ("U2", "2"), "C8": ("U2", "2")},
                  first=("C1", "Y1", "C18", "C13"))
    outline()
    b.zone("GND", pcbnew.F_Cu, OUTLINE)
    b.zone("GND", pcbnew.B_Cu, OUTLINE)
    b.save_and_dsn()


def finish():
    F = pcbnew.F_SilkS
    silk = [("AQUALIGHT CONTROL  rev A", 14.5, 58.6, 0.9, F), ("JLCJLCJLCJLC", 14.5, 60.4, 0.8, F),
            ("BUS", 17.25, 63.0, 0.8), ("USB", 30.5, 73.5, 0.8),
            ("RST", 40.0, 50.6, 0.7), ("BOOT", 48.4, 50.6, 0.7)] + [(s, x, y, 0.7) for s, x, y in LABELS]

    def extra(board):
        for ref in ("J2", "J4"):
            for pad in board.FindFootprintByReference(ref).Pads():
                if pad.GetNetname() == "GND":
                    pad.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)
        # hide reference designators that tidy_silk left in the cut-away front corners
        for fp in board.GetFootprints():
            t = fp.Reference()
            if t.IsVisible():
                bb = t.GetBoundingBox()
                pts = [L.xy(pcbnew.VECTOR2I(x, y)) for x in (bb.GetLeft(), bb.GetRight()) for y in (bb.GetTop(), bb.GetBottom())]
                if not all(inside(*q) for q in pts):
                    t.SetVisible(False)
                    print("silk: hid", fp.GetReference(), "(outside the outline)")
    L.finish(b, b.ses, silk, extra=extra)
    L.drc(b)


if __name__ == "__main__":
    if "--finish-only" not in sys.argv:
        build()
        if "--no-route" in sys.argv:
            raise SystemExit
        b.autoroute(passes=100)
    finish()
    if "--fab" in sys.argv:
        L.fab(b)
