#!/usr/bin/env python3
"""Render every AquaLight hood image, cut sheet and the button cap with the OpenSCAD CLI.

Usage:  python3 render.py              # everything (rev 2 hood + rib-frame hood + control module)
        python3 render.py section end  # only some views
        python3 render.py rib          # only the rib-frame hood and the control module (rib-* views)
        python3 render.py rib-section  # one rib-frame view
        python3 render.py --length "46 3/8"   # one rib-frame hood at any length (outer end face to outer end face):
                                              # images, cut sheet, breakout STL/Blender/GLB and a dimension sheet in
                                              # ../rib/build/<length>in/ (inches: 46.375, "46 3/8", 46-3/8; or 1178mm)
        python3 render.py flat         # the FLAT hood (hood_flat.scad) and its module (topbox_flat.scad): flat-* views, ../flat/images/
        python3 render.py --length "46 3/8" --flat   # one flat hood at any length: ../flat/build/<length>in/

Writes PNGs to ../images/ (rib-frame: ../rib/images/), SVG/DXF cut sheets and STLs to ./out/.
Needs: openscad (2021.01+), ImageMagick `magick` (trim, captions), rsvg-convert (SVG -> PNG).
"""
import os, re, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "images")
OUT = os.path.join(HERE, "out")
SCAD = os.path.join(HERE, "hood.scad")
RIB_SCAD = os.path.join(HERE, "hood_rib.scad")
BOX_SCAD = os.path.join(HERE, "topbox.scad")
RIB_IMG = os.path.join(HERE, "..", "rib", "images")
FLAT_SCAD = os.path.join(HERE, "hood_flat.scad")
FBOX_SCAD = os.path.join(HERE, "topbox_flat.scad")
FLAT_IMG = os.path.join(HERE, "..", "flat", "images")
if not os.environ.get("DISPLAY") and os.path.exists("/tmp/.X11-unix/X0"):   # OpenSCAD PNG export needs an X display
    os.environ["DISPLAY"] = ":0"
    import glob
    xa = glob.glob(f"/run/user/{os.getuid()}/xauth_*")
    if xa and not os.environ.get("XAUTHORITY"):
        os.environ["XAUTHORITY"] = xa[0]
IN = 25.4
W = 6.0 * IN
H = 3.0 * IN
BG = "#f8f8f8"


def run(out, view, L, camera, size=(1600, 1000), ortho=False, fit=False, extra=(), scad=None):
    scad = scad or SCAD
    var = "tb_view" if scad == BOX_SCAD else "tf_view" if scad == FBOX_SCAD else "view"
    cmd = ["openscad", "-o", out, f"--imgsize={size[0]},{size[1]}", "--colorscheme=Tomorrow",
           f"--camera={','.join(str(round(c, 2)) for c in camera)}",
           *(["--viewall", "--autocenter"] if fit else []),
           "-D", f'{var}="{view}"', *(["-D", f"L_in={L}"] if L else []), *extra]
    if ortho:
        cmd.append("--projection=o")
    cmd.append(scad)
    for _ in range(3):   # the GL context sometimes fails (X BadAlloc): retry
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(out):
            break
        time.sleep(2)
    if r.returncode != 0 or not os.path.exists(out):
        print(r.stdout, r.stderr)
        raise SystemExit(f"render failed: {out}")
    for line in (r.stdout + r.stderr).splitlines():
        if "WARNING" in line or "ERROR" in line:
            print("  ", line)
    if out.endswith(".png") and shutil.which("magick"):   # crop the empty margin, pad back to the frame size
        subprocess.run(["magick", out, "-fuzz", "3%", "-trim", "+repage", "-resize", f"{size[0] - 60}x{size[1] - 60}",
                        "-gravity", "center", "-background", BG, "-extent", f"{size[0]}x{size[1]}", out], check=True)
    print("wrote", os.path.relpath(out, HERE))


