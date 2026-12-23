"""
Shared PCB build helpers (adapted from the roaster-lite scripts): netlist loading, rules,
placement, zones, outline, hand tracks, DSN export, SES import, stitching, pruning, fab outputs.

Run board scripts with KiCad's Python: /usr/bin/python3 build_<board>.py
"""
import csv
import json
import math
import os
import shutil
import subprocess
import sys
import zipfile
from collections import OrderedDict

import pcbnew

import jlc_fit

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from sexpr import parse, find, find_all  # noqa: E402

FPDIR = "/usr/share/kicad/footprints"
OX, OY = 100.0, 100.0
mm = pcbnew.FromMM
FREEROUTING = os.path.expanduser("~/.local/bin/freerouting-2.6.0.jar")
JAVA = "/usr/lib/jvm/java-25-openjdk/bin/java"

DRU = """(version 1)
(rule "neckdown"
  (condition "A.Type == 'Track'")
  (constraint track_width (min 0.15mm)))
"""


def P(x, y):
    return pcbnew.VECTOR2I(mm(OX + x), mm(OY + y))


def xy(v):
    return (v.x / 1e6 - OX, v.y / 1e6 - OY)


def short(net):
    return net.rsplit("/", 1)[-1]


class Board:
    def __init__(self, name, folder, W, H, classes, patterns, rails):
        self.name, self.W, self.H = name, W, H
        self.prj = os.path.join(HERE, "..", folder)
        self.netfile = os.path.join(self.prj, name + ".net")
        self.pcb = os.path.join(self.prj, name + ".kicad_pcb")
        self.pro = os.path.join(self.prj, name + ".kicad_pro")
        self.dsn = os.path.join(HERE, "routing", name + ".dsn")
        self.ses = os.path.join(HERE, "routing", name + ".ses")
        self.classes, self.patterns, self.rails = classes, patterns, rails
        self.box = (0.6, 0.6, W - 0.6, H - 0.6)
        tree = parse(open(self.netfile).read())
        self.comps = {}
        for c in find_all(find(tree, "components"), "comp"):
            ref = find(c, "ref")[1]
            sp = find(c, "sheetpath")
            self.comps[ref] = dict(value=find(c, "value")[1], fp=find(c, "footprint")[1],
                                   path=find(sp, "tstamps")[1] + find(c, "tstamps")[1], sheetname=find(sp, "names")[1])
        self.pin_net = {}
        for n in find_all(find(tree, "nets"), "net"):
            for node in find_all(n, "node"):
                self.pin_net[(find(node, "ref")[1], find(node, "pin")[1])] = find(n, "name")[1]

    # ------------------------------------------------------------- rules
    def write_rules(self):
        pro = json.load(open(self.pro)) if os.path.exists(self.pro) else {}
        base = {"bus_width": 12, "diff_pair_gap": 0.25, "diff_pair_via_gap": 0.25, "diff_pair_width": 0.2,
                "line_style": 0, "microvia_diameter": 0.3, "microvia_drill": 0.1,
                "pcb_color": "rgba(0, 0, 0, 0.000)", "schematic_color": "rgba(0, 0, 0, 0.000)",
                "tuning_profile": "", "wire_width": 6}
        pro["net_settings"] = {
            "classes": [dict(base, name=n, track_width=tw, clearance=cl, via_diameter=vd, via_drill=vdr,
                             priority=2147483647 if n == "Default" else i)
                        for i, (n, tw, cl, vd, vdr) in enumerate(self.classes)],
            "meta": {"version": 5}, "net_colors": None, "netclass_assignments": None,
            "netclass_patterns": [{"netclass": c, "pattern": p} for c, p in self.patterns]}
        ds = pro.setdefault("board", {}).setdefault("design_settings", {})
        ds["rules"] = {"min_clearance": 0.15, "min_track_width": 0.15, "min_via_diameter": 0.6,
                       "min_through_hole_diameter": 0.3, "min_hole_to_hole": 0.25, "min_hole_clearance": 0.15,
                       "min_copper_edge_clearance": 0.3, "min_via_annular_width": 0.13, "min_silk_clearance": 0.0,
                       "min_text_height": 0.8, "min_text_thickness": 0.12, "max_error": 0.005,
                       "allow_blind_buried_vias": False, "allow_microvias": False, "min_connection": 0.0,
                       "min_groove_width": 0.0, "min_resolved_spokes": 2, "solder_mask_to_copper_clearance": 0.0,
                       "use_height_for_length_calcs": True, "min_microvia_diameter": 0.2, "min_microvia_drill": 0.1,
                       "min_via_annulus": 0.13}
        sev = ds.setdefault("rule_severities", {})
        sev.update({"silk_overlap": "warning", "silk_over_copper": "warning", "silk_edge_clearance": "ignore",
                    "text_height": "ignore", "lib_footprint_issues": "ignore", "lib_footprint_mismatch": "ignore",
                    "courtyards_overlap": "warning", "footprint_type_mismatch": "ignore",
                    "starved_thermal": "warning", "track_width": "error"})
        json.dump(pro, open(self.pro, "w"), indent=2)
        open(os.path.join(self.prj, self.name + ".kicad_dru"), "w").write(DRU)

    # ------------------------------------------------------------- board + footprints
    def new_board(self):
        self.write_rules()
        board = pcbnew.NewBoard(self.pcb)
        board.SetCopperLayerCount(2)
        self.nets = {}
        for name in sorted(set(self.pin_net.values())):
            ni = pcbnew.NETINFO_ITEM(board, name)
            board.Add(ni)
            self.nets[name] = ni
        self.fps = {}
        for ref, c in sorted(self.comps.items()):
            if ref.startswith("#"):
                continue
            fp = load_fp(c["fp"])
            fp.SetReference(ref); fp.SetValue(c["value"]); fp.SetFPIDAsString(c["fp"])
            fp.SetPath(pcbnew.KIID_PATH(c["path"])); fp.SetSheetname(c["sheetname"])
            board.Add(fp)
            self.fps[ref] = fp
            for pad in fp.Pads():
                n = self.pin_net.get((ref, pad.GetNumber()))
                if n:
                    pad.SetNet(self.nets[n])
            fp.Reference().SetTextSize(pcbnew.VECTOR2I(mm(0.8), mm(0.8)))
            fp.Reference().SetTextThickness(mm(0.12))
        self.board = board
        return board

    def net(self, name):
        """Net by full or short name ('/Outputs/OUT3' or 'OUT3')."""
        board = getattr(self, "board", None)
        n = board.FindNet(name) if board else None
        if n:
            return n
        hits = [k for k in self.pin_net.values() if short(k) == name]
        if not hits:
            raise KeyError(name)
        return board.FindNet(hits[0])

    # ------------------------------------------------------------- placement
    def place_small(self, placed, keepouts, hints=None, gap=0.4, first=(), only=None):
        """Greedy connectivity-driven placement of the remaining parts. Refs in `first` go first, in order
        (use it for parts that must sit next to an IC: crystal, buck capacitors). `only`: place only these refs
        (call again with other keep-outs for the rest)."""
        fps, hints = self.fps, hints or {}
        obst = [rect(fps[r]) for r in placed] + keepouts
        todo = [r for r in fps if r not in placed and (only is None or r in only)]

        def targets(ref):
            res = {}
            for p in fps[ref].Pads():
                n = p.GetNetname()
                if not n or short(n) in self.rails or n.startswith("unconnected"):
                    continue
                pts = [xy(p2.GetPosition()) for r2 in placed for p2 in fps[r2].Pads() if p2.GetNetname() == n]
                if pts:
                    res[p.GetNumber()] = pts
            if not res and ref in hints:
                r2, num = hints[ref]
                q = xy(fps[r2].FindPadByNumber(num).GetPosition())
                res = {p.GetNumber(): [q] for p in fps[ref].Pads()}
            return res

        queue = [r for r in first if r in todo]
        while todo:
            ref = queue.pop(0) if queue else max(todo, key=lambda r: sum(len(v) for v in targets(r).values()))
            fp, tg = fps[ref], targets(ref)
            if tg:
                allp = [q for v in tg.values() for q in v]
                tx, ty = sum(q[0] for q in allp) / len(allp), sum(q[1] for q in allp) / len(allp)
            else:
                tx, ty = self.W / 2, self.H / 2
            best = None
            for rot in (0, 90, 180, 270):
                fp.SetOrientationDegrees(rot); fp.SetPosition(P(0, 0))
                bb = crt_box(fp)
                w, h = bb.GetWidth() / 1e6, bb.GetHeight() / 1e6
                found = None
                for ring in range(0, 240):
                    s = 0.5
                    cands = [(0, 0)] if ring == 0 else \
                        [(dx * s, dy * s) for dx in range(-ring, ring + 1) for dy in (-ring, ring)] + \
                        [(dx * s, dy * s) for dy in range(-ring + 1, ring) for dx in (-ring, ring)]
                    cands.sort(key=lambda c: c[0] ** 2 + c[1] ** 2)
                    for dx, dy in cands:
                        cx, cy = tx + dx, ty + dy
                        rc = (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)
                        if rc[0] < self.box[0] or rc[1] < self.box[1] or rc[2] > self.box[2] or rc[3] > self.box[3]:
                            continue
                        if any(overlap(rc, o, 2 * gap) for o in obst):
                            continue
                        found = (cx, cy)
                        break
                    if found:
                        break
                if not found:
                    continue
                place_center(fp, found[0], found[1], rot)
                cost = sum(min(math.hypot(xy(p.GetPosition())[0] - q[0], xy(p.GetPosition())[1] - q[1]) for q in tg[p.GetNumber()])
                           for p in fp.Pads() if p.GetNumber() in tg)
                cost += 0.3 * math.hypot(found[0] - tx, found[1] - ty)
                if best is None or cost < best[0]:
                    best = (cost, found, rot)
            if best is None:
                print("COULD NOT PLACE", ref)
            else:
                place_center(fp, best[1][0], best[1][1], best[2])
                obst.append(rect(fp))
                placed.add(ref)
            todo.remove(ref)

    # ------------------------------------------------------------- copper helpers
    def zone(self, netname, layer, pts, name=None, priority=0, clearance=0.25, thermal=True):
        board = self.board
        z = pcbnew.ZONE(board)
        z.SetNet(self.net(netname)); z.SetLayer(layer)
        z.SetZoneName(name or f"{netname}_{board.GetLayerName(layer)}")
        z.SetLocalClearance(mm(clearance)); z.SetMinThickness(mm(0.2))
        z.SetPadConnection(pcbnew.ZONE_CONNECTION_THT_THERMAL if thermal else pcbnew.ZONE_CONNECTION_FULL)
        z.SetThermalReliefGap(mm(0.3)); z.SetThermalReliefSpokeWidth(mm(0.5))
        z.SetIslandRemovalMode(pcbnew.ISLAND_REMOVAL_MODE_ALWAYS)
        z.SetAssignedPriority(priority)
        o = z.Outline(); o.NewOutline()
        for x, y in pts:
            o.Append(mm(OX + x), mm(OY + y))
        board.Add(z)
        return z

    def full_rect(self, inset=0.3):
        W, H = self.W, self.H
        return [(inset, inset), (W - inset, inset), (W - inset, H - inset), (inset, H - inset)]

    def track(self, netname, pts, width, layer=pcbnew.F_Cu, locked=True):
        for a, b in zip(pts, pts[1:]):
            t = pcbnew.PCB_TRACK(self.board)
            t.SetStart(P(*a)); t.SetEnd(P(*b)); t.SetWidth(mm(width)); t.SetLayer(layer)
            t.SetNet(self.net(netname)); t.SetLocked(locked)
            self.board.Add(t)

    def via(self, netname, x, y, d=0.8, drill=0.4, locked=True):
        v = pcbnew.PCB_VIA(self.board)
        v.SetPosition(P(x, y)); v.SetWidth(mm(d)); v.SetDrill(mm(drill))
        v.SetNet(self.net(netname)); v.SetLocked(locked)
        self.board.Add(v)

    def pad_xy(self, ref, num):
        pads = [p for p in self.fps[ref].Pads() if p.GetNumber() == num]
        return xy(pads[0].GetPosition())

    def outline(self, r=2.0):
        board, W, H = self.board, self.W, self.H

        def seg(a, b):
            s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_SEGMENT)
            s.SetStart(P(*a)); s.SetEnd(P(*b)); s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(mm(0.1)); board.Add(s)

        def arc(c, start):
            s = pcbnew.PCB_SHAPE(board); s.SetShape(pcbnew.SHAPE_T_ARC)
            s.SetCenter(P(*c)); s.SetStart(P(*start)); s.SetArcAngleAndEnd(pcbnew.EDA_ANGLE(90, pcbnew.DEGREES_T))
            s.SetLayer(pcbnew.Edge_Cuts); s.SetWidth(mm(0.1)); board.Add(s)
        seg((r, 0), (W - r, 0)); seg((W, r), (W, H - r)); seg((W - r, H), (r, H)); seg((0, H - r), (0, r))
        arc((r, r), (0, r)); arc((W - r, r), (W - r, 0)); arc((W - r, H - r), (W, H - r)); arc((r, H - r), (r, H))

    def text(self, s, x, y, size=1.2, layer=pcbnew.F_SilkS, board=None):
        board = board or self.board
        t = pcbnew.PCB_TEXT(board)
        t.SetText(s); t.SetPosition(P(x, y)); t.SetLayer(layer)
        t.SetTextSize(pcbnew.VECTOR2I(mm(size), mm(size))); t.SetTextThickness(mm(max(0.15, size * 0.15)))
        if layer == pcbnew.B_SilkS:
            t.SetMirrored(True)
        board.Add(t)

    def save_and_dsn(self):
        pcbnew.ZONE_FILLER(self.board).Fill(self.board.Zones())
        pcbnew.SaveBoard(self.pcb, self.board)
        os.makedirs(os.path.dirname(self.dsn), exist_ok=True)
        pcbnew.ExportSpecctraDSN(self.board, self.dsn)
        print("board ->", self.pcb, "| DSN:", self.dsn)

    # ------------------------------------------------------------- routing
    def autoroute(self, passes=100, dsn=None, ses=None):
        dsn, ses = dsn or self.dsn, ses or self.ses
        cmd = [JAVA, "-jar", FREEROUTING, "-de", dsn, "-do", ses, "-mp", str(passes), "-mt", "1", "--gui.enabled=false"]
        print("freerouting:", " ".join(cmd[3:]))
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=3600)
        tail = [l for l in (r.stdout + r.stderr).splitlines() if "unrouted" in l.lower() or "completed" in l.lower()]
        print("\n".join(tail[-5:]))
        return ses


