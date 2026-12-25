#!/usr/bin/env python3
"""Export the rib hood as one STL per part group, then build a Blender file (one object per part,
colored, grouped in collections) and a colored GLB.

Usage:  python3 breakout_export.py [L_in] [OUT_DIR] [--assembled] [--flat]   (L_in: any length in inches, default 48)
        --flat: the FLAT hood (hood_flat.scad: 4 ribs, no top beam, low control module)
Writes: out/<view>/*.stl, out/rib<L>_<view>.blend, out/rib<L>_<view>.glb       (view: breakout, or assembled)
        (--flat: out/flat_<view>/*.stl, out/flat<L>_<view>.blend / .glb)
        with OUT_DIR: OUT_DIR/<view>/*.stl, OUT_DIR/<view>.blend, OUT_DIR/<view>.glb
Needs:  openscad, blender (on PATH).
"""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
FLAT = "--flat" in sys.argv
SCAD = os.path.join(HERE, "hood_flat.scad" if FLAT else "hood_rib.scad")
VIEW = "assembled" if "--assembled" in sys.argv else "breakout"
PRE = "flat" if FLAT else "rib"
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
L_IN = float(ARGS[0]) if ARGS else 48.0
DEST = ARGS[1] if len(ARGS) > 1 else None
OUT = os.path.join(DEST, VIEW) if DEST else os.path.join(HERE, "out", f"flat_{VIEW}" if FLAT else VIEW)
TAG = f"{L_IN:g}"

AL, AL2, DARK, STEEL = (0.80, 0.81, 0.83), (0.72, 0.73, 0.76), (0.12, 0.12, 0.13), (0.66, 0.67, 0.70)
# part name (the S("...") tags in hood_rib.scad / topbox.scad) -> (collection, RGBA)
PARTS = {
    "side_L_front": ("Frame", (*AL, 1)), "side_L_back": ("Frame", (*AL, 1)),
    "end_cap_left": ("Frame", (*AL2, 1)), "end_cap_right": ("Frame", (*AL2, 1)),
    "rib_0": ("Frame", (*AL, 1)), "rib_1": ("Frame", (*AL, 1)), "rib_2": ("Frame", (*AL, 1)), "rib_3": ("Frame", (*AL, 1)),
    "beam": ("Frame", (*AL, 1)), "beam_plugs": ("Frame", (0.08, 0.08, 0.09, 1)), "rib_caps": ("Frame", (0.09, 0.09, 0.10, 1)),
    "plate": ("Plate and window", (0.13, 0.13, 0.14, 1)), "vhb_tape": ("Plate and window", (0.55, 0.60, 0.70, 1)),
    "window": ("Plate and window", (0.70, 0.88, 1.00, 0.35)), "driver_cover": ("Electronics", (0.10, 0.10, 0.11, 1)),
    "led_strips": ("Electronics", (0.96, 0.96, 0.94, 1)), "driver_pcb": ("Electronics", (0.08, 0.38, 0.16, 1)),
    "brain_pcb": ("Electronics", (0.10, 0.20, 0.55, 1)), "panel_pcb": ("Electronics", (0.15, 0.40, 0.20, 1)),
    "lead_12v": ("Electronics", (0.10, 0.10, 0.10, 1)),
    "module_base": ("Control module", (*DARK, 1)), "module_pad": ("Control module", (0.30, 0.30, 0.32, 1)),
    "module_front_roof": ("Control module", (0.16, 0.16, 0.18, 1)), "module_rear_roof": ("Control module", (0.16, 0.16, 0.18, 1)),
    "button_caps_pipes": ("Control module", (0.05, 0.05, 0.05, 1)),
    "edge_top_bolts": ("Fasteners", (*STEEL, 1)), "standoffs": ("Fasteners", (0.80, 0.65, 0.25, 1)),
    "washers": ("Fasteners", (0.93, 0.93, 0.88, 1)), "window_screws": ("Fasteners", (0.30, 0.30, 0.32, 1)),
    "eye_bolts": ("Fasteners", (*STEEL, 1)), "end_rib_bolts": ("Fasteners", (*STEEL, 1)),
    "nuts": ("Fasteners", (0.30, 0.30, 0.32, 1)), "roof_screws": ("Fasteners", (*STEEL, 1)),
    "driver_screws": ("Fasteners", (*STEEL, 1)), "window_feet": ("Fasteners", (0.12, 0.12, 0.13, 1)),
}
if not FLAT:   # rib module wiring + screws (topbox.scad)
    PARTS.update({"module_cables": ("Electronics", (0.25, 0.25, 0.28, 1)), "module_screws": ("Fasteners", (*STEEL, 1))})
