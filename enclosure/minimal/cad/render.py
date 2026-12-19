#!/usr/bin/env python3
"""Render every AquaLight MINIMAL hood image, the cut sheets and the button cap with the OpenSCAD CLI.

Usage:  python3 render.py              # everything
        python3 render.py section end  # only some views

Writes PNGs to ../images/, SVG/DXF cut sheets and button_cap.stl to ./out/.
Needs: openscad (2021.01+), ImageMagick `magick` (trim, captions), rsvg-convert (SVG -> PNG).
"""
import os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
IMG = os.path.join(HERE, "..", "images")
OUT = os.path.join(HERE, "out")
SCAD = os.path.join(HERE, "hood_min.scad")
IN = 25.4
W = 6.0 * IN
H = 1.0 * IN
BG = "#f8f8f8"


def run(out, view, L, camera, size=(1600, 1000), ortho=False, fit=False, extra=()):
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
            run(p(f"min{L}_assembled.png"), "assembled", L, [*c, 62, 0, 28, 1], size=(2400, 1100), fit=True)
            title(p(f"min{L}_assembled.png"), f"AquaLight minimal hood {L} in - assembled (front-right, control end at right)")
        if "exploded" in want:
            run(p(f"min{L}_exploded.png"), "exploded", L, [*c, 62, 0, 28, 1], size=(2400, 1400), fit=True)
            title(p(f"min{L}_exploded.png"), f"AquaLight minimal hood {L} in - exploded view")

    L = 48
    Lm = L * IN
    if "section" in want:
        run(p("min_section.png"), "section", L, [Lm / 2, W / 2 + 10, 0, 90, 0, 90, 600], size=(2400, 1350), ortho=True)
    if "end" in want:
        run(p("min_end.png"), "end", L, [Lm / 2, W / 2, 10, 90, 0, 90, 480], size=(2400, 1200), ortho=True)
    if "corner" in want:
        run(p("min_corner.png"), "corner", L, [0.5 * IN, 2.0 * IN, 5, 60, 0, 230, 420], size=(1800, 1200),
            extra=("-D", "show_elec=false", "-D", "show_hooks=false"))
        title(p("min_corner.png"), "Left end: end L off (2 screws), window slides out of the channels")
    if "panel" in want:
        run(p("min_panel.png"), "panel", L, [Lm, W / 2, 12, 90, 0, 90, 300], size=(2000, 1000), ortho=True, extra=("-D", "show_hooks=false"))
    if "top" in want:
        run(p("min_top.png"), "top", L, [Lm / 2, W / 2, 60, 0, 0, 0, 700], size=(3000, 560), ortho=True)
    if "bottom" in want:
        run(p("min48_bottom.png"), "bottom", L, [Lm / 2, W / 2, -10, 180, 0, 0, 700], size=(3000, 620), ortho=True)
        run(p("min24_bottom.png"), "bottom", 24, [12 * IN, W / 2 + 10, -10, 180, 0, 0, 560], size=(2400, 900), ortho=True)
    if "rear" in want:
        run(p("min_rear.png"), "rear", L, [Lm / 2, W, 20, 90, 0, 180, 700], size=(3000, 480), ortho=True, extra=("-D", "show_hooks=false"))
    if "elec" in want:
        run(p("min_electronics.png"), "elec", L, [Lm / 2, W / 2 + 5, -10, 180, 0, 0, 560], size=(2000, 1300), ortho=True)
    if "cap" in want:
        run(os.path.join(OUT, "button_cap.stl"), "cap", L, [0, 0, 0, 0, 0, 0, 1])
    if "cutsheet" in want:
        for L in (48, 24):
            svg = os.path.join(OUT, f"cutsheet_min{L}.svg")
            dxf = os.path.join(OUT, f"cutsheet_min{L}.dxf")
            tmp_p, tmp_t = os.path.join(OUT, "_parts.svg"), os.path.join(OUT, "_text.svg")
            run(tmp_p, "cutparts", L, [0, 0, 0, 0, 0, 0, 1])
            run(tmp_t, "cuttext", L, [0, 0, 0, 0, 0, 0, 1])
            run(dxf, "cutdxf", L, [0, 0, 0, 0, 0, 0, 1])
            merge_svg(tmp_p, tmp_t, svg)
            os.remove(tmp_p)
            os.remove(tmp_t)
            print("wrote", os.path.relpath(svg, HERE))
            png = p(f"cutsheet_min{L}.png")
            if shutil.which("rsvg-convert") and shutil.which("magick"):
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
    allv = ["assembled", "exploded", "section", "end", "corner", "panel", "top", "bottom", "rear", "elec", "cap", "cutsheet"]
    main(sys.argv[1:] or allv)
