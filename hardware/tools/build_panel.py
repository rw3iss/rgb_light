"""
Front panel PCB rev D (106 x 14 mm, 2 layers, hand-soldered): buttons + LEDs on the front,
JST XH 8 connector + resistors on the back.

Rev D layout is symmetric about x = 53: LEDs at the ends (x = 10 / 96), 4 buttons on a 9 mm pitch
centered on the board (switches turned 90 deg so the legs fit), holes at x = 3 / 103.
J1 sits on the back in the leg-free gap between SW4 and D2 (its body must not cover THT legs).

Run with KiCad's Python:  /usr/bin/python3 build_panel.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import place_center

W, H = 106.0, 14.0
CLASSES = [("Default", 0.3, 0.25, 0.8, 0.4), ("Power", 0.5, 0.25, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3")]
RAILS = {"GND", "+3V3"}
CX = W / 2
PITCH = 9.0
BTN_X = [CX + (i - 1.5) * PITCH for i in range(4)]  # 39.5 / 48.5 / 57.5 / 66.5
LED_X = [10.0, W - 10.0]
J1_X = 81.8
HOLE_X = [3.0, W - 3.0]
ROW_Y = 7.0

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
    fix("D1", LED_X[0], ROW_Y, 180); fix("D2", LED_X[1], ROW_Y)  # cathodes face inward (mirror pair)
    fix("H1", HOLE_X[0], ROW_Y); fix("H2", HOLE_X[1], ROW_Y)
    fix("J1", J1_X, ROW_Y, 0, back=True)
    fix("R1", LED_X[0], 11.8, 0, back=True); fix("R2", LED_X[1], 11.8, 0, back=True)
    fix("C1", W - J1_X, ROW_Y, 0, back=True)
    b.outline()
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.save_and_dsn()


def finish():
    silk = [(name, x, ROW_Y - 5.3, 0.9) for name, x in zip(["POWER", "MODE", "UP +", "DOWN -"], BTN_X)]
    silk += [("STATUS", LED_X[0], ROW_Y - 5.3, 0.8), ("NET", LED_X[1], ROW_Y - 5.3, 0.8),
             ("AQUALIGHT PANEL rev D - TO BRAIN J5", CX, 12.6, 0.9, pcbnew.B_SilkS)]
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
