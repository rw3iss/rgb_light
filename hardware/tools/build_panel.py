"""
Front panel PCB rev F (62 x 23 mm, 2 layers, hand-soldered): buttons + LEDs on the front,
JST XH 8 connector + resistors on the back.

Rev F: symmetric about x = 31. STATUS LED at the left end, NET LED at the right end, the 4 buttons evenly
spaced between them (10 mm pitch; switches turned 90 deg so the legs fit). J1 on the back in the top strip
(above the buttons, no THT legs there); the 2 mounting holes in the top corners.

Run with KiCad's Python:  /usr/bin/python3 build_panel.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import place_center

W, H = 62.0, 23.0
CLASSES = [("Default", 0.3, 0.25, 0.8, 0.4), ("Power", 0.5, 0.25, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3")]
RAILS = {"GND", "+3V3"}
CX = W / 2
ROW_Y = 16.0                                        # button / LED row, from the top edge
PITCH = 10.0
BTN_X = [CX + (i - 1.5) * PITCH for i in range(4)]  # 16 / 26 / 36 / 46
LED_X = [5.0, W - 5.0]                              # D1 STATUS (left), D2 NET (right)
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

    for i, x in enumerate(BTN_X):
        fix(f"SW{i + 1}", x, ROW_Y, 90)
    fix("D1", LED_X[0], ROW_Y, 180); fix("D2", LED_X[1], ROW_Y)   # cathodes face inward (mirror pair)
    fix("H1", HOLE_X[0], HOLE_Y); fix("H2", HOLE_X[1], HOLE_Y)
    fix("J1", J1_X, J1_Y, 0, back=True)
    fix("R1", 10.5, ROW_Y, 90, back=True); fix("R2", W - 10.5, ROW_Y, 90, back=True)   # between each LED and the outer switch legs
    fix("C1", 50.5, J1_Y, 0, back=True)
    b.outline()
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.save_and_dsn()


def finish():
    silk = [(name, x, ROW_Y - 5.3, 0.9) for name, x in zip(["POWER", "MODE", "UP +", "DOWN -"], BTN_X)]
    silk += [("STATUS", LED_X[0] + 0.6, ROW_Y + 3.0, 0.7), ("NET", LED_X[1], ROW_Y + 3.0, 0.7),
             ("AQUALIGHT PANEL rev F - TO BRAIN J5", CX, 21.6, 0.8, pcbnew.B_SilkS)]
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