# ------------------------------------------------------------------ geometry helpers
def load_fp(fpid):
    lib, name = fpid.split(":", 1)
    local = os.path.join(HERE, "..", "lib", lib + ".pretty")      # project library (tools/footprints.py)
    return pcbnew.FootprintLoad(local if os.path.isdir(local) else os.path.join(FPDIR, lib + ".pretty"), name)


def crt_box(fp):
    c = fp.GetCourtyard(pcbnew.F_CrtYd)
    return c.BBox() if c.OutlineCount() else fp.GetBoundingBox(False)


# Fallback JLCPCB rotation corrections (KiBot's JLCPCB table), used only when the EasyEDA footprint
# lookup in jlc_fit.py fails or does not fit. The fit is per part and also corrects the origin offset
# (it found the table wrong for this PCA9685 TSSOP and the HRO USB-C). Still check JLC's placement preview.
JLC_ROTATIONS = [
    (r"^SOT-223", 180), (r"^SOT-23", 180), (r"^TSOT-23", 180), (r"^SOT-89", 180),
    (r"^TSSOP-", 270), (r"^HTSSOP-", 270), (r"^SSOP-", 270), (r"^SOIC-", 270), (r"^SO-", 270),
    (r"^MSOP-", 270), (r"^VSSOP-8_3.0x3.0mm_P0.65mm", 270), (r"^VSSOP-8_", 180), (r"^QFN-", 270),
    (r"^DFN-", 270), (r"^CP_Elec_", 180), (r"^USB_C_Receptacle_HRO_TYPE-C-31-M-12", 180), (r"^ESP32-W", 270),
]