def title(png, text):
    """Add a caption bar (skipped if ImageMagick is missing)."""
    if not shutil.which("magick"):
        return
    subprocess.run(["magick", png, "-gravity", "north", "-background", BG, "-splice", "0x56",
                    "-font", "Liberation-Sans-Bold", "-pointsize", "30", "-fill", "#222",
                    "-annotate", "+0+12", text, png], check=True)


def main(want):
    os.makedirs(IMG, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(IMG, n)

    for L in (48, 24):
        c = [L * IN / 2, W / 2, H / 2]
        if "assembled" in want:
            run(p(f"hood{L}_assembled.png"), "assembled", L, [*c, 58, 0, 32, 1], size=(2400, 1300), fit=True)
            title(p(f"hood{L}_assembled.png"), f"AquaLight hood {L} in - assembled (front-right, control end at right)")
        if "exploded" in want:
            run(p(f"hood{L}_exploded.png"), "exploded", L, [*c, 62, 0, 32, 1], size=(2400, 1500), fit=True)
            title(p(f"hood{L}_exploded.png"), f"AquaLight hood {L} in - exploded view")

    L = 48
    Lm = L * IN
    if "section" in want:
        run(p("hood_section.png"), "section", L, [Lm - 6.6 * IN, W / 2 + 25, 8, 90, 0, 90, 720], size=(2400, 1250), ortho=True)
    if "end" in want:
        run(p("hood_end.png"), "end", L, [Lm, W / 2, 25, 90, 0, 90, 560], size=(2000, 1100), ortho=True)
    if "panel" in want:
        run(p("hood_panel.png"), "panel", L, [Lm, W / 2, 47, 90, 0, 90, 345], size=(2000, 1000), ortho=True)
    if "top" in want:
        run(p("hood_top.png"), "top", L, [Lm / 2, W / 2 - 3, H, 0, 0, 0, 680], size=(3000, 580), ortho=True)
    if "rear" in want:
        run(p("hood_rear.png"), "rear", L, [Lm - 9 * IN, W, H / 2, 90, 0, 180, 540], size=(2000, 760), ortho=True)
        title(p("hood_rear.png"), "Rear view - control end (power bay + inlet vents)")
    if "bottom" in want:
        run(p("hood48_bottom.png"), "bottom", L, [Lm / 2, W / 2 - 10, 0, 180, 0, 0, 770], size=(3000, 640), ortho=True)
    if "elec" in want:
        run(p("hood_electronics.png"), "elec", L, [Lm - 8.0 * IN, W / 2 - 4, H, 0, 0, 0, 570], size=(2000, 1000), ortho=True)
    if "cap" in want:
        out = os.path.join(OUT, "button_cap.stl")
        run(out, "cap", L, [0, 0, 0, 0, 0, 0, 1])
    if "wiring" in want and shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert", "-w", "2000", "-b", "white", os.path.join(HERE, "wiring.svg"), "-o", p("wiring.png")], check=True)
        print("wrote", os.path.relpath(p("wiring.png"), HERE))
    if "cutsheet" in want:
        for L in (48, 24):
            svg = os.path.join(OUT, f"cutsheet_{L}.svg")
            dxf = os.path.join(OUT, f"cutsheet_{L}.dxf")
            tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
            run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1])
            run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1])
            run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1])
            merge_svg(tmp_p, tmp_t, svg)
            os.remove(tmp_p)
            os.remove(tmp_t)
            print("wrote", os.path.relpath(svg, HERE))
            png = p(f"cutsheet_{L}.png")
            if shutil.which("rsvg-convert") and shutil.which("magick"):
                subprocess.run(["rsvg-convert", "-w", "3200", "-b", "white", svg, "-o", png], check=True)
                subprocess.run(["magick", png, "-trim", "+repage", "-bordercolor", "white", "-border", "40", png], check=True)
                print("wrote", os.path.relpath(png, HERE))


