#!/usr/bin/env python3
"""Render every AquaLight hood image, cut sheet and the button cap with the OpenSCAD CLI.

Usage:  python3 render.py              # everything (rev 2 hood + rib-frame hood + control module)
        python3 render.py section end  # only some views
        python3 render.py rib          # only the rib-frame hood and the control module (rib-* views)
        python3 render.py rib-section  # one rib-frame view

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
    var = "tb_view" if scad == BOX_SCAD else "view"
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
    if w("elec"):
        run(p("rib_electronics.png"), "elec", 48, [Lm / 2, W / 2 + 5, -10, 180, 0, 0, 560], size=(2000, 1600), ortho=True, scad=R)
    if w("endcap"):
        run(p("rib_endcap.png"), "endcap", 48, [1.2 * IN, 2.8 * IN, 25, 55, 0, 235, 560], size=(2000, 1400), scad=R)
        title(p("rib_endcap.png"), "Left end: end cap pulled off, end rib lifted (window, plate and side L stay)")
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
    allv = ["assembled", "exploded", "section", "end", "panel", "top", "rear", "bottom", "elec", "cap", "wiring", "cutsheet", "rib"]
    want = sys.argv[1:] or allv
    main([v for v in want if not v.startswith("rib")])
    if any(v.startswith("rib") for v in want):
        rib(want)