def jlc_rotation(fpname):
    import re
    for pat, rot in JLC_ROTATIONS:
        if re.match(pat, fpname):
            return rot
    return 0


def place_center(fp, x, y, rot):
    fp.SetOrientationDegrees(rot)
    fp.SetPosition(P(0, 0))
    c = crt_box(fp).GetCenter()
    fp.SetPosition(pcbnew.VECTOR2I(mm(OX + x) - (c.x - mm(OX)), mm(OY + y) - (c.y - mm(OY))))


def place_pad(fp, num, x, y, rot):
    """Place so that pad `num` lands at (x, y)."""
    fp.SetOrientationDegrees(rot)
    fp.SetPosition(P(0, 0))
    p = [q for q in fp.Pads() if q.GetNumber() == num][0].GetPosition()
    fp.SetPosition(pcbnew.VECTOR2I(mm(OX + x) - (p.x - mm(OX)), mm(OY + y) - (p.y - mm(OY))))


def rect(fp):
    bb = crt_box(fp)
    return (bb.GetLeft() / 1e6 - OX, bb.GetTop() / 1e6 - OY, bb.GetRight() / 1e6 - OX, bb.GetBottom() / 1e6 - OY)


def overlap(a, b, g=0.0):
    return not (a[2] + g <= b[0] or b[2] + g <= a[0] or a[3] + g <= b[1] or b[3] + g <= a[1])