def rib(want):
    """Rib-frame hood (hood_rib.scad) and its control module (topbox.scad)."""
    os.makedirs(RIB_IMG, exist_ok=True)
    p = lambda n: os.path.join(RIB_IMG, n)
    w = lambda v: "rib" in want or f"rib-{v}" in want
    R, B = RIB_SCAD, BOX_SCAD
    for L in (48, 24, 18):
        c = [L * IN / 2, W / 2, 20]
        if w("assembled") and L != 18 or w("assembled18") and L == 18:
            run(p(f"rib{L}_assembled.png"), "assembled", L, [*c, 58, 0, 32, 1], size=(2400, 1200), fit=True, scad=R)
            title(p(f"rib{L}_assembled.png"), f"AquaLight rib-frame hood {L} in - assembled (front-right)")
    if w("exploded"):
        run(p("rib48_exploded.png"), "exploded", 48, [24 * IN, W / 2, 40, 62, 0, 32, 1], size=(2400, 1500), fit=True, scad=R)
        title(p("rib48_exploded.png"), "AquaLight rib-frame hood 48 in - exploded view")
    if w("breakout"):
        run(p("rib48_breakout.png"), "breakout", 48, [24 * IN, W / 2, 80, 60, 0, 32, 1], size=(3200, 2200), fit=True, scad=R)
        title(p("rib48_breakout.png"), "AquaLight rib-frame hood 48 in - broken out: every part and fastener on its axis")
    Lm = 48 * IN
    if w("section"):
        run(p("rib_section.png"), "section", 48, [Lm * 2 / 3, W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    if w("center"):
        run(p("rib_center.png"), "center", 48, [Lm / 2, W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    if w("top"):
        run(p("rib48_top.png"), "top", 48, [Lm / 2, W / 2, 60, 0, 0, 0, 700], size=(3000, 620), ortho=True, scad=R)
    if w("bottom"):
        run(p("rib48_bottom.png"), "bottom", 48, [Lm / 2, W / 2, -10, 180, 0, 0, 700], size=(3000, 680), ortho=True, scad=R)
        run(p("rib24_bottom.png"), "bottom", 24, [12 * IN, W / 2 + 10, -10, 180, 0, 0, 560], size=(2400, 900), ortho=True, scad=R)
        run(p("rib48_bottom_center.png"), "assembled", 48, [Lm / 2, W / 2, 0, 130, 0, 20, 520], size=(2400, 1500), scad=R)
        title(p("rib48_bottom_center.png"), "From below, assembled: driver cover in the center gap, strip leads out of its slots onto the strip ends")
    if w("elec"):
        run(p("rib_electronics.png"), "elec", 48, [Lm / 2, W / 2 + 5, -10, 180, 0, 0, 560], size=(2000, 1600), ortho=True, scad=R)
    if w("endcap"):
        run(p("rib_endcap.png"), "endcap", 48, [1.2 * IN, 2.8 * IN, 25, 55, 0, 235, 560], size=(2000, 1400), scad=R)
        title(p("rib_endcap.png"), "Left end: end cap pulled off, end rib lifted (window, plate and side L stay)")
    if w("ribcap"):
        run(p("rib_cap.png"), "ribcapd", 48, [75, 10, 20, 58, 0, 20, 300], size=(2400, 1100), scad=R)
        title(p("rib_cap.png"), "Printed rib-end cap (8 per hood): 45 deg face over the miter, plug over the edge-bolt head")
    if w("box"):
        run(p("topbox_assembly.png"), "assembly", 0, [0, 76, 30, 55, 0, 30, 1], size=(2000, 1400), fit=True, scad=B)
        title(p("topbox_assembly.png"), "Control module - 3.0 in wide, sides lean in, roofs flush with the beam top (the beam clamps the base)")
        run(p("topbox_see.png"), "see", 0, [0, 76, 30, 60, 0, 215, 1], size=(2000, 1400), fit=True, scad=B)
        title(p("topbox_see.png"), "Control module from the back-left, roofs see-through: brain (parts down), XT60 + fuse in the base, panel on the front roof")
        run(p("topbox_inside.png"), "inside", 0, [6, 80, 40, 0, 0, 0, 560], size=(2000, 1800), ortho=True, scad=B)
        run(p("topbox_exploded.png"), "exploded", 0, [0, 76, 40, 60, 0, 30, 1], size=(2000, 1600), fit=True, scad=B)
        title(p("topbox_exploded.png"), "Control module - exploded (front roof + panel, rear roof, brain, fuse, base)")
    if w("stl"):
        for v in ("base", "froof", "rroof", "caps"):
            run(os.path.join(OUT, f"topbox_{v}.stl"), v, 0, [0, 0, 0, 0, 0, 0, 1], scad=B)
        run(os.path.join(OUT, "driver_cover.stl"), "drvcover", 48, [0, 0, 0, 0, 0, 0, 1], scad=R)
        run(os.path.join(OUT, "rib_cap.stl"), "ribcap", 48, [0, 0, 0, 0, 0, 0, 1], scad=R)
        run(os.path.join(OUT, "window_foot.stl"), "foot", 48, [0, 0, 0, 0, 0, 0, 1], scad=R)
    if w("cutsheet"):
        for L in (48, 24, 18):
            svg = os.path.join(OUT, f"cutsheet_rib{L}.svg")
            dxf = os.path.join(OUT, f"cutsheet_rib{L}.dxf")
            tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
            run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            merge_svg(tmp_p, tmp_t, svg)
            os.remove(tmp_p)
            os.remove(tmp_t)
            print("wrote", os.path.relpath(svg, HERE))
            png = p(f"cutsheet_rib{L}.png")
            if L != 18 and shutil.which("rsvg-convert") and shutil.which("magick"):
                subprocess.run(["rsvg-convert", "-w", "3600", "-b", "white", svg, "-o", png], check=True)
                subprocess.run(["magick", png, "-trim", "+repage", "-bordercolor", "white", "-border", "40", png], check=True)
                print("wrote", os.path.relpath(png, HERE))


def flat(want):
    """FLAT hood (hood_flat.scad) and its control module (topbox_flat.scad)."""
    os.makedirs(FLAT_IMG, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(FLAT_IMG, n)
    w = lambda v: "flat" in want or f"flat-{v}" in want
    R, B = FLAT_SCAD, FBOX_SCAD
    for L in (48, 24):
        c = [L * IN / 2, W / 2, 20]
        if w("assembled"):
            run(p(f"flat{L}_assembled.png"), "assembled", L, [*c, 58, 0, 32, 1], size=(2400, 1200), fit=True, scad=R)
            title(p(f"flat{L}_assembled.png"), f"AquaLight flat hood {L} in - assembled (front-right): 4 ribs, no top beam")
    Lm = 48 * IN
    if w("exploded"):
        run(p("flat48_exploded.png"), "exploded", 48, [Lm / 2, W / 2, 40, 62, 0, 32, 1], size=(2400, 1500), fit=True, scad=R)
        title(p("flat48_exploded.png"), "AquaLight flat hood 48 in - exploded view")
    if w("breakout"):
        run(p("flat48_breakout.png"), "breakout", 48, [Lm / 2, W / 2, 80, 60, 0, 32, 1], size=(3200, 2200), fit=True, scad=R)
        title(p("flat48_breakout.png"), "AquaLight flat hood 48 in - broken out: every part and fastener on its axis")
    if w("section"):
        run(p("flat_section.png"), "section", 48, [Lm * 0.8, W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    if w("center"):
        run(p("flat_center.png"), "center", 48, [Lm / 2, W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    if w("top"):
        run(p("flat48_top.png"), "top", 48, [Lm / 2, W / 2, 60, 0, 0, 0, 700], size=(3000, 620), ortho=True, scad=R)
    if w("bottom"):
        run(p("flat48_bottom.png"), "bottom", 48, [Lm / 2, W / 2, -10, 180, 0, 0, 700], size=(3000, 680), ortho=True, scad=R)
    if w("box"):
        run(p("flatbox_assembly.png"), "assembly", 0, [0, 76, 25, 55, 0, 25, 1], size=(2000, 1300), fit=True, scad=B)
        title(p("flatbox_assembly.png"), "Flat control module - 30 deg I/O face and back slope, flat top at the rib top (1.375 in)")
        run(p("flatbox_face.png"), "face", 0, [0, 12, 30, 60, 0, 0, 150], size=(2000, 1100), scad=B)
        title(p("flatbox_face.png"), "I/O face: PWR  MODE  (STATUS / NET)  +  -  on a 9 mm pitch, hexagon caps")
        run(p("flatbox_see.png"), "see", 0, [0, 76, 25, 60, 0, 215, 1], size=(2000, 1300), fit=True, scad=B)
        title(p("flatbox_see.png"), "Flat control module from the back-left, lid see-through: CONTROL board, FPC antenna, 12 V lead")
        run(p("flatbox_inside.png"), "inside", 0, [0, 80, 40, 0, 0, 0, 420], size=(1600, 1800), ortho=True, scad=B)
        run(p("flatbox_exploded.png"), "exploded", 0, [0, 76, 40, 60, 0, 30, 1], size=(2000, 1600), fit=True, scad=B)
        title(p("flatbox_exploded.png"), "Flat control module - exploded (lid screws, lid, caps + light pipes, board, base; base screws from under the plate)")
        run(p("flatbox_section.png"), "section", 0, [0, 76, 26, 90, 0, 90, 230], size=(2400, 900), ortho=True, scad=B)
        title(p("flatbox_section.png"), "Flat control module - section at x = 0 (front at the left)")
    if w("stl"):
        for v in ("base", "lid", "caps"):
            run(os.path.join(OUT, f"flatbox_{v}.stl"), v, 0, [0, 0, 0, 0, 0, 0, 1], scad=B)
    if w("cutsheet"):
        for L in (48, 24):
            svg = os.path.join(OUT, f"cutsheet_flat{L}.svg")
            dxf = os.path.join(OUT, f"cutsheet_flat{L}.dxf")
            tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
            run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
            merge_svg(tmp_p, tmp_t, svg)
            os.remove(tmp_p)
            os.remove(tmp_t)
            print("wrote", os.path.relpath(svg, HERE))
            png = p(f"cutsheet_flat{L}.png")
            if shutil.which("rsvg-convert") and shutil.which("magick"):
                subprocess.run(["rsvg-convert", "-w", "3600", "-b", "white", svg, "-o", png], check=True)
                subprocess.run(["magick", png, "-trim", "+repage", "-bordercolor", "white", "-border", "40", png], check=True)
                print("wrote", os.path.relpath(png, HERE))


def parse_length(t):
    """'46.375', '46 3/8', '46-3/8', '3/4', '1178mm' -> inches, rounded to 1/16 in."""
    t = t.strip().lower().replace('"', "").replace("in", "").strip()
    if t.endswith("mm"):
        v = float(t[:-2]) / IN
    else:
        v = 0.0
        for part in re.split(r"[\s\-+]+", t):
            if "/" in part:
                n, d = part.split("/")
                v += float(n) / float(d)
            elif part:
                v += float(part)
    return round(v * 16) / 16


def frac16(v):
    t = round(v * 16)
    w, n = divmod(t, 16)
    if n == 0:
        return str(w)
    d = 16
    while n % 2 == 0:
        n, d = n // 2, d // 2
    return f"{w} {n}/{d}" if w else f"{n}/{d}"


def scad_build_info(L, scad=None):
    """The BUILD|key=value|... echo line of hood_rib.scad (or hood_flat.scad) at length L."""
    tmp = os.path.join(OUT, "_info.csg")
    r = subprocess.run(["openscad", "-o", tmp, "-D", 'view="none"', "-D", f"L_in={L:g}", scad or RIB_SCAD], capture_output=True, text=True)
    if os.path.exists(tmp):
        os.remove(tmp)
    err = [l for l in r.stderr.splitlines() if "ERROR" in l or "Assertion" in l]
    if err:
        raise SystemExit("\n".join(err))
    line = next(l for l in r.stderr.splitlines() if "BUILD|" in l)
    line = line[line.index("BUILD|") + 6:].rstrip('"')
    return dict(kv.split("=", 1) for kv in line.split("|"))


def build(L, fl=False):
    """Every per-length output at length L (inches) into ../rib/build/<L>in/ (flat: ../flat/build/<L>in/)."""
    R = FLAT_SCAD if fl else RIB_SCAD
    info = scad_build_info(L, R)                   # also runs the length checks (asserts) first
    tag = f"{L:g}in"
    d = os.path.join(HERE, "..", "flat" if fl else "rib", "build", tag)
    os.makedirs(d, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(d, n)
    lt = info["LTXT"]
    Lm = L * IN
    kind = "flat" if fl else "rib-frame"
    z = max(1.0, L / 48)                          # ortho zoom follows the length
    run(p("assembled.png"), "assembled", L, [Lm / 2, W / 2, 20, 58, 0, 32, 1], size=(2400, 1200), fit=True, scad=R)
    title(p("assembled.png"), f"AquaLight {kind} hood {lt} - assembled (front-right)")
    run(p("exploded.png"), "exploded", L, [Lm / 2, W / 2, 40, 62, 0, 32, 1], size=(2400, 1500), fit=True, scad=R)
    title(p("exploded.png"), f"AquaLight {kind} hood {lt} - exploded view")
    run(p("breakout.png"), "breakout", L, [Lm / 2, W / 2, 80, 60, 0, 32, 1], size=(3200, 2200), fit=True, scad=R)
    title(p("breakout.png"), f"AquaLight {kind} hood {lt} - broken out: every part and fastener on its axis")
    run(p("top.png"), "top", L, [Lm / 2, W / 2, 60, 0, 0, 0, 700 * z], size=(3000, 620), ortho=True, scad=R)
    run(p("bottom.png"), "bottom", L, [Lm / 2, W / 2, -10, 180, 0, 0, 700 * z], size=(3000, 680), ortho=True, scad=R)
    run(p("bottom_center.png"), "assembled", L, [Lm / 2, W / 2, 0, 130, 0, 20, 520], size=(2400, 1500), scad=R)
    title(p("bottom_center.png"), f"{lt} from below, assembled: driver cover in the center gap, strip leads out of its slots onto the strip ends")
    run(p("section.png"), "section", L, [Lm * (0.8 if fl else 2 / 3), W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    run(p("center.png"), "center", L, [Lm / 2, W / 2 + 10, 25, 90, 0, 90, 640], size=(2600, 1500), ortho=True, scad=R)
    run(p("electronics.png"), "elec", L, [Lm / 2, W / 2 + 5, -10, 180, 0, 0, 560], size=(2000, 1600), ortho=True, scad=R)
    run(p("endcap.png"), "endcap", L, [1.2 * IN, 2.8 * IN, 25, 55, 0, 235, 560], size=(2000, 1400), scad=R)
    title(p("endcap.png"), "Left end: end cap pulled off, end rib lifted (window, plate and side L stay)")
    svg, dxf = p("cutsheet.svg"), p("cutsheet.dxf")
    tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
    run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    merge_svg(tmp_p, tmp_t, svg)
    os.remove(tmp_p)
    os.remove(tmp_t)
    if shutil.which("rsvg-convert") and shutil.which("magick"):
        subprocess.run(["rsvg-convert", "-w", "3600", "-b", "white", svg, "-o", p("cutsheet.png")], check=True)
        subprocess.run(["magick", p("cutsheet.png"), "-trim", "+repage", "-bordercolor", "white", "-border", "40", p("cutsheet.png")], check=True)
    run(p("driver_cover.stl"), "drvcover", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    run(p("rib_cap.stl"), "ribcap", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    run(p("window_foot.stl"), "foot", L, [0, 0, 0, 0, 0, 0, 1], scad=R)
    fa = ["--flat"] if fl else []
    subprocess.run([sys.executable, os.path.join(HERE, "breakout_export.py"), f"{L:g}", d, *fa], check=True)
    subprocess.run([sys.executable, os.path.join(HERE, "breakout_export.py"), f"{L:g}", d, "--assembled", *fa], check=True)
    if fl:
        for v in ("base", "lid", "caps"):
            run(p(f"flatbox_{v}.stl"), v, 0, [0, 0, 0, 0, 0, 0, 1], scad=FBOX_SCAD)
    write_build_readme(L, info, p("README.md"), fl)
    print("wrote", os.path.relpath(d, HERE))


def write_build_readme(L, i, path, fl=False):
    xs = lambda k: [float(v) for v in i[k].split(", ")]
    def pos(k):
        return " · ".join(f"{frac16(v)} ({v * IN:.1f} mm)" for v in xs(k))
    rows = [
        ("Overall length (outer end-cap face to face)", f"{i['LTXT']} = {L:g} in = {i['L_mm']} mm"),
        ("Side L (3/4 x 3/4 x 1/8 in), 2 pcs", f"{i['side_L_in']} in (≈ {frac16(float(i['side_L_in']))} in), square ends"),
        ("End cap (3/4 x 3/4 x 1/8 in), 2 pcs", "6.0 in, top leg notched 3/4 in at each end (same at every length)"),
        ("Plate, 2 mm aluminum", f"{i['plate_in']} in"),
        ("Window, 1/8 in acrylic", f"{i['window_in']} in"),
        (f"Ribs (1/2 in sq. tube), {i['ribs_n']} pcs", "6.0 in, 45° miters (same at every length)"),
        ("Rib centers" + (" (equal pitch)" if fl else ""), pos("ribs_x")),
        *([] if fl else [("Beam (1/2 in sq. tube), 1 pc", f"{i['beam_in']} in (≈ {frac16(float(i['beam_in']))} in), x = {pos('beam_x')}")]),
        ("Eye bolts (M5, " + ("ribs 2 and 3, rib + spacer + plate" if fl else "middle ribs") + ")", pos("eye_x")),
        *([("Module screws, front: 2 x M3 x 6 through the plate only (3.4 mm)", f"x = {pos('modcol_x')}; y = {pos('modcol_y')} from the front face"),
           ("Module screws, back = driver back screws: 2 x M3 x 14 through the cover, driver, plate (3.4 mm)", f"x = {pos('drvback_x')}; y = {pos('drvback_y')} from the front face")] if fl else []),
        ("End-rib center bolts (M4 x 25)", pos("endbolt_x")),
        (f"Edge bolts per side ({i['edge_n']}; {2 * int(i['edge_n'])} total, max gap {i['edge_maxgap']} in)", pos("edge_x")),
        ("Side L top-leg holes (from the L end)", pos("side_L_holes")),
        ("LED strips", f"4 strips x 2 runs x {i['segs']} segments of 3 in = {i['run_in']} in per run ({8 * int(float(i['segs']))} segments)"),
        ("Strip runs", f"left {frac16(xs('runs_x')[0])}–{frac16(xs('runs_x')[1])} in, right {frac16(xs('runs_x')[2])}–{frac16(xs('runs_x')[3])} in"),
        ("Center gap / strip end to end face", f"{i['gap_in']} in / {i['end_in']} in"),
        ("Hood center (driver, control module" + (")" if fl else ", back center module bolt)"), f"{frac16(float(i['center_x']))} in ({float(i['center_x']) * IN:.1f} mm)"),
        ("Driver (46 mm along the hood)", pos("driver_x")),
        ("Control module (at the plate)", pos("module_x")),
        ("Cable hole 3/8 in (plate only)", f"x = {frac16(float(i['grom_x']))} in ({float(i['grom_x']) * IN:.1f} mm), y = {i['grom_y']} in from the front face"),
    ]
    files = ["assembled.png", "exploded.png", "breakout.png", "top.png", "bottom.png", "bottom_center.png", "section.png", "center.png",
             "electronics.png", "endcap.png", "cutsheet.png / .svg / .dxf (1:1, mm)", "driver_cover.stl (print flat bottom down, no supports)",
             f"rib_cap.stl (print {2 * int(i['ribs_n'])}, face down, no supports)",
             f"window_foot.stl (TPU 95A, print {2 * int(i['edge_n'])} + spares, flat bottom down: push over the M4 button heads under the window)",
             *(["flatbox_lid.stl (right side up, tree supports inside only) · flatbox_base.stl (floor down) · flatbox_caps.stl (4 caps + 2 light pipes)"] if fl else []),
             "breakout.blend (Blender, collections) · breakout.glb · breakout/*.stl (one STL per part)",
             "assembled.blend · assembled.glb · assembled/*.stl (the same, assembled in place)"]
    with open(path, "w") as f:
        if fl:
            f.write(f"# Flat hood, {i['LTXT']}\n\n")
            f.write(f"Generated by `python3 enclosure/cad/render.py --length {L:g} --flat` from `enclosure/cad/hood_flat.scad` "
                    f"(`L_in={L:g}`). Do not edit: generate again. All x positions are from the LEFT end face (seen from the "
                    f"front), fractions rounded to 1/16 in. Width (6.0 in), heights, end caps, control module and driver "
                    f"do not change with the length; the 4 ribs are at an equal pitch. Printed parts here: `driver_cover.stl`, "
                    f"`rib_cap.stl` (x {2 * int(i['ribs_n'])}), `window_foot.stl` (TPU, one per window screw), `flatbox_lid.stl`, `flatbox_base.stl`, `flatbox_caps.stl`.\n\n")
        else:
            f.write(f"# Rib-frame hood, {i['LTXT']}\n\n")
            f.write(f"Generated by `python3 enclosure/cad/render.py --length {L:g}` from `enclosure/cad/hood_rib.scad` "
                    f"(`L_in={L:g}`). Do not edit: generate again. All x positions are from the LEFT end face (seen from the "
                    f"front), fractions rounded to 1/16 in. Width (6.0 in), heights, ribs, end caps, control module and driver "
                    f"do not change with the length. Printed parts: `driver_cover.stl`, `rib_cap.stl` (x 8) and `window_foot.stl` (TPU, one per window screw) here; module parts `enclosure/cad/out/topbox_*.stl` (same at every length).\n\n")
        f.write("| Item | Value |\n|---|---|\n")
        for k, v in rows:
            f.write(f"| {k} | {v} |\n")
        f.write("\n## Files\n\n" + "".join(f"- `{x}`\n" for x in files))
        f.write("\n![assembled](assembled.png)\n\n![breakout](breakout.png)\n\n![bottom](bottom.png)\n\n![bottom center](bottom_center.png)\n\n![cut sheet](cutsheet.png)\n")


def merge_svg(parts, text, out):
    """Combine the outline layer (light fill, black stroke) and the annotation layer (solid text)."""
    ps, ts = open(parts).read(), open(text).read()
    body = lambda s: re.search(r"<path.*?/>", s, re.S).group(0)
    head = ps[:ps.index("<path")]
    pp = re.sub(r'stroke="black" fill="lightgray" stroke-width="0.5"',
                'stroke="black" fill="#eef2f6" stroke-width="0.6" fill-rule="evenodd"', body(ps))
    tp = re.sub(r'stroke="black" fill="lightgray" stroke-width="0.5"',
                'stroke="none" fill="#111" fill-rule="evenodd"', body(ts))
    open(out, "w").write(head + pp + "\n" + tp + "\n</svg>\n")


if __name__ == "__main__":
    if "--length" in sys.argv:
        build(parse_length(sys.argv[sys.argv.index("--length") + 1]), "--flat" in sys.argv)
        raise SystemExit
    allv = ["assembled", "exploded", "section", "end", "panel", "top", "rear", "bottom", "elec", "cap", "wiring", "cutsheet", "rib", "flat"]
    want = sys.argv[1:] or allv
    main([v for v in want if not v.startswith("rib") and not v.startswith("flat")])
    if any(v.startswith("rib") for v in want):
        rib(want)
    if any(v.startswith("flat") for v in want):
        flat(want)
