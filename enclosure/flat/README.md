# AquaLight flat hood: enclosure and build guide

The flat hood is the rib-frame hood ([../rib/README.md](../rib/README.md)) **without the top beam**.
The frame, plate, window, strips, driver, driver cover, end caps, edge-bolt stacks, sealing and safety
are the same as in the rib-frame hood. This guide gives only the differences; for everything else,
use the rib-frame guide.

| | Rib-frame hood | **Flat hood** |
|---|---|---|
| Ribs | 4: ends + L/3 + 2L/3 | **6 at an equal pitch** (ends + 4; 9.45 in at 48 in) |
| Top beam | 1/2 in tube on the middle ribs, top 1.875 in | **None.** The highest point is the rib top, **1.375 in** |
| Hang points | M5 eye bolts through beam + rib + plate (L/3, 2L/3) | **M5 eye bolts through rib + plate, in ribs 2 and 5** (0.2 L from each end) |
| Control module | 3 in wide, 2 roofs, clamped by the beam; 1.66 / 1.875 / 1.70 in | **One low module, 3.7 in long: 1.0 in at the front and back lips, flat 1.375 in top**, held by 4 M4 bolts |
| Boards in the module | Brain rev A.1 + panel rev H + panel cable | **CONTROL rev A** (`hardware/control`): brain + buttons + LEDs on one board, parts up |
| Antenna | PCB antenna on the brain, 15 mm over the back L | **FPC antenna on the lid underside, 15 mm over the plate** (ESP32-C3-WROOM-02U, U.FL) |
| 12 V lead | Through the module back wall | **Centered in the rear slope**, pointing forward and 10° down |
| Lengths | 12 in and up | **24 in and up** (the module needs the center rib bay) |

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
| Section through rib 5 (eye bolt) / center section (module, driver) | [images/flat_section.png](images/flat_section.png) · [images/flat_center.png](images/flat_center.png) |
| Top / bottom 48 in | [images/flat48_top.png](images/flat48_top.png) · [images/flat48_bottom.png](images/flat48_bottom.png) |
| Control module: on the hood / I/O face / see-through / lid off / exploded / section | [images/flatbox_assembly.png](images/flatbox_assembly.png) · [images/flatbox_face.png](images/flatbox_face.png) · [images/flatbox_see.png](images/flatbox_see.png) · [images/flatbox_inside.png](images/flatbox_inside.png) · [images/flatbox_exploded.png](images/flatbox_exploded.png) · [images/flatbox_section.png](images/flatbox_section.png) |
| Layout drawing (2D, approved) | [images/flat_mock.png](images/flat_mock.png) |
| Cut sheets | [images/cutsheet_flat48.png](images/cutsheet_flat48.png) · [images/cutsheet_flat24.png](images/cutsheet_flat24.png); 1:1 SVG / DXF: `../cad/out/cutsheet_flat{48,24}.svg/.dxf` |
| Module STLs | `../cad/out/flatbox_lid.stl`, `flatbox_base.stl`, `flatbox_caps.stl` (4 hexagon caps + 2 light pipes + 4 bolt plugs) |
| Driver cover, rib-end cap STLs | `../cad/out/driver_cover.stl`, `../cad/out/rib_cap.stl` (print 12) |

### Any length

`python3 enclosure/cad/render.py --length "46 3/8" --flat` writes `enclosure/flat/build/<length>in/`: all
views, the 1:1 cut sheet, the STLs (driver cover, rib-end cap, module lid / base / caps), the 3D files
broken out and assembled, and a `README.md` with every cut length and hole position.

| Item | Rule |
|---|---|
| Side L, plate, window, strips, driver | Same as the rib-frame hood |
| Ribs | 6, equal pitch: end ribs centered 3/8 in from each end face, 4 more at (L − 3/4 in) / 5 steps |
| Edge bolts | At every rib end, plus the 4 module bolts (L/2 ± 29.5 mm, front and back), then filled so no gap is more than 10 in (48 in: no fill, max gap 9.45 in) |
| Eye bolts | Ribs 2 and 5 |
| Control module, driver, cable hole | At the hood center |