# ------------------------------------------------------------------ finishing
def load(path):
    """LoadBoard + GetDrawings() right away (otherwise SWIG hands back untyped footprint proxies)."""
    board = pcbnew.LoadBoard(path)
    board.GetDrawings()
    list(board.GetFootprints())
    return board


def sync_fields(board, netfile, fields=("MPN", "Manufacturer", "Description", "LCSC", "Buy")):
    tree = parse(open(netfile).read())
    for c in find_all(find(tree, "components"), "comp"):
        fp = board.FindFootprintByReference(find(c, "ref")[1])
        if fp is None:
            continue
        flds = find(c, "fields")
        for f in find_all(flds, "field") if flds else []:
            name = find(f, "name")[1] if find(f, "name") else f[1][1]
            val = f[-1] if isinstance(f[-1], str) else ""
            if name in fields:
                fp.SetField(name, val)
                fld = fp.GetField(name)
                if fld:
                    fld.SetVisible(False)

        def flag(n):
            return any(isinstance(p, list) and p and p[0] == "property" and find(p, "name") and
                       find(p, "name")[1] == n for p in c)
        fp.SetExcludedFromBOM(flag("exclude_from_bom"))
        fp.SetDNP(flag("dnp"))


def stitch(board, W, H, net="GND", pitch=4.0, d=0.6, drill=0.3, pads=None):
    """Stitching vias wherever both pours of `net` have room."""
    gnd = board.FindNet(net)
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    zf = [board.GetArea(i) for i in range(board.GetAreaCount()) if board.GetArea(i).GetNetname() == net]
    by_layer = {}
    for z in zf:
        by_layer.setdefault(z.GetLayer(), []).append(z.GetFilledPolysList(z.GetLayer()))
    if len(by_layer) < 2:
        return 0
    layers = list(by_layer)
    pads = pads if pads is not None else [p for fp in board.GetFootprints() for p in fp.Pads()]
    holes = [p.GetPosition() for p in pads] + \
            [t.GetPosition() for t in board.GetTracks() if t.Type() == pcbnew.PCB_VIA_T]
    r = d / 2 + 0.35
    n = 0
    y = 2.0
    while y < H - 1.5:
        x = 2.0
        while x < W - 1.5:
            pts = [P(x + dx, y + dy) for dx, dy in ((0, 0), (r, 0), (-r, 0), (0, r), (0, -r),
                                                     (r * .7, r * .7), (-r * .7, r * .7), (r * .7, -r * .7), (-r * .7, -r * .7))]
            c = P(x, y)
            ok = all((h.x - c.x) ** 2 + (h.y - c.y) ** 2 > mm(1.6) ** 2 for h in holes)
            ok = ok and all(any(all(pl.Contains(pcbnew.VECTOR2I(p)) for p in pts) for pl in by_layer[L]) for L in layers)
            if ok:
                v = pcbnew.PCB_VIA(board); v.SetPosition(c); v.SetWidth(mm(d)); v.SetDrill(mm(drill))
                v.SetNet(gnd); board.Add(v); n += 1
            x += pitch
        y += pitch
    # every pour island gets at least one via to the other layer
    vias = [t.GetPosition() for t in board.GetTracks() if t.Type() == pcbnew.PCB_VIA_T and t.GetNetname() == net]
    for L in layers:
        others = [pl for L2 in layers if L2 != L for pl in by_layer[L2]]
        for pl in by_layer[L]:
            for k in range(pl.OutlineCount()):
                ol = pl.Outline(k)
                if any(ol.PointInside(v) for v in vias):
                    continue
                bb = ol.BBox()
                done = False
                yy = bb.GetTop() + mm(0.5)
                while yy < bb.GetBottom() and not done:
                    xx = bb.GetLeft() + mm(0.5)
                    while xx < bb.GetRight() and not done:
                        c = pcbnew.VECTOR2I(int(xx), int(yy))
                        ring = [pcbnew.VECTOR2I(int(xx + dx * mm(d / 2 + 0.05)), int(yy + dy * mm(d / 2 + 0.05)))
                                for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))]
                        if all(ol.PointInside(q) for q in ring) and any(all(o.Contains(q) for q in ring) for o in others) and \
                                all((h.x - c.x) ** 2 + (h.y - c.y) ** 2 > mm(0.95) ** 2 for h in holes + vias):
                            v = pcbnew.PCB_VIA(board); v.SetPosition(c); v.SetWidth(mm(d)); v.SetDrill(mm(drill))
                            v.SetNet(gnd); board.Add(v); vias.append(c); n += 1; done = True
                        xx += mm(0.25)
                    yy += mm(0.25)
    return n


