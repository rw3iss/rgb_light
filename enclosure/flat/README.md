# AquaLight flat hood: enclosure and build guide

The flat hood is the rib-frame hood ([../rib/README.md](../rib/README.md)) **without the top beam**.
The frame, plate, window, strips, driver, driver cover, end caps, edge-bolt stacks, sealing and safety
are the same as in the rib-frame hood. This guide gives only the differences; for everything else,
use the rib-frame guide.

| | Rib-frame hood | **Flat hood** |
|---|---|---|
| Ribs | 4: ends + L/3 + 2L/3 | **4 at an equal pitch** (15.75 in at 48 in) |
| Top beam | 1/2 in tube on the middle ribs, top 1.875 in | **None.** The highest point is the rib top, **1.375 in** |
| Hang points | M5 eye bolts through beam + rib + plate (L/3, 2L/3) | **M5 eye bolts through rib + plate, in ribs 2 and 3** (L/3 from each end) |
| Control module | 3 in wide, 2 roofs, clamped by the beam; 1.66 / 1.875 / 1.70 in | **One low module, 3.7 in long: 1.0 in at the front and back lips, flat 1.375 in top**, held by **4 M3 screws through the plate only** |
| Boards in the module | Brain rev A.1 + panel rev H + panel cable | **CONTROL rev A** (`hardware/control`): brain + buttons + LEDs on one board, parts up |
| Antenna | PCB antenna on the brain, 15 mm over the back L | **FPC antenna on the lid underside, 15 mm over the plate** (ESP32-C3-WROOM-02U, U.FL) |
| 12 V lead | Through the module back wall | **Centered at the back, straight back and low** (center 26.6 mm, on the back floor), clamped in a smooth cowl split at the flat seam |
| Edge bolts (L-duct + window) | At the ribs, the center, then ≤ 8 in: 7 per side (48 in) | **At the 4 ribs + the middle of each rib bay**: 7 per side, 7.875 in apart (48 in); the middle one is at L/2. Every one not at a rib is a plain flush M4 flat head; none holds the module |
| Lengths | 12 in and up | **15 in and up** (the module needs the center rib bay) |

First build: **46 3/8 in** ([build/46.375in/](build/46.375in/README.md)). The images are the 48 in
reference size (also 24 in).

![assembled 48 in](images/flat48_assembled.png)

![control module](images/flatbox_assembly.png)

![I/O face](images/flatbox_face.png)

![center section](images/flat_center.png)

| View | Image |
|---|---|
| Assembled 24 in | [images/flat24_assembled.png](images/flat24_assembled.png) |
| Exploded / broken out 48 in | [images/flat48_exploded.png](images/flat48_exploded.png) · [images/flat48_breakout.png](images/flat48_breakout.png) |
| Broken out / assembled 48 in, 3D (one object per part, colored, in collections) | `../cad/out/flat48_breakout.blend` / `.glb` / `../cad/out/flat_breakout/*.stl` · `../cad/out/flat48_assembled.blend` / `.glb` / `../cad/out/flat_assembled/*.stl`. Rebuild: `python3 ../cad/breakout_export.py [L_in] [--assembled] --flat` |
| Section through rib 3 (eye bolt) / center section (module, driver) | [images/flat_section.png](images/flat_section.png) · [images/flat_center.png](images/flat_center.png) |
| Top / bottom 48 in | [images/flat48_top.png](images/flat48_top.png) · [images/flat48_bottom.png](images/flat48_bottom.png) |
| Control module: on the hood / I/O face / see-through / lid off / exploded / section | [images/flatbox_assembly.png](images/flatbox_assembly.png) · [images/flatbox_face.png](images/flatbox_face.png) · [images/flatbox_see.png](images/flatbox_see.png) · [images/flatbox_inside.png](images/flatbox_inside.png) · [images/flatbox_exploded.png](images/flatbox_exploded.png) · [images/flatbox_section.png](images/flatbox_section.png) |
| Layout drawing (2D, approved) | [images/flat_mock.png](images/flat_mock.png) |
| Cut sheets | [images/cutsheet_flat48.png](images/cutsheet_flat48.png) · [images/cutsheet_flat24.png](images/cutsheet_flat24.png); 1:1 SVG / DXF: `../cad/out/cutsheet_flat{48,24}.svg/.dxf` |
| Module STLs | `../cad/out/flatbox_lid.stl`, `flatbox_base.stl`, `flatbox_caps.stl` (4 hexagon caps + 2 light pipes) |
| Fastener layout drawing: 4 ribs, edge bolts at the ribs + mid-bay, module fixing, stacks (`../cad/mock_fasteners.py`) | [images/fastener_mock.png](images/fastener_mock.png) |
| Driver cover, rib-end cap, window foot STLs | `../cad/out/driver_cover.stl`, `../cad/out/rib_cap.stl` (print 8), `../cad/out/window_foot.stl` (TPU 95A, one per window screw: 14 + spares; the hood stands on them on the tank rim) |

