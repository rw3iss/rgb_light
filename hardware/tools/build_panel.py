"""
Front panel PCB (84 x 30 mm, 2 layers, hand-soldered): buttons + LEDs on the front,
JST XH 8 connector + resistors on the back.

Run with KiCad's Python:  /usr/bin/python3 build_panel.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import place_center

W, H = 84.0, 30.0
CLASSES = [("Default", 0.3, 0.25, 0.8, 0.4), ("Power", 0.5, 0.25, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3")]
RAILS = {"GND", "+3V3"}
BTN_X = [13.0, 27.0, 41.0, 55.0]
ROW_Y = 10.5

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
        fix(f"SW{i + 1}", x, ROW_Y)
    fix("D1", 65.0, ROW_Y); fix("D2", 72.0, ROW_Y)
    fix("H1", 4.0, ROW_Y); fix("H2", 80.0, ROW_Y)
    fix("J1", 42.0, 24.5, 0, back=True)
    for ref, x in (("R1", 64.0), ("R2", 71.0), ("C1", 24.0)):
        fix(ref, x, 24.5, 0, back=True)
    b.outline()
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.save_and_dsn()


def finish():
    silk = [(name, x, ROW_Y + 6.6, 1.2) for name, x in zip(["POWER", "MODE", "UP +", "DOWN -"], BTN_X)]
    silk += [("STATUS", 65.0, ROW_Y + 4.5, 0.9), ("NET", 72.0, ROW_Y + 4.5, 0.9),
             ("AQUALIGHT PANEL rev A - TO BRAIN J5", W / 2, 19.0, 1.0, pcbnew.B_SilkS)]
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
