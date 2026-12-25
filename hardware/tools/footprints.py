"""
Project footprint library AquaLight.pretty (hardware/lib/AquaLight.pretty): footprints that KiCad does not ship.

- WirePads_1x{n}_P{p}mm_D{d}mm: a row of plated holes for soldered wires (no connector body, flat).
  Pad 1 is a rounded square. Fab circles show the wire insulation; the courtyard covers the pads only.
- TI_RYQ0021A_VQFN-HR-21_3x5mm_P0.5mm: TPS55289 (driver rev F). Pads = TI land pattern RYQ0021A (SLVSGA9A p.45),
  which is also JLC's EasyEDA footprint for C5942077 (same origin and orientation: CPL fit error 0).
  The 5 long bars (VIN, SW1, PGND, SW2, VOUT) get split paste openings (TI stencil: 88 % / 64 % coverage).
- L_TMPC1004H_11x10mm: Tai-Tech TMPC1004H molded power inductor (11 x 10 x 4.0 mm), EasyEDA pads for C155155.

Run: python3 footprints.py   (also run by driver_design.py, so the library always exists before a build)
"""
import os

HERE = os.path.dirname(os.path.abspath(__file__))
LIBDIR = os.path.join(HERE, "..", "lib", "AquaLight.pretty")
LIB = "AquaLight"

# name -> (pins, pitch, drill, pad, insulation OD, description)
WIRE_PADS = {
    "WirePads_1x05_P3.5mm_D1.2mm": (5, 3.5, 1.2, 2.3, 2.1,
                                    "5 soldered wires, 20 AWG (0.5 mm2), drill 1.2 mm, pad 2.3 mm, pitch 3.5 mm"),
    "WirePads_1x02_P6.0mm_D1.9mm": (2, 6.0, 1.9, 3.6, 3.0,
                                    "2 soldered wires, 16 AWG (1.3 mm2), drill 1.9 mm, pad 3.6 mm, pitch 6.0 mm"),
}


def _font(size, th):
    return f"(effects (font (size {size} {size}) (thickness {th})))"


def wire_pads(name, n, pitch, drill, pad, od, descr):
    L = [f'(footprint "{name}"', "\t(version 20260206)", '\t(generator "aqualight-footprints")', '\t(layer "F.Cu")',
         f'\t(descr "{descr}. Wire goes in from the component side; trim flush on the back.")',
         '\t(tags "wire solder pad")',
         f'\t(property "Reference" "REF**" (at {(n - 1) * pitch / 2:.3f} {-pad / 2 - 1.0:.3f} 0) (layer "F.SilkS") {_font(0.8, 0.12)})',
         f'\t(property "Value" "{name}" (at {(n - 1) * pitch / 2:.3f} {pad / 2 + 1.0:.3f} 0) (layer "F.Fab") {_font(0.8, 0.12)})',
         "\t(attr through_hole)"]
    c = pad / 2 + 0.25
    L.append(f'\t(fp_rect (start {-c:.3f} {-c:.3f}) (end {(n - 1) * pitch + c:.3f} {c:.3f}) '
             '(stroke (width 0.05) (type solid)) (fill no) (layer "F.CrtYd"))')
    for i in range(n):
        x = i * pitch
        L.append(f'\t(fp_circle (center {x:.3f} 0) (end {x + od / 2:.3f} 0) (stroke (width 0.1) (type solid)) (fill no) (layer "F.Fab"))')
        shape = "roundrect" if i == 0 else "circle"
        extra = " (roundrect_rratio 0.15)" if i == 0 else ""
        L.append(f'\t(pad "{i + 1}" thru_hole {shape} (at {x:.3f} 0) (size {pad} {pad}) (drill {drill}) '
                 f'(layers "*.Cu" "*.Mask") (remove_unused_layers no){extra})')
    # pin-1 mark on silk: short bar left of pad 1
    L.append(f'\t(fp_line (start {-c - 0.3:.3f} {-pad / 2:.3f}) (end {-c - 0.3:.3f} {pad / 2:.3f}) '
             '(stroke (width 0.15) (type solid)) (layer "F.SilkS"))')
    L.append(f'\t(fp_text user "${{REFERENCE}}" (at {(n - 1) * pitch / 2:.3f} 0 0) (layer "F.Fab") {_font(0.6, 0.1)})')
    L.append("\t(embedded_fonts no)")
    L.append(")")
    return "\n".join(L) + "\n"


