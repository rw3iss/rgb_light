"""
Front panel PCB rev G (50 x 22 mm, 2 layers, hand-soldered): buttons + LEDs on the front,
JST XH 8 connector + resistors on the back.

Rev G: staggered diamond layout, symmetric about x = 25. STATUS LED at the left end, NET LED at the right end.
Buttons in two pairs: POWER (up) + MODE (down) on the left, DOWN (down) + UP (up) on the right; 7.6 mm pitch in a
pair (7.6 mm: switch courtyards clear), 3 mm step, pairs 12 mm apart (switches turned 90 deg). J1 on the back in the top strip; the 2 mounting
holes in the top corners; R1/R2 on the back under the LEDs.

Run with KiCad's Python:  /usr/bin/python3 build_panel.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import place_center

W, H = 50.0, 22.0
CLASSES = [("Default", 0.3, 0.25, 0.8, 0.4), ("Power", 0.5, 0.25, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3")]
RAILS = {"GND", "+3V3"}
CX = W / 2
ROW_Y = 14.6                                        # LED row / button base line, from the top edge
# (x, y) per switch: SW1 POWER, SW2 MODE, SW3 UP, SW4 DOWN; up = 1.5 mm above the base line
BTN = [(CX - 13.6, ROW_Y - 1.5), (CX - 6.0, ROW_Y + 1.5), (CX + 13.6, ROW_Y - 1.5), (CX + 6.0, ROW_Y + 1.5)]
LED_X = [3.5, W - 3.5]                              # D1 STATUS (left), D2 NET (right)
LED_Y = ROW_Y + 4.0                                 # LEDs 4 mm below the base line, in the lower corners
J1_X, J1_Y = CX, 4.5                                # back, top strip (above the switch legs)
HOLE_X, HOLE_Y = [3.0, W - 3.0], 3.0                # top corners

b = L.Board("aqualight-panel", "panel", W, H, CLASSES, PATTERNS, RAILS)


def build():
    b.new_board()
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0, back=False):
        fp = fps[ref]
        if back:
            fp.Flip(fp.GetPosition(), pcbnew.FLIP_DIRECTION_TOP_BOTTOM)
        place_center(fp, x, y, rot)
        placed.add(ref)

    for i, (x, y) in enumerate(BTN):
        fix(f"SW{i + 1}", x, y, 90)
    fix("D1", LED_X[0], LED_Y, 180); fix("D2", LED_X[1], LED_Y)   # cathodes face inward (mirror pair)
    fix("H1", HOLE_X[0], HOLE_Y); fix("H2", HOLE_X[1], HOLE_Y)
    fix("J1", J1_X, J1_Y, 0, back=True)
    fix("R1", LED_X[0] + 0.5, ROW_Y, 0, back=True); fix("R2", LED_X[1] - 0.5, ROW_Y, 0, back=True)   # above each LED
    fix("C1", CX + 15.5, J1_Y, 0, back=True)
    b.outline()
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.save_and_dsn()


def finish():
    silk = [("STATUS", LED_X[0] + 1.4, LED_Y - 2.6, 0.6), ("NET", LED_X[1], LED_Y - 2.6, 0.6),
             ("AQUALIGHT PANEL rev G - TO BRAIN J5", CX, 21.1, 0.7, pcbnew.B_SilkS)]
    L.finish(b, b.ses, silk)
    L.drc(b)


if __name__ == "__main__":
    if "--finish-only" not in sys.argv:
        build()
        if "--no-route" in sys.argv:
            raise SystemExit
        b.autoroute(passes=40)
    finish()
    if "--fab" in sys.argv:
        L.fab(b)
