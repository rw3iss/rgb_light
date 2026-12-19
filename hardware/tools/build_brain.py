"""
Brain PCB (64 x 58 mm, 2 layers): ESP32-C3 module with the antenna on the top edge, connectors
on the bottom/right edges, GND pours both sides, autorouted.

Run with KiCad's Python:  /usr/bin/python3 build_brain.py [--no-route] [--finish-only] [--fab]
"""
import sys

import pcbnew

import pcblib as L
from pcblib import P, place_center

W, H = 64.0, 58.0
CLASSES = [("Default", 0.25, 0.2, 0.6, 0.3), ("Power", 0.5, 0.2, 0.8, 0.4)]
PATTERNS = [("Power", p) for p in ("GND", "+3V3", "+5V", "VBUS", "+12V_BUS", "*+12V_IN", "*VIN", "*VIN_F",
                                   "*+5V_BUCK", "*BUCK_SW")]
RAILS = {"GND", "+3V3", "+5V", "VBUS"}

b = L.Board("aqualight-brain", "brain", W, H, CLASSES, PATTERNS, RAILS)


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
    fix("U3", 32.0, 13.2)                          # antenna on the top edge
    fix("J1", 6.4, H - 4.7)
    fps["J2"].SetOrientationDegrees(0); fps["J2"].SetPosition(P(19.5, H - 3.1)); placed.add("J2")
    fix("J5", 41.5, H - 4.2)
    fix("J3", W - 4.0, 17.0, 90)
    fix("J4", W - 4.0, 37.0, 90)
    fix("BT1", 15.5, 38.0)
    fix("J6", 4.6, 15.0)
    fix("U2", 11.8, 10.0, 0)
    fix("SW1", 30.0, 31.5); fix("SW2", 38.0, 31.5)
    # 5 V buck: tight loops (input cap at VIN/GND, inductor at SW, output caps at the inductor), far from the antenna
    fix("U1", 47.1, 45.8, -90)
    fix("C2", 43.6, 46.1, -90)
    fix("F1", 47.1, 39.7, -90)
    fix("L1", 51.3, 46.0, -90)                    # SW pad up toward U1 SW, 5 V pad down to the caps
    fix("C3", 47.6, 49.0, 180)                     # BST cap under the BST / SW pins
    fix("C5", 54.7, 48.0, 90); fix("C4", 54.7, 51.6, 90)   # output caps at the inductor 5 V pad
    # RTC: crystal right next to OSCI / OSCO
    fix("U4", 50.9, 24.3, 0)
    for ref, (x, y) in {"H1": (3.6, 3.6), "H2": (W - 3.6, 3.6), "H3": (W - 3.6, H - 3.6), "H4": (3.6, 25.0)}.items():
        fix(ref, x, y)
    keepouts = [(16.5, 0.0, 47.5, 7.5)]              # antenna
    b.place_small(placed, keepouts, hints={"C9": ("U3", "1"), "C10": ("U3", "1"), "C13": ("U4", "8"),
                                           "C12": ("J2", "A4"), "C6": ("U2", "3"), "C7": ("U2", "2"), "C8": ("U2", "2")},
                  first=("C1", "Y1", "C18", "C13"))
    b.outline()
    # tie the module's exposed pad to its GND pin on F.Cu
    b.zone("GND", pcbnew.F_Cu, b.full_rect())
    b.zone("GND", pcbnew.B_Cu, b.full_rect())
    # antenna keep-out: no copper on either layer under/near the antenna
    for layer in (pcbnew.F_Cu, pcbnew.B_Cu):
        z = pcbnew.ZONE(b.board)
        z.SetIsRuleArea(True); z.SetDoNotAllowTracks(True); z.SetDoNotAllowVias(True)
        z.SetDoNotAllowZoneFills(True); z.SetDoNotAllowPads(False); z.SetDoNotAllowFootprints(False)
        z.SetLayer(layer)
        o = z.Outline(); o.NewOutline()
        for x, y in [(17.0, 0.0), (47.0, 0.0), (47.0, 6.6), (17.0, 6.6)]:
            o.Append(pcbnew.FromMM(L.OX + x), pcbnew.FromMM(L.OY + y))
        b.board.Add(z)
    b.save_and_dsn()


def finish():
    silk = [("AQUALIGHT BRAIN  rev A", W / 2, 47.0, 1.0, pcbnew.B_SilkS),
            ("JLCJLCJLCJLC", W / 2, 49.5, 0.8, pcbnew.B_SilkS),
            ("BUS", W - 4.0, 27.3, 0.8), ("PANEL", 41.5, H - 8.6, 0.8), ("12V", 6.4, H - 10.0, 0.8),
            ("RST", 30.0, 27.6, 0.7), ("BOOT", 38.0, 27.6, 0.7), ("ANTENNA - KEEP CLEAR", 32.0, 1.6, 0.8)]
    def solid_gnd(board):
        for ref in ("J2", "J3", "J4"):
            for pad in board.FindFootprintByReference(ref).Pads():
                if pad.GetNetname() == "GND":
                    pad.SetLocalZoneConnection(pcbnew.ZONE_CONNECTION_FULL)
    L.finish(b, b.ses, silk, extra=solid_gnd)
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