def _head(name, descr, tags, ref_y, val_y):
    return [f'(footprint "{name}"', "\t(version 20260206)", '\t(generator "aqualight-footprints")', '\t(layer "F.Cu")',
            f'\t(descr "{descr}")', f'\t(tags "{tags}")',
            f'\t(property "Reference" "REF**" (at 0 {ref_y:.3f} 0) (layer "F.SilkS") {_font(0.8, 0.12)})',
            f'\t(property "Value" "{name}" (at 0 {val_y:.3f} 0) (layer "F.Fab") {_font(0.8, 0.12)})',
            "\t(attr smd)"]


def _rect(x0, y0, x1, y1, layer, w=0.1):
    return (f'\t(fp_rect (start {x0:.3f} {y0:.3f}) (end {x1:.3f} {y1:.3f}) (stroke (width {w}) (type solid)) '
            f'(fill no) (layer "{layer}"))')


def _line(x0, y0, x1, y1, layer="F.SilkS", w=0.12):
    return f'\t(fp_line (start {x0:.3f} {y0:.3f}) (end {x1:.3f} {y1:.3f}) (stroke (width {w}) (type solid)) (layer "{layer}"))'


def _model(path, rot=0, off=(0, 0, 0)):
    return (f'\t(model "${{KICAD10_3DMODEL_DIR}}/{path}" (offset (xyz {off[0]} {off[1]} {off[2]})) '
            f'(scale (xyz 1 1 1)) (rotate (xyz 0 0 {rot})))')


# TI RYQ0021A (TPS55289): (pin, x, y, w, h) in mm, origin = package center, x along the 5 mm side, y down.
RYQ21 = [("1", -2.4, -0.75, 0.6, 0.25), ("2", -2.4, -0.25, 0.6, 0.25), ("3", -2.4, 0.25, 0.6, 0.25), ("4", -2.4, 0.75, 0.6, 0.25),
         ("5", -2.04, 1.375, 0.25, 0.65), ("6", -1.54, 1.4, 0.25, 0.6),
         ("7", -1.04, 0, 0.25, 3.4), ("8", -0.54, 0, 0.25, 3.4), ("9", 0, 0, 0.33, 3.4), ("10", 0.54, 0, 0.25, 3.4),
         ("11", 1.04, 0, 0.25, 3.4), ("12", 1.54, 1.4, 0.25, 0.6), ("13", 2.04, 1.375, 0.25, 0.65),
         ("14", 2.4, 0.75, 0.6, 0.25), ("15", 2.4, 0.25, 0.6, 0.25), ("16", 2.4, -0.25, 0.6, 0.25), ("17", 2.4, -0.75, 0.6, 0.25),
         ("18", 2.04, -1.375, 0.25, 0.65), ("19", 1.54, -1.4, 0.25, 0.6), ("20", -1.54, -1.4, 0.25, 0.6),
         ("21", -2.04, -1.375, 0.25, 0.65)]


