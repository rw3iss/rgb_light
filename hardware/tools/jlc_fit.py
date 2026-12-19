"""
Fit JLC's own footprint (EasyEDA library, by LCSC code) onto a KiCad footprint.

JLC places each part with its EasyEDA footprint, so the CPL rotation and position must describe
that footprint, not the KiCad one. `fit()` finds the rotation c and origin offset so that
rot(EasyEDA pads, c) + offset == KiCad pads (footprint at orientation 0).

Pads are paired by pin NAME when both sides name every pin (LEDs and diodes number their pads
differently in the two libraries: KiCad LED pad 1 = K, EasyEDA LED pad 1 = A), otherwise by pad
number. Pad numbers with several pads (exposed pads, SOT-223 tab, tact-switch pairs) are compared
by their centroid, or skipped when the two libraries split them differently.

Footprints are cached in tools/.easyeda-cache/ (not in git).
"""
import json
import math
import os
import re
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(HERE, ".easyeda-cache")
API = "https://easyeda.com/api/products/{}/components?version=6.4.19.5"
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36"
U = 0.254  # EasyEDA unit (10 mil) in mm

# EasyEDA pad numbers -> KiCad pad number, where the libraries number a part differently.
ALIASES = {
    # XKB TS-1187A tact switch: KiCad "1" = pads 1+2 (connected), "2" = pads 3+4.
    "C318884": {"1": "1", "2": "1", "3": "2", "4": "2"},
}


def easyeda(lcsc):
    """(title, pads {num: [(x, y)]}, names {num: pin name}) in mm, relative to the EasyEDA origin, y down."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, lcsc + ".json")
    if not os.path.exists(path):
        req = urllib.request.Request(API.format(lcsc), headers={"User-Agent": UA, "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
        json.loads(data)  # only cache valid JSON
        with open(path, "wb") as f:
            f.write(data)
    res = json.load(open(path))["result"]
    ds = res["packageDetail"]["dataStr"]
    ox, oy = float(ds["head"]["x"]), float(ds["head"]["y"])
    alias = ALIASES.get(lcsc, {})
    pads = {}
    for s in ds["shape"]:
        if s.startswith("PAD~"):
            f = s.split("~")
            pads.setdefault(alias.get(f[8], f[8]), []).append(((float(f[2]) - ox) * U, (float(f[3]) - oy) * U))
    names = {}
    for s in res.get("dataStr", {}).get("shape", []):
        if s.startswith("P~"):
            parts = s.split("^^")
            num = parts[0].split("~")[3]
            if len(parts) > 3 and len(parts[3].split("~")) > 4:
                names[num] = parts[3].split("~")[4]
    return res["packageDetail"]["title"], pads, names


def pin_names(netfile):
    """{ref: {pad number: pin name}} from a KiCad netlist (pinfunction "K_1" -> "K")."""
    out = {}
    txt = open(netfile).read()
    for ref, pin, fn in re.findall(r'\(ref "([^"]+)"\)\s*\(pin "([^"]+)"\)\s*\(pinfunction "([^"]*)"\)', txt):
        out.setdefault(ref, {})[pin] = re.sub(r"_" + re.escape(pin) + r"$", "", fn)
    return out


def rot(pt, deg):
    """Rotate counter-clockwise as seen on screen (y down)."""
    a = math.radians(deg)
    x, y = pt
    return (x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a))


def _centroid(pts):
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def fit(kpads, epads, knames=None, enames=None):
    """kpads {num: [(x, y)]} KiCad pads at orientation 0, relative to the footprint origin.
    Returns (max pad error mm, rotation c, (offset x, y) mm, paired-by, next-best error mm) or None."""
    pairs_by, keys = "number", None
    ku = {n: v[0] for n, v in kpads.items() if len(v) == 1}
    if knames and enames:
        kn = {knames.get(n, "").upper(): n for n in ku if knames.get(n)}
        en = {enames[n].upper(): n for n in epads if n in enames and len(epads[n]) == 1}
        if kn and len(kn) == len(ku) and len(set(knames[n].upper() for n in ku)) == len(ku) and set(kn) <= set(en):
            keys = [(kn[nm], en[nm]) for nm in kn]
            pairs_by = "name"
    if keys is None:
        keys = [(n, n) for n in kpads if n in epads and (len(kpads[n]) == len(epads[n]))]
    if len(keys) < 2:
        return None
    fits = []
    for c in (0, 90, 180, 270):
        pairs = [(_centroid(kpads[k]), _centroid([rot(q, c) for q in epads[e]])) for k, e in keys]
        off = (sum(a[0] - b[0] for a, b in pairs) / len(pairs), sum(a[1] - b[1] for a, b in pairs) / len(pairs))
        err = max(math.hypot(a[0] - b[0] - off[0], a[1] - b[1] - off[1]) for a, b in pairs)
        fits.append((err, c, off))
    fits.sort(key=lambda f: f[0])
    err, c, off = fits[0]
    return err, c, off, pairs_by, fits[1][0]


def good(f):
    """A fit is usable when it is close (pad error < 0.5 mm: the libraries differ a little in lead
    length) and clearly better than the next rotation (so the rotation is not a guess)."""
    return bool(f) and f[0] < 0.5 and f[4] > 2 * f[0] + 0.5


def kicad_pads(fp):
    """Pad centers of a pcbnew footprint relative to its origin, at orientation 0 (y down)."""
    a = math.radians(fp.GetOrientationDegrees())
    o = fp.GetPosition()
    pads = {}
    for p in fp.Pads():
        if not p.GetNumber():
            continue
        dx, dy = (p.GetPosition().x - o.x) / 1e6, (p.GetPosition().y - o.y) / 1e6
        pads.setdefault(p.GetNumber(), []).append((dx * math.cos(a) - dy * math.sin(a),
                                                   dx * math.sin(a) + dy * math.cos(a)))
    return pads


def to_board(off, orientation_deg):
    """Footprint-frame offset -> board-frame offset (mm, y down) for a footprint at this orientation."""
    return rot(off, orientation_deg)
