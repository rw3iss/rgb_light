"""
Front panel PCB rev E (59 x 23 mm, 2 layers, hand-soldered): buttons + LEDs on the front,
JST XH 8 connector + resistors on the back.

Rev E (narrow control module): the 2 LEDs are stacked in one column at the left, then the 4 buttons on a
9 mm pitch (switches turned 90 deg so the legs fit), holes at both ends on the row line. The board is
taller (row 16 mm from the top edge): J1 sits on the back ABOVE the buttons, in the leg-free top strip,
so it adds no width.

Run with KiCad's Python:  /usr/bin/python3 build_panel.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import place_center

W, H = 59.0, 23.0
CLASSES = [("Default", 0.3, 0.25, 0.8, 0.4), ("Power", 0.5, 0.25, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3")]
RAILS = {"GND", "+3V3"}
CX = W / 2
PITCH = 9.0
ROW_Y = 16.0                                        # button row / hole line, from the top edge
BTN_X = [21.0 + i * PITCH for i in range(4)]        # 21 / 30 / 39 / 48
LED_X = 10.0                                        # LED column
LED_Y = [ROW_Y - 3.0, ROW_Y + 3.0]                  # D1 STATUS (top), D2 NET (bottom)
J1_X, J1_Y = 29.0, 4.5                              # back, top strip (above the switch legs)
HOLE_X = [3.0, W - 3.0]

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
    fix("D1", LED_X, LED_Y[0]); fix("D2", LED_X, LED_Y[1])
    fix("H1", HOLE_X[0], ROW_Y); fix("H2", HOLE_X[1], ROW_Y)
    fix("J1", J1_X, J1_Y, 0, back=True)
    fix("R1", 15.0, LED_Y[0], 90, back=True); fix("R2", 15.0, LED_Y[1], 90, back=True)   # between the LED column and SW1 legs
    fix("C1", 48.0, J1_Y, 0, back=True)
    b.outline()
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.save_and_dsn()


def finish():
    silk = [(name, x, ROW_Y - 5.3, 0.9) for name, x in zip(["POWER", "MODE", "UP +", "DOWN -"], BTN_X)]
    silk += [("STATUS", LED_X, LED_Y[0] - 2.4, 0.8), ("NET", LED_X, LED_Y[1] + 2.4, 0.8),
             ("AQUALIGHT PANEL rev E - TO BRAIN J5", 34.5, 21.6, 0.8, pcbnew.B_SilkS)]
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
