"""
Driver module PCB (100 x 50 mm, 2 layers): placement, power copper, hand-routed MOSFET drains,
autoroute the logic, finish, DRC, fab outputs.

Run with KiCad's Python:  /usr/bin/python3 build_driver.py [--no-route]

Power layout
- Bottom edge: J1 12 V in (left) + 4 strip terminals J4..J7.
- B.Cu: +12V pour under the terminal row (feeds every strip pin 1) + GND pour elsewhere.
- F.Cu: +12V_IN pour from J1 to the fuse, GND pour everywhere else (MOSFET sources).
- MOSFETs sit in two staggered rows right behind their terminal pins; drains go to the pins with
  short 1.5 mm locked tracks, so channel current never passes through the logic area.
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center, place_pad, xy

W, H = 100.0, 50.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.6, 0.25, 0.8, 0.4), ("HighCurrent", 0.8, 0.2, 1.0, 0.5)]
PATTERNS = [("HighCurrent", p) for p in ("+12V", "+12V_IN", "GND", "*OUT*")] + \
           [("Power", p) for p in ("+3V3", "+12V_BUS", "*+12V_LOGIC")]
RAILS = {"GND", "+3V3", "+12V", "+12V_IN", "+12V_BUS"}

b = L.Board("aqualight-driver", "driver", W, H, CLASSES, PATTERNS, RAILS)
TERM_X = [24.5, 44.0, 63.5, 83.0]        # strip terminal courtyard centers
TERM_Y = H - 4.7
PIN_Y = TERM_Y - 0.695                  # pad row of the terminals
ROW_A, ROW_B = PIN_Y - 6.2, PIN_Y - 11.2  # MOSFET centers (A = channels 0, 2 / B = channels 1, 3)


def fet_rot(fp):
    """Rotation that points the drain (pad 3) down toward the terminal."""
    best = None
    for r in (0, 90, 180, 270):
        fp.SetOrientationDegrees(r); fp.SetPosition(P(0, 0))
        y3 = [p for p in fp.Pads() if p.GetNumber() == "3"][0].GetPosition().y
        if best is None or y3 > best[0]:
            best = (y3, r)
    return best[1]


def build():
    board = b.new_board()
    fps = b.fps
    placed = set()

    def fix(ref, x, y, rot=0):
        place_center(fps[ref], x, y, rot)
        placed.add(ref)

    # connectors + power entry
    fix("J1", 7.4, H - 5.2)
    for k, x in enumerate(TERM_X):
        fix(f"J{4 + k}", x, TERM_Y)
    fix("F1", 9.6, 33.5)
    fix("C1", 12.0, 17.5)
    fix("J2", 22.0, 4.2)
    fix("J3", 78.0, 4.2)
    for ref, (x, y) in {"H1": (3.6, 3.6), "H2": (W - 3.6, 3.6), "H3": (W - 3.6, H - 3.6), "H4": (3.6, 20.0)}.items():
        fix(ref, x, y)
    # MOSFETs behind their pins
    rot = fet_rot(fps["Q1"])
    for n in range(16):
        k, c = divmod(n, 4)
        pin_x = TERM_X[k] - 7.0 + 3.5 * (c + 1)       # terminal pins 2..5
        q = fps[f"Q{n + 1}"]
        q.SetOrientationDegrees(rot)
        place_pad(q, "3", pin_x, (ROW_A if c % 2 == 0 else ROW_B) + 0.95, rot)
        placed.add(f"Q{n + 1}")
    # logic
    fix("U1", 50.0, 15.0, 90)
    fix("U3", 50.0, 27.0, 0)
    fix("U2", 30.0, 12.5, 0)
    fix("D1", 16.0, 26.3, 0)
    keepouts = [(0, 28.0, 19.0, H), (14.0, ROW_B - 4.0, W, H),     # power entry + labels/MOSFET/terminal band
                (45.0, 6.0, 55.0, 8.0)]                              # 'ADDR: A0 A1' label
    b.place_small(placed, keepouts, hints={"C6": ("U1", "28"), "C7": ("U1", "28"), "C8": ("U3", "8"),
                                           "C2": ("F1", "2"), "C3": ("F1", "2"), "C4": ("U2", "3"), "C5": ("U2", "2")})
    b.outline()

    # ---- hand-routed high-current copper (locked)
    for n in range(16):
        k, c = divmod(n, 4)
        pin = b.pad_xy(f"J{4 + k}", str(c + 2))
        d = b.pad_xy(f"Q{n + 1}", "3")
        b.track(f"OUT{n}", [d, (pin[0], d[1]), pin], 1.5)
    # J1 pin 1 -> fuse pin 1 (both fuse clips)
    j1 = b.pad_xy("J1", "1")
    f1a = [xy(p.GetPosition()) for p in fps["F1"].Pads() if p.GetNumber() == "1"]
    f1b = [xy(p.GetPosition()) for p in fps["F1"].Pads() if p.GetNumber() == "2"]
    top_a = min(f1a, key=lambda q: q[1]); bot_a = max(f1a, key=lambda q: q[1])
    b.track("+12V_IN", [j1, (j1[0], bot_a[1]), bot_a], 2.5)
    b.track("+12V_IN", [bot_a, top_a], 2.5)

    # ---- pours
    F, B = pcbnew.F_Cu, pcbnew.B_Cu
    # F.Cu: +12V_IN island around J1.1 / F1.1 (wins over GND)
    x_in = (j1[0] + b.pad_xy("J1", "2")[0]) / 2
    b.zone("+12V_IN", F, [(0.5, top_a[1] - 3.0), (x_in, top_a[1] - 3.0), (x_in, H - 0.5), (0.5, H - 0.5)], priority=2, thermal=False)
    b.zone("GND", F, b.full_rect(), priority=0)
    # B.Cu: +12V band under the terminals, a tongue up to the fuse output, GND elsewhere
    band_top = ROW_A + 2.0
    fx = max(q[0] for q in f1b) + 2.5
    b.zone("+12V", B, [(x_in + 0.8, min(q[1] for q in f1b) - 2.5), (fx, min(q[1] for q in f1b) - 2.5), (fx, band_top),
                       (W - 0.5, band_top), (W - 0.5, H - 0.5), (x_in + 0.8, H - 0.5)], priority=2, thermal=True)
    b.zone("GND", B, b.full_rect(), priority=0)
    # fuse output also on F.Cu between its clips (short, wide)
    b.track("+12V", [min(f1b, key=lambda q: q[1]), max(f1b, key=lambda q: q[1])], 2.5)
    b.save_and_dsn()


def finish():
    silk = [("AQUALIGHT DRIVER  rev A  -  12 V, 4 x RGBW", W / 2, 22.5, 1.0, pcbnew.B_SilkS),
            ("JLCJLCJLCJLC", W / 2, 25.0, 0.8, pcbnew.B_SilkS),
            ("+ 12V IN -", 6.6, 38.2, 0.9)]
    for k, x in enumerate(TERM_X):
        silk.append((f"STRIP {'ABCD'[k]}:  +  R  G  B  W", x, ROW_B - 3.3, 0.8))
    silk += [("BUS IN", 22.0, 8.9, 0.8), ("BUS OUT", 78.0, 8.9, 0.8), ("ADDR: A0 A1", 50.0, 7.0, 0.7)]
    L.finish(b, b.ses, silk)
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