if FLAT:   # 4 ribs, no beam; the flat control module (topbox_flat.scad tf_S tags)
    for k in ("beam", "beam_plugs", "brain_pcb", "panel_pcb", "module_pad", "module_front_roof", "module_rear_roof", "roof_screws"):
        PARTS.pop(k)
    PARTS.update({"module_lid": ("Control module", (0.15, 0.16, 0.18, 1)), "control_pcb": ("Electronics", (0.08, 0.36, 0.17, 1)),
                  "module_cables": ("Electronics", (0.25, 0.25, 0.28, 1)), "module_screws": ("Fasteners", (0.08, 0.08, 0.09, 1))})
BREAKOUT_ONLY = ("edge_top_bolts", "standoffs", "washers", "window_screws", "eye_bolts", "end_rib_bolts", "nuts", "driver_screws")
if VIEW == "assembled":   # assembled: the fasteners as one group, plus the strip / power wiring
    PARTS = {k: v for k, v in PARTS.items() if k not in BREAKOUT_ONLY}
    PARTS["fasteners"] = ("Fasteners", (*STEEL, 1))
    PARTS["wiring"] = ("Electronics", (0.30, 0.30, 0.32, 1))


def export(name):
    out = os.path.join(OUT, f"{name}.stl")
    r = subprocess.run(["openscad", "-o", out, "-D", f'view="{VIEW}"', "-D", f'part="{name}"', "-D", f"L_in={L_IN:g}", SCAD],
                       capture_output=True, text=True)
    ok = r.returncode == 0 and os.path.exists(out) and os.path.getsize(out) > 0
    print(("ok   " if ok else "FAIL ") + name, flush=True)
    return name if ok else None


BLENDER = r'''
import bpy, json, sys
args = json.loads(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
cols = {}
for name, (col, rgba, path) in args["parts"].items():
    if col not in cols:
        c = bpy.data.collections.new(col); bpy.context.scene.collection.children.link(c); cols[col] = c
    bpy.ops.wm.stl_import(filepath=path)
    ob = bpy.context.selected_objects[0]
    ob.name = name; ob.data.name = name
    for c in ob.users_collection: c.objects.unlink(ob)
    cols[col].objects.link(ob)
    ob.scale = (0.001, 0.001, 0.001)          # mm -> m
    m = bpy.data.materials.new(name)
    if not m.node_tree: m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgba
    b.inputs["Alpha"].default_value = rgba[3]
    b.inputs["Metallic"].default_value = 0.8 if col in ("Frame", "Fasteners") else 0.0
    b.inputs["Roughness"].default_value = 0.35 if col in ("Frame", "Fasteners") else 0.6
    if rgba[3] < 1: m.surface_render_method = "BLENDED"
    m.diffuse_color = rgba
    ob.data.materials.append(m)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")   # each part pivots on itself
bpy.ops.wm.save_as_mainfile(filepath=args["blend"])
bpy.ops.export_scene.gltf(filepath=args["glb"], export_format="GLB")
'''


def main():
    os.makedirs(OUT, exist_ok=True)
    with ThreadPoolExecutor(max_workers=6) as ex:
        done = [n for n in ex.map(export, PARTS) if n]
    parts = {n: (PARTS[n][0], PARTS[n][1], os.path.join(OUT, f"{n}.stl")) for n in done}
    blend = os.path.join(DEST, f"{VIEW}.blend") if DEST else os.path.join(HERE, "out", f"{PRE}{TAG}_{VIEW}.blend")
    glb = os.path.join(DEST, f"{VIEW}.glb") if DEST else os.path.join(HERE, "out", f"{PRE}{TAG}_{VIEW}.glb")
    for f in (blend, blend + "1"):
        if os.path.exists(f):
            os.remove(f)                      # no .blend1 backup
    script = os.path.join(OUT, "_build_blend.py")
    with open(script, "w") as f:
        f.write(BLENDER)
    subprocess.run(["blender", "-b", "--factory-startup", "-P", script, "--",
                    json.dumps({"parts": parts, "blend": blend, "glb": glb})], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    os.remove(script)
    print(f"{len(done)}/{len(PARTS)} parts -> {blend}, {glb}")


if __name__ == "__main__":
    main()