def prune(board, pads):
    """Remove autorouter leftovers: zero-length tracks, single-layer non-zone vias and dangling stubs.
    `pads` must be collected BEFORE any board.Remove(): afterwards SWIG returns untyped proxies."""
    for t in list(board.GetTracks()):
        if t.Type() != pcbnew.PCB_VIA_T and t.GetStart() == t.GetEnd():
            board.Remove(t)
    zone_nets = {board.GetArea(i).GetNetCode() for i in range(board.GetAreaCount())}
    for _ in range(10):
        items = list(board.GetTracks())
        tracks = [t for t in items if t.Type() != pcbnew.PCB_VIA_T]
        vias = [t for t in items if t.Type() == pcbnew.PCB_VIA_T]
        removed = 0
        gone = set()

        def near(q, p, r):
            return (q.x - p.x) ** 2 + (q.y - p.y) ** 2 <= r * r
        for v in vias:
            if v.GetNetCode() in zone_nets or v.IsLocked():
                continue
            p, r = v.GetPosition(), v.GetWidth(pcbnew.F_Cu) / 2
            layers = {t.GetLayer() for t in tracks if t.GetNetCode() == v.GetNetCode()
                      and (near(t.GetStart(), p, r) or near(t.GetEnd(), p, r))}
            if len(layers) < 2 and not any(pd.GetNetCode() == v.GetNetCode() and pd.HitTest(p) for pd in pads):
                gone.add(id(v)); board.Remove(v); removed += 1
        vias = [v for v in vias if id(v) not in gone]
        for t in tracks:
            if id(t) in gone or t.IsLocked() or t.GetNetCode() in zone_nets:
                continue
            for e in (t.GetStart(), t.GetEnd()):
                hit = any(pd.GetNetCode() == t.GetNetCode() and pd.IsOnLayer(t.GetLayer()) and pd.HitTest(e) for pd in pads) or \
                    any(v.GetNetCode() == t.GetNetCode() and near(e, v.GetPosition(), v.GetWidth(pcbnew.F_Cu) / 2) for v in vias) or \
                    any(o is not t and o.GetNetCode() == t.GetNetCode() and o.GetLayer() == t.GetLayer() and
                        id(o) not in gone and
                        (near(e, o.GetStart(), t.GetWidth() / 2) or near(e, o.GetEnd(), t.GetWidth() / 2) or o.HitTest(e))
                        for o in tracks)
                if not hit:
                    gone.add(id(t)); board.Remove(t); removed += 1
                    break
        if not removed:
            return


