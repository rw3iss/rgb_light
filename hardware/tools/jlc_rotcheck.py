"""
Report how each JLC-placed part maps onto JLC's own footprint (see jlc_fit.py), next to the fallback
rotation table, so differences are visible. The fab step (pcblib.fab) already uses the fit.

Run with KiCad's Python:  /usr/bin/python3 jlc_rotcheck.py [driver] [brain]
Exit code 1 when a part has no usable fit (check it by hand in JLC's placement preview).
"""
import os
import sys

import pcbnew

import jlc_fit
from pcblib import jlc_rotation

HERE = os.path.dirname(os.path.abspath(__file__))


def check(board_dir):
    name = "aqualight-" + board_dir
    root = os.path.join(HERE, "..", board_dir)
    board = pcbnew.LoadBoard(os.path.join(root, name + ".kicad_pcb"))
    board.GetDrawings()
    names = jlc_fit.pin_names(os.path.join(root, name + ".net"))
    bad = 0
    for fp in sorted(board.GetFootprints(), key=lambda f: f.GetReference()):
        lcsc = fp.GetFieldText("LCSC") if fp.HasField("LCSC") else ""
        if not lcsc or fp.IsDNP():
            continue
        fpname = fp.GetFPID().GetLibItemName().wx_str()
        title, ep, en = jlc_fit.easyeda(lcsc)
        f = jlc_fit.fit(jlc_fit.kicad_pads(fp), ep, names.get(fp.GetReference()), en)
        table = jlc_rotation(fpname)
        if not jlc_fit.good(f):
            bad += 1
            print(f"  ??? {fp.GetReference():<5} {lcsc:<10} no fit ({title})")
            continue
        err, c, off, by, nxt = f
        note = "" if c == table else f"   <- table says {table}"
        print(f"  {fp.GetReference():<5} {lcsc:<10} corr {c:>3}  by {by:<6} pad err {err:.2f} (next {nxt:.1f})  "
              f"origin ({off[0]:+.2f}, {off[1]:+.2f}) mm  {title}{note}")
    return bad


if __name__ == "__main__":
    total = sum(check(b) for b in (sys.argv[1:] or ["driver", "brain"]))
    print("parts without a fit:", total)
    sys.exit(1 if total else 0)
