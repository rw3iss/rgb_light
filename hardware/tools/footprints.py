"""
Project footprint library AquaLight.pretty (hardware/lib/AquaLight.pretty): footprints that KiCad does not ship.

- WirePads_1x{n}_P{p}mm_D{d}mm: a row of plated holes for soldered wires (no connector body, flat).
  Pad 1 is a rounded square. Fab circles show the wire insulation; the courtyard covers the pads only.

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


def build():
    os.makedirs(LIBDIR, exist_ok=True)
    for name, args in WIRE_PADS.items():
        path = os.path.join(LIBDIR, name + ".kicad_mod")
        txt = wire_pads(name, *args)
        if not os.path.exists(path) or open(path).read() != txt:
            open(path, "w").write(txt)
    return LIBDIR


if __name__ == "__main__":
    print("footprints ->", os.path.abspath(build()))