The model stops with an error (assert) if the center rib bay is too narrow for the module (under 24 in).

---

## 1. Dimensions

| | 24 in | 46 3/8 in | 48 in |
|---|---|---|---|
| Rib centers (in) | 0.375, 5.025, 9.675, 14.325, 18.975, 23.625 | 0.375, 9.5, 18.625, 27.75, 36.875, 46 | 0.375, 9.825, 19.275, 28.725, 38.175, 47.625 |
| Rib pitch | 4.65 in | 9.125 in | 9.45 in |
| Edge bolts per side (x, in) | 8: ribs + 10.839, 13.161 | 8: ribs + 22.026, 24.349 | 8: ribs + 22.839, 25.161 |
| Eye bolts (ribs 2, 5) | 5.025, 18.975 | 9.5, 36.875 | 9.825, 38.175 |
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
| E Rib | **6 pcs**, same 6.0 in with 45° miters. Ribs 2 and 5: 5.3 mm through both walls at y = 3.0 in (eye bolt). Ribs 3 and 4: only the 2 edge-bolt holes in the bottom wall. End ribs: as before |
| F Beam | **None** (no beam, no beam plugs) |
| C Side L | Edge holes at the new x (§1, cut sheet). Countersink none at the ribs and none at the 4 module bolts |
| A Plate | Edge holes at the new x; eye-bolt holes 5.3 mm at ribs 2 and 5; driver and cable hole as before |

1/2 in tube: 6 × 6.0 in = 36 in (one 4 ft piece).

---

## 3. Control module (3D printed)

| Item | Value |
|---|---|
| Size | **94 mm (3.7 in)** along the hood at the foot, the full **6.0 in** across (front face to back face); flat top 83 × 119 mm |
| Shape | Elliptical nose at the front and the back (in plan), cut off at the L outer faces. A 1/8 in vertical skirt on each L top leg, then a **30° slope** up to the **flat top at the rib top (1.375 in)**. Sides: vertical skirt on the plate, then a 60° slope. Rounded lip (R 1.5 mm) and crest (R 6 mm), rounded plan corners |
| Parts | **Base** (on the hood), **lid**, 4 button caps, 2 light pipes, 4 bolt plugs |
| Base | Skirt on the front and back L legs (1/8 in) and on the plate between them; 1.2 mm floor on the plate; 4 board posts with **M3 × 4 heat-set inserts**; 4 bolt bosses; cable bushing into the plate hole; alignment lip inside the lid side walls. Open over the L legs (the board front is 0.8 mm over the front leg: put Kapton tape on the leg) |
| Lid | Shell, 2.0 mm walls. The front slope is the **I/O face**. Counterbores for the 4 bolt heads, the 12 V lead sleeve in the rear slope, engraved legends |
| Fixing | **4 × M4 × 16 button heads** at x = ±29.5 mm, 0.40 in from the front and back faces: lid counterbore → lid → base boss → L top leg → VHB → plate → the hood's M4 × 12 hex standoff (5.5 mm of thread). These are 4 of the hood edge bolts. Printed **bolt plugs** cover the heads, flush with the slope |
| I/O face | Left to right, on an **equal 9 mm pitch**: **PWR, MODE, (STATUS over NET), +, −**. Caps: regular hexagons (3 mm sides, 5.2 × 6.0 mm), point up and down, corners rounded 0.5 mm, 0.8 mm proud, top parallel to the face. PWR and − are 1.5 mm lower on the slope than MODE and + (s = 10.5 / 12.0 mm up the slope from the lip edge; rev 1 was 2 mm higher). LED windows: flat hexagons 3.6 × 1.3 mm, pointed left and right, STATUS at s = 13.0, NET at s = 10.0. Engraved legends: PWR / MODE / + / − under each cap; STATUS above, NET below the LEDs |
| Caps, pipes | Caps: vertical hexagon prisms, guided by the lid holes (0.25 mm clearance), 2 side tabs under the lid (no tab up or down the slope, so the caps can sit low; 0.8–1.5 mm play), on the switch plungers. Pipes: clear, from the LED to flush with the face, flange under the lid |
| Board | **CONTROL rev A, 56 × 76 mm, parts up**, on the 4 posts (M3 × 6 pan heads), 0.8 mm over the front L leg. Front corners cut for the front bolts. 4 TS-1187A switches and 2 LEDs under the face; WROOM-02U with U.FL; J4 bus (side-entry XH 6) and USB-C on the back edge. See `hardware/control/README.md` |
| 12 V input | 2-core 16 AWG lead (~6 mm OD) **centered** in the rear slope, 31.4 mm high at the surface, pointing forward and **10° down**; the printed sleeve stands 4 mm out of the slope. Inside: the jacket ends in the sleeve, the 2 cores go down the bushing to the driver J1. Outside: inline ATM fuse holder + XT60, as the rib-frame hood |
| Cables | 12 V cores + bus cable (J4 → driver J2) down the bushing in the 3/8 in plate hole (x = −18 mm, y = 128 mm). U.FL cable from the module to the FPC antenna on the lid underside (x ±20, y 100–110 mm) |
| Material | PETG or ASA (not PLA), about 60 g. 0.2 mm layers, 4 walls, 30 % infill |

