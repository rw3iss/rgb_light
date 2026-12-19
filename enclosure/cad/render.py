#!/usr/bin/env python3
"""Render all AquaLight hood images and cut sheets with the OpenSCAD CLI.

Usage:  python3 render.py            # everything
        python3 render.py top rear   # only some views

Writes PNGs to ../images/ and SVG/DXF cut sheets to ./out/.
Needs: openscad (2021.01+), ImageMagick `magick` (titles/borders, optional).
"""
import os, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "images")
OUT = os.path.join(HERE, "out")
SCAD = os.path.join(HERE, "hood.scad")
IN = 25.4
W = 8.0 * IN
H = 2.5 * IN


def layout(L):
    """Mirror of the electronics layout math in hood.scad (inches -> mm)."""
    brain_x1 = (L - 0.5 - 0.3) * IN
    drv_x0 = brain_x1 - 64 - 0.3 * IN - 100     # brain 64 mm, driver 100 mm long
    pwr_x0 = drv_x0 - (0.3 + 2.5) * IN
    pnl_x0 = pwr_x0 - (0.3 + 2.8) * IN
    return dict(brain_x1=brain_x1, drv_x0=drv_x0, pwr_x0=pwr_x0, pnl_x0=pnl_x0)


def run(out, view, L, camera, size=(1600, 1000), ortho=False, extra=(), fit=False):
    cmd = ["openscad", "-o", out, f"--imgsize={size[0]},{size[1]}", "--colorscheme=Tomorrow",
           f"--camera={','.join(str(round(c, 2)) for c in camera)}",
           *(["--viewall", "--autocenter"] if fit else []),
           "-D", f'view="{view}"', "-D", f"L_in={L}", *extra]
    if ortho:
        cmd.append("--projection=o")
    cmd.append(SCAD)
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0 or not os.path.exists(out):
        print(r.stdout, r.stderr)
        raise SystemExit(f"render failed: {out}")
    for line in (r.stdout + r.stderr).splitlines():
        if "WARNING" in line or "ERROR" in line:
            print("  ", line)
    if fit and shutil.which("magick"):  # crop the empty margin and pad back to the frame size
        subprocess.run(["magick", out, "-trim", "+repage", "-resize", f"{size[0]-60}x{size[1]-60}",
                        "-gravity", "center", "-background", "#f8f8f8", "-extent", f"{size[0]}x{size[1]}", out], check=True)
    print("wrote", os.path.relpath(out, HERE))


def title(png, text):
    """Add a caption bar with ImageMagick (skipped if magick is missing)."""
    if not shutil.which("magick"):
        return
    subprocess.run(["magick", png, "-gravity", "north", "-background", "#f8f8f8", "-splice", "0x56",
                    "-font", "Liberation-Sans-Bold", "-pointsize", "30", "-fill", "#222",
                    "-annotate", "+0+12", text, png], check=True)


def main(want):
    os.makedirs(IMG, exist_ok=True)
    os.makedirs(OUT, exist_ok=True)
    p = lambda n: os.path.join(IMG, n)

    for L in (48, 24):
        Lm = L * IN
        c = [Lm / 2, W / 2, H / 2]
        if "assembled" in want:
            run(p(f"hood{L}_assembled.png"), "assembled", L, [*c, 62, 0, 28, 1], size=(2400, 1500), fit=True)
            title(p(f"hood{L}_assembled.png"), f"AquaLight hood {L} in - assembled (3/4 view, front-right)")
        if "exploded" in want:
            run(p(f"hood{L}_exploded.png"), "exploded", L, [*c, 62, 0, 28, 1], size=(2400, 1500), fit=True)
            title(p(f"hood{L}_exploded.png"), f"AquaLight hood {L} in - exploded view")

    lay = layout(48)
    Lm = 48 * IN
    if "section" in want:
        sx = lay["drv_x0"] + 1.2 * IN
        run(p("hood_section.png"), "section", 48, [sx, W / 2, H / 2 - 5, 90, 0, 90, 640], ortho=True)
    if "top" in want:
        cx = (lay["pnl_x0"] + lay["brain_x1"]) / 2
        run(p("hood_top.png"), "top", 48, [cx, W / 2, H, 0, 0, 0, 600], ortho=True)
        title(p("hood_top.png"), "Top view - control end (rear edge at top; overlay shown translucent)")
    if "rear" in want:
        cx = (lay["pwr_x0"] + lay["brain_x1"]) / 2
        run(p("hood_rear.png"), "rear", 48, [cx, W, H / 2, 90, 0, 180, 520], ortho=True)
        title(p("hood_rear.png"), "Rear view - control end (12 V input, switch, vents)")
    if "bottom" in want:
        run(p("hood48_bottom.png"), "bottom", 48, [Lm / 2, W / 2 + 10, 0, 180, 0, 0, 1.15 * Lm], size=(2400, 760), ortho=True)
    if "bay" in want:
        cx = (lay["pnl_x0"] + lay["brain_x1"]) / 2
        run(p("hood_electronics_bay.png"), "bay", 48, [cx, W / 2, 0, 180, 0, 0, 600], ortho=True)
        title(p("hood_electronics_bay.png"), "Electronics chamber seen from below, lens removed (front edge at top)")
    if "wiring" in want and shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert", "-w", "1800", os.path.join(HERE, "wiring.svg"), "-o", p("wiring.png")], check=True)
        print("wrote", os.path.relpath(p("wiring.png"), HERE))
    if "cutsheet" in want:
        for L in (48, 24):
            Lm = L * IN
            svg = os.path.join(OUT, f"cutsheet_{L}.svg")
            dxf = os.path.join(OUT, f"cutsheet_{L}.dxf")
            tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
            run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1])
            run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1])
            run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1])
            merge_svg(tmp_p, tmp_t, svg)
            os.remove(tmp_p); os.remove(tmp_t)
            print("wrote", os.path.relpath(svg, HERE))
            png = p(f"cutsheet_{L}.png")
            if shutil.which("rsvg-convert") and shutil.which("magick"):
                subprocess.run(["rsvg-convert", "-w", "3000", "-b", "white", svg, "-o", png], check=True)
                subprocess.run(["magick", png, "-trim", "+repage", "-bordercolor", "white", "-border", "40", png], check=True)
                print("wrote", os.path.relpath(png, HERE))


def merge_svg(parts, text, out):
    """Combine the outline SVG (light fill, black stroke) and the annotation SVG (solid black text)."""
    import re
    ps, ts = open(parts).read(), open(text).read()
    body = lambda s: re.search(r"<path.*?/>", s, re.S).group(0)
    head = ps[:ps.index("<path")]
    pp = re.sub(r'stroke="black" fill="lightgray" stroke-width="0.5"', 'stroke="black" fill="#eef2f6" stroke-width="0.6" fill-rule="evenodd"', body(ps))
    tp = re.sub(r'stroke="black" fill="lightgray" stroke-width="0.5"', 'stroke="none" fill="#111" fill-rule="evenodd"', body(ts))
    open(out, "w").write(head + pp + "\n" + tp + "\n</svg>\n")


if __name__ == "__main__":
    allv = ["assembled", "exploded", "section", "top", "rear", "bottom", "bay", "wiring", "cutsheet"]
    main(sys.argv[1:] or allv)