def ryq21(name):
    L = _head(name, "TI RYQ0021A VQFN-HR-21 3 x 5 mm, 0.5 mm pitch (TPS55289), TI land pattern SLVSGA9A; "
              "same pads as the JLC EasyEDA footprint of C5942077", "VQFN-HR TPS55289 buck-boost", -2.6, 2.6)
    L.append(_rect(-2.5, -1.5, 2.5, 1.5, "F.Fab"))
    L.append(_rect(-2.85, -1.85, 2.85, 1.85, "F.CrtYd", 0.05))   # tight: boot caps sit next to the SW end
    # silk: corner marks outside the pads + pin-1 dot
    for sx in (-1, 1):
        L.append(_line(sx * 2.62, -1.62, sx * 2.62, -1.25)); L.append(_line(sx * 2.62, 1.62, sx * 2.62, 1.25))
    L.append(f'\t(fp_circle (center -2.95 -1.35) (end -2.85 -1.35) (stroke (width 0.2) (type solid)) (fill yes) (layer "F.SilkS"))')
    for num, x, y, w, h in RYQ21:
        long_bar = h > 3
        layers = '"F.Cu" "F.Mask"' if long_bar else '"F.Cu" "F.Paste" "F.Mask"'
        L.append(f'\t(pad "{num}" smd roundrect (at {x:.3f} {y:.3f}) (size {w} {h}) (layers {layers}) (roundrect_rratio 0.2))')
        if long_bar:      # TI stencil: 3 openings per bar, 1.0 mm long (0.72 mm on PGND)
            ph = 0.72 if num == "9" else 1.0
            for py in (-1.2, 0.0, 1.2):
                L.append(f'\t(pad "" smd roundrect (at {x:.3f} {py:.3f}) (size {w} {ph}) (layers "F.Paste") (roundrect_rratio 0.2))')
    L.append(f'\t(fp_text user "${{REFERENCE}}" (at 0 0 0) (layer "F.Fab") {_font(0.5, 0.08)})')
    L.append(_model("Package_DFN_QFN.3dshapes/DFN-16-1EP_3x5mm_P0.5mm_EP1.66x4.4mm.step", rot=90))
    L += ["\t(embedded_fonts no)", ")"]
    return "\n".join(L) + "\n"


def tmpc1004(name):
    """Tai-Tech TMPC1004H: body 11.0 (along the pads) x 10.0 x 4.0 mm max; pads 3.3 x 3.7 at x = +-4.0 (EasyEDA C155155)."""
    L = _head(name, "Tai-Tech TMPC1004H molded power inductor, 11.0 x 10.0 x 4.0 mm max, pads 3.3 x 3.7 mm at +-4.0 mm "
              "(JLC EasyEDA footprint of C155155)", "inductor molded power shielded", -5.9, 5.9)
    L.append(_rect(-5.5, -5.0, 5.5, 5.0, "F.Fab"))
    L.append(_rect(-5.9, -5.3, 5.9, 5.3, "F.CrtYd", 0.05))
    for sy in (-1, 1):
        L.append(_line(-2.05, sy * 5.12, 2.05, sy * 5.12))
    for num, x in (("1", -4.0), ("2", 4.0)):
        L.append(f'\t(pad "{num}" smd roundrect (at {x:.3f} 0) (size 3.3 3.7) (layers "F.Cu" "F.Paste" "F.Mask") (roundrect_rratio 0.1))')
    L.append(f'\t(fp_text user "${{REFERENCE}}" (at 0 0 0) (layer "F.Fab") {_font(0.8, 0.12)})')
    L.append(_model("Inductor_SMD.3dshapes/L_APV_APH1040.step"))
    L += ["\t(embedded_fonts no)", ")"]
    return "\n".join(L) + "\n"


SMD_FOOTPRINTS = {"TI_RYQ0021A_VQFN-HR-21_3x5mm_P0.5mm": ryq21, "L_TMPC1004H_11x10mm": tmpc1004}


def build():
    os.makedirs(LIBDIR, exist_ok=True)
    items = [(name, wire_pads(name, *args)) for name, args in WIRE_PADS.items()]
    items += [(name, fn(name)) for name, fn in SMD_FOOTPRINTS.items()]
    for name, txt in items:
        path = os.path.join(LIBDIR, name + ".kicad_mod")
        if not os.path.exists(path) or open(path).read() != txt:
            open(path, "w").write(txt)
    return LIBDIR


if __name__ == "__main__":
    print("footprints ->", os.path.abspath(build()))