def _box(bb, grow=0.0):
    g = mm(grow)
    return (bb.GetLeft() - g, bb.GetTop() - g, bb.GetRight() + g, bb.GetBottom() + g)


def _hit(a, others):
    return any(a[0] < o[2] and a[2] > o[0] and a[1] < o[3] and a[3] > o[1] for o in others)


def tidy_silk(board, W, H):
    """Move reference designators that overlap pads, other silkscreen or the board edge to a free spot
    next to their part (above, below, left, right); shrink to 0.8 mm, or hide them, when no spot is free.
    Returns (moved, hidden) reference lists."""
    obst = []
    for fp in board.GetFootprints():
        for p in fp.Pads():
            if p.IsOnLayer(pcbnew.F_Cu) or p.IsOnLayer(pcbnew.F_Mask):
                obst.append(_box(p.GetBoundingBox(), 0.15))
        for g in fp.GraphicalItems():
            if g.GetLayer() == pcbnew.F_SilkS and not isinstance(g, pcbnew.PCB_TEXT):
                obst.append(_box(g.GetBoundingBox(), 0.1))
        if fp.Value().IsVisible() and fp.Value().GetLayer() == pcbnew.F_SilkS:
            obst.append(_box(fp.Value().GetBoundingBox(), 0.1))
    edge = (mm(OX + 0.4), mm(OY + 0.4), mm(OX + W - 0.4), mm(OY + H - 0.4))
    inside = lambda r: r[0] >= edge[0] and r[1] >= edge[1] and r[2] <= edge[2] and r[3] <= edge[3]
    # board labels first: nudge a label off pads / part outlines (small steps, vertical first)
    for d in board.GetDrawings():
        if d.GetLayer() != pcbnew.F_SilkS:
            continue
        if isinstance(d, pcbnew.PCB_TEXT):
            p0 = d.GetPosition()
            for dx, dy in [(0, 0)] + [(0, k * s) for k in (0.5, 1.0, 1.5, 2.0, 2.5) for s in (1, -1)] + \
                          [(k * s, 0) for k in (1.0, 2.0, 3.0) for s in (1, -1)]:
                d.SetPosition(pcbnew.VECTOR2I(p0.x + mm(dx), p0.y + mm(dy)))
                r = _box(d.GetBoundingBox(), 0.05)
                if inside(r) and not _hit(r, obst):
                    break
            else:
                d.SetPosition(p0)
        obst.append(_box(d.GetBoundingBox(), 0.1))
    moved, hidden = [], []
    fps = sorted(board.GetFootprints(), key=lambda f: -f.GetBoundingBox().GetArea())
    for fp in fps:
        ref = fp.Reference()
        if ref.GetLayer() != pcbnew.F_SilkS or fp.GetReference().startswith(("H", "#")):
            continue
        ref.SetVisible(True)
        cur = _box(ref.GetBoundingBox(), 0.05)
        if inside(cur) and not _hit(cur, obst):
            obst.append(cur)
            continue
        cb = crt_box(fp)
        cx, cy = (cb.GetLeft() + cb.GetRight()) / 2, (cb.GetTop() + cb.GetBottom()) / 2
        done = False
        for size in (1.0, 0.8):
            ref.SetTextSize(pcbnew.VECTOR2I(mm(size), mm(size))); ref.SetTextThickness(mm(0.15 if size >= 1 else 0.12))
            cands = []
            for k in (0.75, 1.9, 3.1):
                d = mm(size * k)
                cands += [(0, (cx, cb.GetTop() - d)), (0, (cx, cb.GetBottom() + d)),
                          (90, (cb.GetLeft() - d, cy)), (90, (cb.GetRight() + d, cy)),
                          (0, (cb.GetLeft(), cb.GetTop() - d)), (0, (cb.GetRight(), cb.GetTop() - d)),
                          (0, (cb.GetLeft(), cb.GetBottom() + d)), (0, (cb.GetRight(), cb.GetBottom() + d))]
            for angle, (px, py) in cands:
                ref.SetTextAngleDegrees(angle)
                ref.SetPosition(pcbnew.VECTOR2I(int(px), int(py)))
                r = _box(ref.GetBoundingBox(), 0.05)
                if inside(r) and not _hit(r, obst):
                    obst.append(r); moved.append(fp.GetReference()); done = True
                    break
            if done:
                break
        if not done:
            ref.SetVisible(False); hidden.append(fp.GetReference())
    return moved, hidden