### Any length

`python3 enclosure/cad/render.py --length "46 3/8" --flat` writes `enclosure/flat/build/<length>in/`: all
views, the 1:1 cut sheet, the STLs (driver cover, rib-end cap, module lid / base / caps), the 3D files
broken out and assembled, and a `README.md` with every cut length and hole position.

| Item | Rule |
|---|---|
| Side L, plate, window, strips, driver | Same as the rib-frame hood |
| Driver revision | Rev F (`hardware/driver15`, 15 V in, buck-boost; drawn by default) or rev E (`hardware/driver`, 12 V): same outline, holes, sockets and cover. `DRV_REV` in `hood_rib.scad`. Comparison: [images/driver_revE_vs_revF.png](images/driver_revE_vs_revF.png), `../../hardware/images/driver_revE_vs_revF.png` |
| Ribs | 4, equal pitch: end ribs centered 3/8 in from each end face, 2 more at (L − 3/4 in) / 3 steps |
| Edge bolts | At the 4 rib ends + the middle of each rib bay: 7 per side (half the rib pitch: 7.875 in at 48 in) |
| Module screws | Front: 2 × M3 through the plate only, at x = L/2 ± 34 mm, y = 40 mm. Back: the 2 back driver screws (x = L/2 ± 20 mm, y = 112.75 mm) |
| Eye bolts | Ribs 2 and 3 |
| Control module, driver, cable hole | At the hood center |

The model stops with an error (assert) if the center rib bay is too narrow for the module (under 24 in).

---

## 1. Dimensions

| | 24 in | 46 3/8 in | 48 in |
|---|---|---|---|
| Rib centers (in) | 0.375, 8.125, 15.875, 23.625 | 0.375, 15.583, 30.792, 46 | 0.375, 16.125, 31.875, 47.625 |
| Rib pitch | 7.75 in | 15.208 in | 15.75 in |
| Edge bolts per side (ribs + mid-bay) | 7: 0.375, 4.25, 8.125, 12, 15.875, 19.75, 23.625 | 7: 0.375, 7.979, 15.583, 23.188, 30.792, 38.396, 46 | 7: 0.375, 8.25, 16.125, 24, 31.875, 39.75, 47.625 |
| Window screws (total) | 14 | 14 | 14 |
| Eye bolts (ribs 2, 3) | 8.125, 15.875 | 15.583, 30.792 | 16.125, 31.875 |
| Height: L / ribs / module lips / module top | 0.875 / 1.375 / 1.0 / 1.375 in | same | same |