Why these heights: the front and back slopes start on the 1/8 in skirt (1.0 in) and rise at 30° to
the rib top. The buttons can only be on the upper half of the slope: the switch must be under the cap on
the flat board. The board is as low as it can be: 0.8 mm over the front L leg.

Print: **lid right side up** (on the seam), tree supports **inside only** (under the top); the outside
surfaces need no support. Base: floor down. Caps: on the flange. Pipes: clear PETG, on the flange. Bolt plugs: flat bottom down (they are in `flatbox_caps.stl`; print the pipes in clear and the rest in black, or split the file).

Service: remove the 4 plugs and the 4 bolts, lift the lid (the board is on the base). The base stays
until the 4 bolts are out.

Layout (from above, front at the bottom):

```
 back       ___________________________
           /  o        lead        o  \     o = module bolt (4), plug flush with the slope
          /    \______ ‖ __________/   \    30 deg rear slope, 12 V lead centered
          |   FPC antenna (lid)         |
          |        (plate hole)         |
          |  ┌── CONTROL rev A ──────┐  |   flat top 1.375 in = rib top
          |  │ J4 bus   USB  U3 .UFL │  |
          |  │    BT1  buck  RTC     │  |
          \  └─┐                  ┌──┘  /
           \ o └────────────────┘    o /   30 deg I/O face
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
| Sides | Plastic walls; the nearest ribs are ~2.9 in (48 in hood) beyond the module ends |

Check the RSSI in the app (better than −70 dBm is good). If the range is low, a small external 2.4 GHz
antenna on the U.FL cable can go out through the rear slope: no board change.

---

## 4. Parts and cost changes (USD)

From the rib-frame list ([§6](../rib/README.md#6-parts-and-cost-usd-2026-big-box--amazon--online-metal-supplier)):

| Item | Change |
|---|---|
| 1/2 in square tube | 36 in (6 ribs), no beam: the same 4 ft piece |
| Tube end plugs | None (−$4) |
| M4 × 12 hex standoffs | 16 (48 in) |
| M4 × 16 button heads (module bolts) | +4, in the M4 assortment |
| M5 eye bolts | ≥ 30 mm thread is enough (no beam) |
| Heat-set inserts | 4 × M3 × 4 (board posts); M3 × 6 pan heads × 4 |
| Foam pad | None |
| FPC antenna, 2.4 GHz, U.FL, adhesive, ~40 × 10 mm (+ U.FL cable ~100 mm if not attached) | +$3 |
| PETG / ASA | ~60 g module + driver cover + 12 rib-end caps |
| Boards | CONTROL rev A instead of brain + panel + the panel cable (`hardware/README.md`). **Not ordered** |

Totals: within a few dollars of the rib-frame hood.

---

## 5. Build steps (differences from the rib-frame guide §8)

1. **Metal** (§8.1): cut **6 ribs**, no beam. Drill the eye-bolt holes in ribs 2 and 5 only. Do not
   countersink the 4 module-bolt holes in the L legs.
2. **Frame, plate, strips, driver** (§8.2–8.3): the same. Do not put the 4 module bolts in yet: thread
   their 4 standoffs on from below with a temporary screw, or hold them when you fit the module.
3. **Ribs** (§8.4): all 6 ribs with their rib-end edge bolts. Ribs 2 and 5: M5 eye bolt (collar on the
   rib top) through the rib, the spacer stack and the plate, nyloc below. 12 rib-end caps.
4. **Control module**:
   1. Print the base, lid, caps, pipes and 4 bolt plugs. Press the 4 M3 inserts into the board posts.
   2. Kapton tape on the front L top leg under the board front (the zone between the 2 front bolt holes).
   3. Base on the hood: skirt on the L legs, bushing into the plate hole. Pull the driver wires (12 V,
      bus) up through the bushing.
   4. Flash the board first (USB-C on its back edge; OTA after). Board on the 4 posts (M3 × 6 pan
      heads). Bus XH 6 into J4. Antenna cable into the U.FL. Stick the FPC antenna under the lid top
      (x ±20 mm, y 100–110 mm from the front face, the marked area).
   5. 12 V lead: through the lid sleeve from outside; strip the jacket inside; the 2 cores down the
      bushing to the driver J1. Outside: fuse holder in the + wire, XT60.
   6. Caps into the face holes and pipes into the LED windows from inside. Lid onto the base (the side
      lip locates it). Every cap must click with a light press.
   7. 4 × M4 × 16 button heads through the lid counterbores into the standoffs. Snug only. Push the 4
      bolt plugs in.
5. **Window** (§8.6): the same.

Checklist additions: 6 ribs at an equal pitch, eye bolts in ribs 2 and 5, 12 rib-end caps; no beam;
module bolts snug, plugs in; caps click; LEDs visible; RSSI checked.

## 6. Hanging

Two cables to the M5 eye bolts in **ribs 2 and 5** (0.2 L from each end). Load path: eye bolt → rib →
spacer → plate → VHB + rib-end bolts → side L. The supports at 0.2 L give less end sag than L/3. Hang
4–8 in above the water. Rim mount: as the rib-frame hood.

Do not lift the hood by the control module. Lift it by the L sides or by 2 ribs.

## 7. CAD files

| File | Content |
|---|---|
| `../cad/hood_flat.scad` | The flat hood: `hood_rib.scad` with `flat = true`. Same parameters and views (`L_in`, `view`, …) |
| `../cad/hood_rib.scad` | `flat` switches: `RIBX` (6 at equal pitch), `EYE_P` (ribs 2, 5), `MODB_P` (4 module bolts), `MAXG` (10 in edge-bolt fill), no beam |
| `../cad/topbox_flat.scad` | The module: `TF_*` (profile: `TF_ZF` foot, `TF_ZT` top, `TF_SL` / `TF_SS` slopes, `TF_MX` / `TF_NC` / `TF_NB` plan nose, `TF_RL` / `TF_RC` rounds, `TF_T` walls, `TF_SEAM`), bolts `TF_BX`, board `TF_PCB0`, `TF_BOUT`, `TF_BHOLE`, `TF_BPARTS`, face `TF_P`, `TF_BTN`, `TF_LED`, `TF_BSIDE`, lead `TF_LEADZ` / `TF_LEADT`, antenna `TF_ANT`. Views (`tf_view`): `assembly`, `see`, `exploded`, `inside`, `face`, `section`, `lid`, `base`, `caps`, `print` |
| `../cad/mock_flat.py` | The 2D layout drawing (`images/flat_mock.png`) |
| `../cad/render.py` | `python3 enclosure/cad/render.py flat` (or `flat-box`, `flat-center`, `flat-stl`, `flat-cutsheet`, …). `--length <L> --flat`: one length in `build/<L>in/` |
| `../cad/breakout_export.py` | `--flat`: STLs per part + Blender + GLB |

Board data: CONTROL rev A (`hardware/control`). If the board changes, edit `TF_BOUT`, `TF_BHOLE`,
`TF_BPARTS`, `TF_UFL` (board coordinates; module x = 28 − board x, y = board y + 4) and re-run
`python3 enclosure/cad/render.py flat`.