def finish(b, ses, silk=(), extra=None):
    """Import SES, stitch, prune, silkscreen, fields, fab origin, fill. `extra(board)` runs before the fill."""
    # SES import in a child process: after ImportSpecctraSES the SWIG wrappers of a later
    # LoadBoard in the same process come back untyped, so start from a clean interpreter.
    code = ("import pcbnew,sys; b=pcbnew.LoadBoard(sys.argv[1]); "
            "ok=pcbnew.ImportSpecctraSES(b, sys.argv[2]); pcbnew.SaveBoard(sys.argv[1], b); sys.exit(0 if ok else 3)")
    r = subprocess.run(["/usr/bin/python3", "-c", code, b.pcb, ses], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if r.returncode != 0:
        raise SystemExit("SES import failed")
    board = load(b.pcb)
    b.board = board
    pads = [p for fp in board.GetFootprints() for p in fp.Pads()]
    sync_fields(board, b.netfile)
    for args in silk:
        b.text(*args)
    moved, hidden = tidy_silk(board, b.W, b.H)
    print(f"silkscreen: moved {len(moved)} references, hid {len(hidden)}: {' '.join(hidden)}")
    print("stitching vias:", stitch(board, b.W, b.H, pads=pads))
    prune(board, pads)
    if extra:
        extra(board)
    ds = board.GetDesignSettings()
    ds.SetAuxOrigin(P(0, b.H)); ds.SetGridOrigin(P(0, b.H))
    pcbnew.ZONE_FILLER(board).Fill(board.Zones())
    pcbnew.SaveBoard(b.pcb, board)
    print("finished:", b.pcb)


def drc(b):
    rep = os.path.join(b.prj, "drc-report.txt")
    subprocess.run(["kicad-cli", "pcb", "drc", "--severity-all", "--schematic-parity", "-o", rep, b.pcb],
                   check=False, stdout=subprocess.DEVNULL)
    txt = open(rep).read()
    summary = [l for l in txt.splitlines() if l.startswith(" **") or "Found" in l]
    print("\n".join(summary))
    return txt


# ------------------------------------------------------------------ fab outputs
def run(*args):
    subprocess.run(["kicad-cli", *args], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def fab(b, renders=True, images_dir=None):
    """Gerbers + drill zip, JLCPCB BOM + CPL (SMD, top), hand-solder list, 3D renders."""
    FAB = os.path.join(b.prj, "fab")
    GER = os.path.join(FAB, "gerbers")
    shutil.rmtree(FAB, ignore_errors=True)
    os.makedirs(GER)
    run("pcb", "export", "gerbers", "--layers", "F.Cu,B.Cu,F.Paste,F.SilkS,B.SilkS,F.Mask,B.Mask,Edge.Cuts",
        "--subtract-soldermask", "--use-drill-file-origin", "-o", GER + "/", b.pcb)
    run("pcb", "export", "drill", "--format", "excellon", "--excellon-units", "mm",
        "--drill-origin", "plot", "--excellon-separate-th", "-o", GER + "/", b.pcb)
    with zipfile.ZipFile(os.path.join(FAB, b.name + "-gerbers.zip"), "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(GER)):
            z.write(os.path.join(GER, f), f)

    board = load(b.pcb)
    org = board.GetDesignSettings().GetAuxOrigin()
    cpl, bom, hand, cpl_log = [], OrderedDict(), OrderedDict(), []
    names = jlc_fit.pin_names(b.netfile)
    key = lambda f: (f.GetReference().rstrip("0123456789"), int("0" + "".join(c for c in f.GetReference() if c.isdigit())))
    for fp in sorted(board.GetFootprints(), key=key):
        ref = fp.GetReference()
        if fp.IsExcludedFromBOM() or ref.startswith(("H", "TP", "JP", "#")) or fp.IsDNP():
            continue
        get = lambda n: fp.GetFieldText(n) if fp.HasField(n) else ""
        fpname = fp.GetFPID().GetLibItemName().wx_str()
        tht = not any(p.GetAttribute() == pcbnew.PAD_ATTRIB_SMD for p in fp.Pads())
        if tht or get("LCSC") == "":
            hand.setdefault((fp.GetValue(), fpname, get("MPN"), get("Buy")), []).append(ref)
            continue
        pos = fp.GetPosition()
        x, y = (pos.x - org.x) / 1e6, (pos.y - org.y) / 1e6
        corr, how = jlc_rotation(fpname), "table"
        try:
            _, epads, enames = jlc_fit.easyeda(get("LCSC"))
            f = jlc_fit.fit(jlc_fit.kicad_pads(fp), epads, names.get(ref), enames)
        except Exception as e:  # offline: fall back to the table
            f, how = None, f"table (EasyEDA lookup failed: {e})"
        if jlc_fit.good(f):
            corr, how = f[1], f"EasyEDA fit by {f[3]}, pad error {f[0]:.2f} mm"
            dx, dy = jlc_fit.to_board(f[2], fp.GetOrientationDegrees())
            x, y = x + dx, y + dy
        elif f:
            how = f"table (EasyEDA fit not clear: {f[0]:.2f} / {f[4]:.2f} mm)"
        rot_out = (fp.GetOrientationDegrees() + corr) % 360
        cpl.append([ref, f"{x:.3f}mm", f"{-y:.3f}mm", "Top", f"{rot_out:.0f}"])
        cpl_log.append(f"{ref:<5} {get('LCSC'):<10} rot {rot_out:>3.0f}  {how}")
        bom.setdefault((fp.GetValue(), fpname, get("LCSC")), []).append(ref)
    with open(os.path.join(FAB, b.name + "-cpl-jlcpcb.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(["Designator", "Mid X", "Mid Y", "Layer", "Rotation"]); w.writerows(cpl)
    # assembly drawing for hand-soldering: every reference (F.Fab) + part outlines, top side
    run("pcb", "export", "pdf", "--layers", "F.Fab,F.SilkS,Edge.Cuts", "--include-border-title",
        "-o", os.path.join(FAB, b.name + "-assembly-top.pdf"), b.pcb)
    with open(os.path.join(b.prj, "cpl-check.txt"), "w") as f:
        f.write("JLC placement: rotation source per part (tools/jlc_fit.py)\n" + "\n".join(cpl_log) + "\n")
    with open(os.path.join(FAB, b.name + "-bom-jlcpcb.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(["Comment", "Designator", "Footprint", "LCSC Part #"])
        for (val, fpn, lcsc), refs in bom.items():
            w.writerow([val, ",".join(refs), fpn, lcsc])
    with open(os.path.join(FAB, b.name + "-hand-solder.csv"), "w", newline="") as f:
        w = csv.writer(f); w.writerow(["Designator", "Qty", "Value", "Footprint", "Part", "Buy"])
        for (val, fpn, mpn, buy), refs in hand.items():
            w.writerow([",".join(refs), len(refs), val, fpn, mpn, buy])
    print("fab ->", os.path.abspath(FAB), "| SMD parts:", len(cpl), "| BOM lines:", len(bom),
          "| hand-solder:", sum(len(v) for v in hand.values()))
    if renders:
        img = images_dir or os.path.join(HERE, "..", "images")
        os.makedirs(img, exist_ok=True)
        short_name = b.name.replace("aqualight-", "")
        for side, extra in (("top", []), ("bottom", ["--side", "bottom"]),
                            ("iso", ["--rotate", "-35,0,25", "--perspective"])):
            out = os.path.join(img, f"{short_name}-3d-{side}.png")
            run("pcb", "render", "-o", out, "--width", "1600", "--height", "1100", "--quality", "high",
                "--background", "opaque", "--floor", *extra, b.pcb)
        run("pcb", "export", "svg", "--layers", "F.Cu,B.Cu,Edge.Cuts", "--mode-single", "--fit-page-to-board",
            "--exclude-drawing-sheet", "-o", os.path.join(img, f"{short_name}-copper.svg"), b.pcb)
        print("renders ->", os.path.abspath(img))