Everything else (strips, center gap, loads, fuse, supply, heat): [rib-frame §2 and §9](../rib/README.md#2-dimensions).
Heat: the module covers 94 × 152 mm of the plate (the rib-frame module covered 76 × 114 mm), about
+0.5 °C more; the open plate between the ribs is the same.

### Heights (from the window bottom)

| Level | in | mm |
|---|---|---|
| L top = rib bottom | 0.875 | 22.2 |
| Module skirt on the L legs (1/8 in) = slope foot | 1.000 | 25.4 |
| Board (CONTROL rev A, parts up) | 0.906–0.969 | 23.0–24.6 |
| FPC antenna (lid underside) | 1.295 | 32.9 (15 mm over the plate) |
| **Rib top = module top = highest point** | **1.375** | **34.9** |
| Eye bolt top (M5, 15 mm eye) | ~2.4 | ~60 |

---

## 2. Metal changes from the rib-frame cut list

| Part | Change |
|---|---|
| E Rib | **4 pcs**, same 6.0 in with 45° miters. Ribs 2 and 3: 5.3 mm through both walls at y = 3.0 in (eye bolt). End ribs: as before |
| F Beam | **None** (no beam, no beam plugs) |
| C Side L | Edge holes at the ribs + mid-bay, 7 per leg (§1, cut sheet). Countersink the 3 mid-bay holes for M4 flat heads |
| A Plate | Edge holes at the ribs + mid-bay; eye-bolt holes 5.3 mm at ribs 2 and 3; cable hole 3/8 in at x = L/2, y = 128 mm; driver: the 2 front holes tapped M3 (x = L/2 ± 20 mm, y = 39.65 mm, driver rev E / F), the **2 back holes 3.4 mm** (y = 112.75 mm, shared with the module); **2 × 3.4 mm, countersunk from below** (90°, 6.3 mm) for the front module screws at x = L/2 ± 34 mm, y = 40 mm (between the strip lanes) |
| B Window | 14 holes (7 per side) |

1/2 in tube: 4 × 6.0 in = 24 in (one 4 ft piece).

---

## 3. Control module (3D printed)

| Item | Value |
|---|---|
| Size | **94 mm (3.7 in)** along the hood at the foot, the full **6.0 in** across (front face to back face); flat top 76 × 101 mm (inside the crest blends) |
| Shape | In plan: a flat front and back (±25 mm, at the L outer faces), straight sides, and **superellipse corners** (22 × 40 mm at the foot, exponent 2.6) that meet the flats with zero curvature, so there is no crease anywhere. A 1/8 in vertical skirt on each L top leg, then a **30° slope** up to the **flat top at the rib top (1.375 in)**. Sides: vertical skirt on the plate, then a 60° slope. The lip and the crest are **curvature-continuous blends** (quintic Bézier, flat at both ends): the lip rolls over 1.2 mm of skirt and 2.6 mm of slope; the crest starts 3.6 mm down the face and rolls 9 mm onto the top (3.6 mm at the sides). The I/O face stays flat from s = 2.6 to 15.45 mm. Modeled with 66 profile levels × 196 plan points, so the printed surface shows no facets |
| Parts | **Base** (on the hood), **lid**, 4 button caps, 2 light pipes |
| Base | One piece, printed floor down. Skirt on the front and back L legs (1/8 in) and on the plate between them; 1.2 mm floor on the plate; **1.2 mm floor over the back L leg** (full width of the module), joined to the plate floor by a 1.3 mm step wall at the leg edge; **floor wings over the front L leg beside the board** (open under the board: the board front is 0.8 mm over the leg, put Kapton tape on the leg); 4 board posts with **M3 × 4 heat-set inserts**; **4 columns** from the plate to the lid (an M3 × 4 insert at each end); the low part of the 12 V cowl (below the seam); cable bushing into the plate hole; alignment lip inside the lid side walls |
| Lid | Shell, 2.0 mm walls, **all above the flat seam plane** (nothing goes under the cowl or below the seam). The front slope is the **I/O face**. 4 countersunk holes in the flat top (lid screws), the 12 V cowl above the seam, engraved legends. The lips are plain: no bolts at the lips |
| Fixing | **Nothing goes through the L-ducts or the window for the module.** 4 base columns (7 mm). **Front 2** at x = ±34 mm, y = 40 mm (between the strip lanes): **M3 × 6 flat heads from under the plate, countersunk flush in the plate** (plate only) into the column bottom inserts. Flush, so the driver cover wall passes under them. **Back 2** at x = ±20 mm, y = 112.75 mm, **on the back driver holes**: the driver's back screws are **M3 × 14** pan heads from below, through the driver cover posts, the driver and the plate (3.4 mm) into the column bottom inserts. One screw holds the cover, the driver and the module base. The 2 front driver screws stay M3 × 10 into the tapped plate. **Lid: 4 × M3 × 6 flat heads**, flush in the flat top, into the column top inserts. The base floors sit on the L legs (no fixing there); the center edge bolts under them are plain flush flat heads. 2 flush flat heads show under the plate, between the strip lanes |
| I/O face | Left to right, on an **equal 9 mm pitch**: **PWR, MODE, (STATUS over NET), +, −**. Caps: regular hexagons (3 mm sides, 5.2 × 6.0 mm), point up and down, corners rounded 0.8 mm, top edge rounded 0.4 mm, **0.5 mm proud** (switch travel 0.25 mm + 0.25 mm), top parallel to the face. PWR and − are 1.5 mm lower on the slope than MODE and + (s = 9.5 / 11.0 mm up the slope from the lip edge; rev 1 was 3 mm higher. This is the lowest: the PWR and − switch tops are 0.3 mm under the lid). LED windows: flat hexagons 3.6 × 1.3 mm, pointed left and right, STATUS at s = 12.0, NET at s = 9.0 (3.0 mm under STATUS). Engraved legends: PWR / MODE / + / − under each cap; STATUS above, NET below the LEDs (about 1.2 mm from the window, the same gap as the button legends) |
| Caps, pipes | Caps: vertical hexagon prisms, guided by the lid holes (**0.12 mm clearance per side**: tight, no wobble, for resin; for FDM set `TF_CAP_CL` to 0.15–0.2), 2 side tabs under the lid (no tab up or down the slope, so the caps can sit low; 0.8–1.5 mm play), on the switch plungers. Pipes: clear, from the LED to flush with the face, flange under the lid |
| Board | **CONTROL rev A, 56 × 76 mm, parts up**, on the 4 posts (M3 × 6 pan heads), 0.8 mm over the front L leg. Front corners cut to follow the nose. 4 TS-1187A switches and 2 LEDs under the face; WROOM-02U with U.FL; J4 bus (side-entry XH 6) and USB-C on the back edge. See `hardware/control/README.md` |
| 12 V input | 2-core 16 AWG lead (~6 mm OD) **centered**, **straight back, level**, center 26.6 mm high (0.2 mm over the back floor; the top of the lead is 5.3 mm under the module top). A smooth **cowl** blends from the rear slope to a rounded ring 1.2 mm behind the back face. The flat seam splits it: the base has the low part, the lid the rest (with most of the 6 mm hole); the lid clamps the lead onto the base floor (strain relief). Inside: the jacket ends 20 mm in, past the cowl, the 2 cores go down the bushing to the driver J1. Outside: inline ATM fuse holder + XT60, as the rib-frame hood |
| Cables | 12 V cores + bus cable (J4 → driver J2) down the bushing in the 3/8 in plate hole (x = 0, y = 128 mm, over the driver back notch: rev E and F are the same). U.FL cable from the module to the FPC antenna on the lid underside (x ±20, y 97–107 mm) |
| Material | PETG or ASA (not PLA), about 60 g. 0.2 mm layers, 4 walls, 30 % infill |

Why these heights: the front and back slopes start on the 1/8 in skirt (1.0 in) and rise at 30° to
the rib top. The buttons can only be on the upper half of the slope: the switch must be under the cap on
the flat board. The board is as low as it can be: 0.8 mm over the front L leg.

Print: **lid right side up, flat on the seam plane**, tree supports **inside only** (under the top); the outside
surfaces need no support. The cowl overhangs are under 35° (no support). Base: one piece, floor down (the back L floor bridges 17 mm over the leg recess: fine in PETG). Caps: on the flange. Pipes: clear PETG, on the flange (`flatbox_caps.stl` has both: print the pipes in clear and the caps in black, or split the file).

Service: remove the 4 lid screws on the top, lift the lid (the board is on the base). The base comes
off only with the window off (4 screws under the plate).

Layout (from above, front at the bottom):

```
 back       ___________________________
           /           lead           \    30 deg rear slope, 12 V lead centered
          /    \______ ‖ __________/   \   no bolts at the lips
          | x  FPC antenna (lid)      x |   x = column: lid screw on top, base screw
          |        (plate hole)         |       from under the plate (4)
          |  ┌── CONTROL rev A ──────┐  |   flat top 1.375 in = rib top
          |  │ J4 bus   USB  U3 .UFL │  |
          |  │    BT1  buck  RTC     │  |
          |x │                       │ x|
          \  └─┐                  ┌──┘  /
           \   └────────────────┘      /   30 deg I/O face
 front      \ PWR MODE  ◇◇  +   −     /     ◇◇ = STATUS over NET
             ‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾‾
```

### Antenna

| Direction | What is there |
|---|---|
| Up | 2.0 mm lid (plastic) |
| Down | 15 mm of air and plastic, then the plate (the board is not under the antenna) |
| Front | The board, 20 mm away (ground plane at 24.6 mm) |
| Back | The rear slope (plastic), then open air behind the tank |
| Sides | Plastic walls; the nearest ribs are ~5.8 in (48 in hood) beyond the module ends |

Check the RSSI in the app (better than −70 dBm is good). If the range is low, a small external 2.4 GHz
antenna on the U.FL cable can go out through the rear slope: no board change.

---

## 4. Parts and cost changes (USD)

From the rib-frame list ([§6](../rib/README.md#6-parts-and-cost-usd-2026-big-box--amazon--online-metal-supplier)):

| Item | Change |
|---|---|
| 1/2 in square tube | 24 in (4 ribs), no beam: the same 4 ft piece |
| Tube end plugs | None (−$4) |
| M4 × 12 hex standoffs | 14 (7 per side) |
| M3 screws (module, driver) | 4 × M3 × 6 flat heads (lid), 2 × M3 × 6 flat heads (base front, from under the plate, countersunk flush); driver: 2 × M3 × 10 (front, tapped plate) + 2 × M3 × 14 (back, into the module columns) |
| M5 eye bolts | ≥ 30 mm thread is enough (no beam) |
| Heat-set inserts | 12 × M3 × 4: 4 board posts + 2 per column (4 columns); M3 × 6 pan heads × 4 for the board |
| Foam pad | None |
| FPC antenna, 2.4 GHz, U.FL, adhesive, ~40 × 10 mm (+ U.FL cable ~100 mm if not attached) | +$3 |
| PETG / ASA | ~60 g module + driver cover + 8 rib-end caps |
| Boards | CONTROL rev A instead of brain + panel + the panel cable (`hardware/README.md`). **Not ordered** |

Totals: within a few dollars of the rib-frame hood.

---

## 5. Build steps (differences from the rib-frame guide §8)

1. **Metal** (§8.1): cut **4 ribs**, no beam. Drill the eye-bolt holes in ribs 2 and 3. The L legs and
   the window: 7 holes per side (ribs + mid-bay). Countersink the 3 mid-bay holes in the L.
   Plate: 2 × 3.4 mm front module holes; driver holes: tap the 2 front ones M3, drill the 2 back ones 3.4 mm.
2. **Frame, plate, strips** (§8.2–8.3): the same. The driver goes on after the module base (step 4.3): its back screws go into the base.
3. **Ribs** (§8.4): all 4 ribs with their rib-end edge bolts. Ribs 2 and 3: M5 eye bolt (collar on the
   rib top) through the rib, the spacer stack and the plate, nyloc below. 8 rib-end caps. Mid-bay edge
   bolts: M4 flat heads, flush (the module floors sit on the center ones).
4. **Control module**:
   1. Print the base, lid, caps and pipes. Press the M3 inserts: 4 in the board posts, 2 in each
      column (top and bottom).
   2. Kapton tape on the front L top leg under the board front (over the front center flat head).
   3. Base on the hood: skirt on the L legs, bushing into the plate hole. Pull the driver wires (12 V,
      bus) up through the bushing. From under the plate (window off): 2 × M3 × 6 flat heads (countersunk,
      flush) up through the plate into the front column inserts. Then the driver and its cover (§8.3): 2 × M3 × 10
      at the front into the tapped plate, 2 × M3 × 14 at the back up into the back column inserts.
   4. Flash the board first (USB-C on its back edge; OTA after). Board on the 4 posts (M3 × 6 pan
      heads). Bus XH 6 into J4. Antenna cable into the U.FL. Stick the FPC antenna under the lid top
      (x ±20 mm, y 100–110 mm from the front face, the marked area).
   5. 12 V lead: lay it in the low half of the cowl, on the back floor, jacket 20 mm inside; the 2 cores down the
      bushing to the driver J1. Outside: fuse holder in the + wire, XT60.
   6. Caps into the face holes and pipes into the LED windows from inside. Lid onto the base (the side
      lip locates it). Every cap must click with a light press.
   7. 4 × M3 × 6 flat heads through the lid top into the column top inserts. Snug only.
5. **Window** (§8.6): the same.

Checklist additions: 4 ribs at an equal pitch, eye bolts in ribs 2 and 3, 8 rib-end caps; no beam;
7 edge bolts per side; module and driver screws snug (2 + 4 under the plate, 4 on top); caps click; LEDs visible; RSSI checked.

## 6. Hanging

Two cables to the M5 eye bolts in **ribs 2 and 3** (L/3 from each end). Load path: eye bolt → rib →
spacer → plate → VHB + rib-end bolts → side L. Hang
4–8 in above the water. Rim mount: as the rib-frame hood.

Do not lift the hood by the control module. Lift it by the L sides or by 2 ribs.

## 7. CAD files

| File | Content |
|---|---|
| `../cad/hood_flat.scad` | The flat hood: `hood_rib.scad` with `flat = true`. Same parameters and views (`L_in`, `view`, …) |
| `../cad/hood_rib.scad` | `flat` switches: `RIBX` (4 at equal pitch), `EYE_P` (ribs 2, 3), `EDGE_X` (ribs + mid-bay), `MODC_P` (4 module screw holes in the plate), no beam |
| `../cad/topbox_flat.scad` | The module: `TF_*` (profile: `TF_ZF` foot, `TF_ZT` top, `TF_SL` / `TF_SS` slopes, `TF_MX` / `TF_CRX` / `TF_CRY` / `TF_SE` plan corners, `TF_LIPV` / `TF_LIPS` / `TF_CRS` / `TF_CRT` / `TF_CRTS` blends, `TF_T` walls, `TF_SEAM`), columns `TF_COL` / `TF_COL_D` / `TF_INS` / `TF_LSCR` / `TF_BSCR`, board `TF_PCB0`, `TF_BOUT`, `TF_BHOLE`, `TF_BPARTS`, face `TF_P`, `TF_BTN`, `TF_LED`, `TF_BSIDE`, L floors `TF_LFL` / `TF_STEP` (`tf_lfloors`), lead `TF_LEADZ`, cowl `TF_COWL`, antenna `TF_ANT`. Views (`tf_view`): `assembly`, `see`, `exploded`, `inside`, `face`, `section`, `lid`, `base`, `caps`, `print` |
| `../cad/mock_flat.py` | The 2D layout drawing (`images/flat_mock.png`) |
| `../cad/render.py` | `python3 enclosure/cad/render.py flat` (or `flat-box`, `flat-center`, `flat-stl`, `flat-cutsheet`, …). `--length <L> --flat`: one length in `build/<L>in/` |
| `../cad/breakout_export.py` | `--flat`: STLs per part + Blender + GLB |

Board data: CONTROL rev A (`hardware/control`). If the board changes, edit `TF_BOUT`, `TF_BHOLE`,
`TF_BPARTS`, `TF_UFL` (board coordinates; module x = 28 − board x, y = board y + 4) and re-run
`python3 enclosure/cad/render.py flat`.
