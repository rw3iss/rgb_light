# AquaLight rib-frame hood: enclosure and build guide

The newest AquaLight hood. Two **3/4 × 3/4 × 1/8 in aluminum L-angles** form the long sides, two
short L-angles close the ends. A **2 mm aluminum plate** sits inside the L legs, pressed up under
their top legs with **3M VHB 5952** tape and M4 bolts; the LED strips are on its underside. Four
**1/2 in square-tube ribs** (45° mitered ends) sit across the top on the L top legs, and one
short **1/2 in square-tube beam** runs lengthwise on the two middle ribs only (two eye bolts = hang points; it clamps the control module). The full-size
**1/8 in acrylic window** is under every L bottom edge, flush with the outside, held only by M4
screws from below into hex standoffs: it comes off alone. The **driver** is under the plate in an
LED-free center gap; the **brain and front panel** are in a 3D-printed, 3 in wide **control
module** in the middle third: a printed base sits on the plate between the L top legs, under the
beam (the beam clamps it), with two screw-on roofs flush with the beam top. Only 12 V DC goes into the hood.

A variant without the top beam (6 ribs, low module, one CONTROL board): [../flat/README.md](../flat/README.md).

Lengths: **any length from 12 in** (`L_in`, outer end-cap face to outer end-cap face, 1/16 in steps).
First build: **46 3/8 in** ([build/46.375in/](build/46.375in/README.md)). The images below are the 48 in
reference size (also 24 in and 18 in). Width **6.0 in**, height
**0.875 in** at the L, **1.375 in** over the ribs, **1.875 in** over the beam (middle third only); the module is **1.66 in** at its front edge,
**1.875 in** at the beam (flush with it) and **1.70 in** at its back face.

![assembled 48 in](images/rib48_assembled.png)

![cross-section](images/rib_section.png)

### Any length

`python3 enclosure/cad/render.py --length "46 3/8"` (also `46.375`, `46-3/8`, `1178mm`) writes one folder,
`enclosure/rib/build/<length>in/`: all views (assembled, exploded, breakout, top, bottom, section, center,
electronics, end cap, from below), the 1:1 cut sheet (PNG / SVG / DXF), the driver cover and rib-end cap STLs, the 3D files
broken out and assembled (`breakout.blend` / `.glb` / `breakout/*.stl`, `assembled.blend` / `.glb` / `assembled/*.stl`) and a `README.md` with every cut length and hole position (inches to
1/16 and mm, from the left end face).

What changes with the length (everything else, the 6.0 in width, heights, ribs, end caps, control module
and driver, stays the same):

| Item | Rule |
|---|---|
| Side L, plate | `L` − 1/4 in (inside the two 1/8 in end-cap faces) |
| Window | `L` x 6.0 in |
| Ribs | end ribs centered 3/8 in from each end face; middle ribs at `L`/3 and 2`L`/3 |
| Beam | middle ribs, outer face to outer face: `L`/3 + 1/2 in; eye bolts at the middle ribs |
| Edge bolts | at the end ribs, the middle ribs and the center, then filled so no gap is more than 8 in |
| LED strips | whole 3 in segments per side, as many as fit with a center gap of at least `gap_in` (2.75 in: the driver and its cover with the strip plugs) and at least `min_end_in` (1 in) at each end. If the strip ends are more than `max_end_in` (2 in) from the end faces, the strips move out and the center gap gets wider |
| Control module, driver, cable hole | at the hood center |

The model stops with an error (assert) if a length does not fit: under 12 in, no 3 in segment per
side, the gap too narrow for the driver, the middle ribs too close for the module, the cable hole on a
strip, or a fill edge bolt under the module.

| View | Image |
|---|---|
| Assembled 24 in / 18 in | [images/rib24_assembled.png](images/rib24_assembled.png) · [images/rib18_assembled.png](images/rib18_assembled.png) |
| Exploded 48 in | [images/rib48_exploded.png](images/rib48_exploded.png) |
| Broken out 48 in (every part and fastener apart, on its axis; module opened) | [images/rib48_breakout.png](images/rib48_breakout.png) |
| Broken out 48 in, 3D (one object per part, colored, in collections: Frame, Plate and window, Electronics, Control module, Fasteners) | `../cad/out/rib48_breakout.blend` (Blender) · `../cad/out/rib48_breakout.glb` (any 3D viewer) · `../cad/out/breakout/*.stl` (one STL per part). Rebuild: `python3 ../cad/breakout_export.py [L_in]` |
| Assembled 48 in, 3D (every part in place, same collections; wiring and the driver cover under the plate) | `../cad/out/rib48_assembled.blend` · `../cad/out/rib48_assembled.glb` · `../cad/out/assembled/*.stl`. Rebuild: `python3 ../cad/breakout_export.py [L_in] --assembled`. Per length: `build/<L>in/assembled.blend` |
| From below, assembled (driver cover in the center gap, strip leads onto the strip ends) | [images/rib48_bottom_center.png](images/rib48_bottom_center.png) |
| Section through a middle rib (heights, bolts, beams) | [images/rib_section.png](images/rib_section.png) |
| Center section (control module, driver, cable) | [images/rib_center.png](images/rib_center.png) |
| Center gap from below, window off (driver, feeds, cable hole) | [images/rib_electronics.png](images/rib_electronics.png) |
| Left end: end cap and end rib off | [images/rib_endcap.png](images/rib_endcap.png) |
| Printed rib-end cap: in place, pulled out, cut | [images/rib_cap.png](images/rib_cap.png) |
| Top / bottom 48 in, bottom 24 in | [images/rib48_top.png](images/rib48_top.png) · [images/rib48_bottom.png](images/rib48_bottom.png) · [images/rib24_bottom.png](images/rib24_bottom.png) |
| Control module: on the hood / see-through / roofs off / exploded | [images/topbox_assembly.png](images/topbox_assembly.png) · [images/topbox_see.png](images/topbox_see.png) · [images/topbox_inside.png](images/topbox_inside.png) · [images/topbox_exploded.png](images/topbox_exploded.png) |
| Cut sheets | [images/cutsheet_rib48.png](images/cutsheet_rib48.png) · [images/cutsheet_rib24.png](images/cutsheet_rib24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines, mm) | `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` |
| Control module STLs | `../cad/out/topbox_base.stl`, `topbox_froof.stl`, `topbox_rroof.stl`, `topbox_caps.stl` (4 diamond button caps + 2 diamond light pipes) |
| Driver cover STL | `../cad/out/driver_cover.stl` (same at every length; also in each `build/<L>in/`) |
| Rib-end cap STL (print 8) | `../cad/out/rib_cap.stl` (same at every length; also in each `build/<L>in/`) |

Board data: driver rev E (`hardware/driver`, 12 V) or rev F (`hardware/driver15`, 15 V buck-boost; same outline, holes and sockets: set `DRV_REV` in `hood_rib.scad`, default "F"), panel rev H (`hardware/panel/README.md`). If a
board changes, edit `DRV_*` in `hood_rib.scad` or `PN_*` in `topbox.scad` and re-run
`python3 enclosure/cad/render.py rib`.

---

## 1. Design decisions

| Item | Choice | Why |
|---|---|---|
| Sides | 3/4 × 3/4 × 1/8 L, **L − 1/4 in** long, vertical leg outside down to the window, top leg inward | Smallest stock that gives a 0.75 in light chamber and a bolting flange |
| Ends | 3/4 L, **6.0 in**, face covers the side L ends; top leg notched 3/4 × 3/4 in at both ends so the side top legs fit; the tab is full in the middle and sits at the side top-leg level, under the end rib (no VHB). **Only fixing: the end-rib center bolt** (M4 button head on the end-rib top → both rib walls → cap tab → 1 mm shim → plate → nyloc). The cap's 1/8 in face leg shows as a 1/8 in band in front of the end rib | One part closes the corner, no miters on the frame. A cap comes off with one bolt (window off to reach the nut) |
| Plate | **2 mm (0.080 in)** 5052 or 6061, **5.73 in** wide, L − 1/4 in long, inside the four L legs, pressed up under both side top legs with **VHB 5952** (not under the end-cap tabs) | Heat sink + strip base + structural diaphragm. Flat black top between the legs |
| Window | 1/8 in clear acrylic, **full 6 × L in**, under every L bottom edge, flush outside | No channels; held by the standoffs only. 6 mm holes for M4 = room for acrylic growth |
| Edge bolts | At a rib: **M4 × 12 button head** inside the open mitered rib end, down through the rib bottom wall + top leg + VHB + plate; elsewhere: M4 × 10 flat head through the top leg + VHB + plate. Both into an **M4 × 12 hex F-F standoff** (+ 0.8 mm washer); **M4 × 10 button head + nylon washer** up through the window into the same standoff | Top screws hold the frame and clamp the rib ends to the L; bottom screws hold only the window. Window comes off alone |
| Edge bolt spacing | **One row per side**, lined up with the ribs: end ribs (3/8 in from the ends, centered in the rib), middle ribs, **one at the hood center** (across the driver gap), then filled so no gap > 8 in | 48 in: 7 per side at 0.375, 8.19, 16, 24, 32, 39.81, 47.625 in |
| Ribs | 4 × 1/2 in sq. tube (1/16 wall), **6.0 in**, **not notched**, on the L top legs; ends mitered 45° from the outer top corner of the L. **End ribs 1/8 in in from the end face**: their outer face meets the inner face of the cap's 1/8 in leg, so all end bolts are centered in the tube (3/8 in from the end) and the standoffs clear the cap leg by 2.3 mm | Stiffness across, frame for the beam and an optional top cover. Middle ribs stand 4.3 mm over the plate: a spacer on the eye bolt |
| Rib-end caps | **8 printed caps** (black ASA / PETG, all the same). A 1.2 mm face covers the whole 45° miter (tube walls and opening), cut flush with the L outer face and the rib top. A plug (9.2 × 6.7 mm, 22 mm long) goes into the tube **0.5 mm over the edge-bolt button head**; 2 crush ribs per side (0.15 mm interference) hold it. No glue | Hides the raw cut and the bolt head; pulls out (thin blade under the top edge) to reach the rib-end bolt |
| Rib positions | End ribs over the end caps (flush with the end face); middle ribs at **L/3 and 2L/3** | Center third stays open for the control module |
| Beam | 1/2 in sq. tube on the **two middle ribs only**, outer face to outer face (48 in: 16.5 in, x = 15.75–32.25 in), at the width center; plugged ends | Holds the control module down and carries the 2 eye bolts. Stiffness along the hood comes from the L + plate + window box (end sag when hung < 0.05 mm), so a full-length beam adds almost nothing. The ends stay 1.375 in high |
| Hanging | **M5 eye bolts** at the two middle ribs: beam → rib → spacer → plate → nyloc | The eye bolt is the only bolt in the middle of a middle rib (no separate rib-plate bolts): it holds the beam, the rib and the plate center together, and the load goes straight into the plate and ribs |
| Strips | 4 × 10 mm on the plate underside, **1.4375 in pitch**, half a pitch from each wall | Even spread across the 5.75 in chamber; 120° beams meet at the window |
| Driver | Rev E, **128.4 × 46 mm**, under the plate in the **2.75 in LED-free center gap**, long side front-to-back, 12 mm from both outer faces; a front notch and the back cable notch keep the two center edge-bolt standoffs clear (d 11 mm, plate to window). PCB back on a 0.5 mm thermal pad, parts down (≤ 6.1 mm), **4 × M3 × 10 pan heads from below through the printed driver cover and the board into tapped plate holes** at x = L/2 ± 20 mm, y = 39.65 and 112.75 mm | Each JST PH strip socket sits on its strip lane (straight cable to the strip end); feeds both strip halves from the center (parallel); J1 12 V and J2 bus beside / into the back notch. Nothing of the driver shows on the plate top |
| Control module | PETG / ASA, **3.0 in (76 mm)** along the hood, sides lean in; base on the plate under the beam (the beam clamps it), front + rear screw-on roofs flush with the beam top (§5) | Brain antenna under plastic, buttons centered on a sloped face; beam stays straight and open below |
| Power in | 16 AWG lead out of the module back wall with an **inline ATM fuse** and an **XT60** on it (§5) | Unplug the hood without tools; keyed, 30 A; fuse reachable behind the tank |

### How it differs from the minimal hood

| | Minimal (`../minimal/README.md`) | **Rib-frame** |
|---|---|---|
| Frame | 1 × 1 × 1/8 L, plywood core | **3/4 × 3/4 × 1/8 L**, no wood |
| Heat sink | 1/8 in plate, 4.0 in wide, flush between the top legs | **2 mm plate, 5.73 in wide**, under the top legs (VHB + bolts) |
| Top | Flat, one tube | **4 ribs + short center beam** (open frame), black plate between |
| Window | Slides in U-channels, 1/16 in recessed, 4.75 in opening | **Full 6 in, flush**, screwed from below; opening 5.75 in |
| Strip pitch / height over the window | 0.625 in / 0.62 in | **1.4375 in / 0.42 in** |
| Electronics | Driver + brain in a 4.5 in bay, RF window in the plate | **Driver in a 2 in gap; brain and panel in the control module; fuse inline in the 12 V lead** |
| Antenna | Under a 60 × 34 mm RF window | **Under the plastic roof, 14 mm over the nearest metal** |
| Height | 1.0 in (1.5 over the tube) | **0.875 in at the L, 1.375 over the ribs, 1.875 over the center beam, module 1.66 / 1.875 / 1.70 in (front / beam / back)** |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W | 18 × 6 in | 24 × 6 in | 48 × 6 in |
| Height at the L / ribs / center beam / module (front, beam, back) | 0.875 / 1.375 / 1.875 / 1.66, 1.875, 1.70 in | same | same |
| Ribs (centers) | 0.25, 6, 12, 17.75 in | 0.25, 8, 16, 23.75 in | 0.25, 16, 32, 47.75 in |
| Center gap (driver + cover) | 2.75 in, 7.625–10.375 in | 2.75 in, 10.625–13.375 in | 2.75 in, 22.625–25.375 in |
| Strip runs (fed in parallel from the center) | 2 × 6 in: 1.625–7.625, 10.375–16.375 | 2 × 9 in: 1.625–10.625, 13.375–22.375 | 2 × 21 in: 1.625–22.625, 25.375–46.375 |
| LEDs in the app (every strip, 1 LED/in) | 12 | 18 | 42 |
| Current per channel (12 channels) | 0.08 A | 0.12 A | 0.28 A |
| Worst-case load (all 100 %) | 12 W, 0.96 A | 17 W, 1.44 A | 40 W, 3.36 A |
| Fuse (ATM, inline in the 12 V lead) | 2 A | 2 A | 5 A |
| Supply | 12 V 2–3 A brick | 12 V 2–3 A brick | 12 V 5 A (60 W): Mean Well GST60A12 or LRS-75-12 |
| Weight (approx.) | 3.3 lb (1.5 kg) | 4.2 lb (1.9 kg) | 7.3 lb (3.3 kg) |

Strip runs are multiples of 3 in, as close to the gap as possible (≥ 1.0 in from the end faces).
All four strips are 1 LED/in (the RGBW strip is RGB + W chips side by side). Load per channel =
ceil(LEDs / 3) × 20 mA, 12 channels (`docs/LOADS_AND_SCALING.md`). Fuse = 1.25 × load, rounded up
to an ATM value; the holder takes up to 20 A blades.

### Heights (from the window bottom)

| Level | in | mm |
|---|---|---|
| Window bottom (outside) | 0 | 0 |
| Window top = L bottom edges | 0.125 | 3.2 |
| **LED face** (2 mm strip) | **0.549** (0.424 above the window) | 13.9 (10.8) |
| Plate underside | 0.628 | 16.0 |
| Plate top | 0.707 | 18.0 |
| Top-leg underside (VHB 1.1 mm between) | 0.750 | 19.1 |
| L top = rib bottom = module face foot | 0.875 | 22.2 |
| Rib top = beam bottom | 1.375 | 34.9 |
| **Beam top** | **1.875** | 47.6 |
| Module base bridge under the beam (+ 1.5 mm foam pad) | 1.335 | 33.9 |
| Module back face top (rounded R 3 mm) | 1.700 | 43.2 |
| Module front top edge (rounded R 5 mm) | 1.788 | 45.4 |
| Module top at the beam (flush) | 1.875 | 47.6 |
| Eye bolt top (M5, 15 mm eye) | ~2.9 | ~73 |

The VHB (1.1 mm) puts the plate 0.043 in lower than the nominal 0.75 / 0.67 in, so the middle ribs
stand **4.3 mm** over the plate (spacer stack on the eye bolt: 1/8 in spacer + 1 mm washer) and the standoff space
is **12.8 mm** (12 mm standoff + 0.8 mm washer).

### Strips and light

| Item | Value |
|---|---|
| Strip centers from the front face | **0.844, 2.281, 3.719, 5.156 in** (21.4, 57.9, 94.5, 131.0 mm) |
| Order front → back | WHITE, RGB, RGBW front, RGBW back |
| Clear opening | 5.75 in (between the L vertical legs), whole window width |
| 120° beam width at the window | 1.47 in per strip (pitch 1.4375 in): neighbors just overlap |
| Outer strip to the L foot | 59.5°: the 120° beam is unclipped |
| Direct light (Lambertian) | outer 93 %, inner 99 % |

The wider pitch spreads light evenly over the full window, but each color comes from one strip, so
color mixing happens in the water, not at the glass: expect some color fringing on the front glass
in the first inches. Fit a frosted film on the window if that bothers you.

---

## 3. Metal cut list

x from the hood's **left** end, y from the **front** face. Every hole is on the 1:1 cut sheets.

| Part | Qty | 18 in | 24 in | 48 in | Holes / notes |
|---|---|---|---|---|---|
| C Side L 3/4 × 3/4 × 1/8 | 2 | 17.75 | 23.75 | 47.75 | Top leg: M4 4.3 mm, 0.40 in from the outer face at the edge-bolt x (§4); countersink all but the 4 under the ribs. No cable hole in the L (it is in the plate). Wall: no holes |
| D End cap 3/4 × 3/4 × 1/8 | 2 | 6.0 | 6.0 | 6.0 | Top leg notched 3/4 × 3/4 in at both ends (tab 4.5 in, full). 4.3 mm at y = 3.0 in, 3/8 in from the face (end-rib center bolt) |
| A Plate 2 mm 5052/6061 | 1 | 17.75 × 5.73 | 23.75 × 5.73 | 47.75 × 5.73 | Edge holes 4.3 mm; end-rib center bolts 4.3 mm at x = 3/8 in and L − 3/8 in, y = 3.0 in; eye bolts 5.3 mm; driver: 4 × M3 **tapped** (2.5 mm drill) at x = L/2 ± 20 mm, y = 39.65 and 112.75 mm; cable hole 3/8 in at x = L/2, y = 128 mm (5.05 in; in the plate only, just in front of the back top leg, over the driver's back notch, in the LED-free center gap) |
| E Rib, middle (1/2 sq., 1/16 wall) | 2 | 6.0 | 6.0 | 6.0 | 6.0 in at the bottom, 45° miters to 5.0 in at the top. 4.3 mm at y = 1.5625, 4.4375 and 5.3 mm at 3.0 through both walls, on the rib center. Edge bolts: 4.3 mm in the **bottom wall only** at y = 0.40 and 5.60 in, on the rib center |
| E Rib, end | 2 | 6.0 | 6.0 | 6.0 | Same miters. Center bolt at y = 3.0 in, **centered**: 4.3 mm through both walls; edge bolts: 4.3 mm in the bottom wall only at y = 0.40 and 5.60 in. Set 1/8 in in from the end face |
| F Beam (1/2 sq., 1/16 wall) | 1 | 6.5 | 8.5 | 16.5 | On the middle ribs, outer face to outer face. 5.3 mm through both walls 1/4 in from each end (eye bolts). Plastic end plugs, fins trimmed to ≤ 3 mm |
| B Window 1/8 acrylic | 1 | 18 × 6 | 24 × 6 | 48 × 6 | 6.0 mm holes: 14 (18/24 in), 18 (48 in) |

Stock: 3/4 L 47.5 in (18), 59.5 in (24), 107.5 in (48: an 8 ft stick gives both sides, 1 ft more for
the caps). 1/2 in tube: 42 / 48 / 72 in.

---

## 4. Bolts and hole positions

| Bolt set | 18 in | 24 in | 48 in |
|---|---|---|---|
| Edge bolts, x (each side, y = 0.40 / 5.60 in) | **0.375**, **6**, 9, **12**, **17.625** | **0.375**, **8**, 12, **16**, **23.625** | **0.375**, 8.19, **16**, 24, **32**, 39.81, **47.625** |
| Per side / max gap | 5 / 5.63 in | 5 / 7.63 in | 7 / 8.0 in |
| Window screws + standoffs, total (edge bolts only) | 10 | 10 | 14 |
| M5 eye bolts (middle ribs, y = 3.0 in): beam → rib → spacer → plate → nyloc. The only center bolt in a middle rib | 2 | 2 | 2 |
| End-rib center bolt: **M4 × 25 button head** on the rib top, through both rib walls, the end-cap tab, a 1 mm shim washer and the plate (all 4.3 mm), **M4 nyloc** under the plate. The only end-cap fixing | 2 | 2 | 2 |
| Module: back center edge bolt is an M4 × 12 flat head through the module floor (instead of the leg countersink) | 1 | 1 | 1 |

**Bold** x = through a rib end (M4 × 12 button head inside the open miter, no countersink in the
L). The center bolt pair (x = L/2) is one column across the driver gap: the driver sits between its
two standoffs (front standoff ends 0.8 mm in front of the driver, back standoff 2.2 mm behind the
J2 plug). The back center flat head goes through the module base floor. No bolt is in a strip lane: the
edge bolts are 0.25 in outside the front/back strips, the eye bolts are in the gap between
strips 2–3.

---

## 5. Control module (3D printed)

![control module](images/topbox_assembly.png)

![center section](images/rib_center.png)

| Item | Value |
|---|---|
| Size | **76 mm (3.0 in)** along the hood at the plate, 68 mm at the top (the sides lean in 8°), from the beam back. In front of the beam the sides angle in (plan view, ~6.6°) to **63 mm at the face foot**; from the inner edge of the front L top leg (3/4 in in) to the back face (5.25 in). Heights: **1.66 in** at the front edge, **1.875 in at the beam (flush with the beam top)**, **1.70 in** at the back face |
| Why 3.0 in | The brain (64 mm) is the widest part: the inner walls clear it by 0.5 mm at the PCB. The panel (rev H, 50 mm) is much narrower, so in front of the beam the module angles in to a 63 mm face |
| Shape | Low **20° face** (from vertical), rounded front edge (R 5 mm), flat top rising ~4° to the beam top; the beam runs across the module; behind it a flat top falling ~4° to a low vertical back face (R 3 mm edge), flush with the back L. **Side walls lean in 8°** and, in front of the beam, angle in toward the face (wide at the beam, narrow at the buttons); the top-side edges are rounded R 4 mm, the vertical corners R 3 mm |
| Parts | **Base** (stays on the hood), **front roof**, **rear roof** (both detachable), caps + light pipes |
| Base | Printed floor down, in place. **Closed bottom**: a 1.2 mm front floor on the plate from the face lip back to the rear floor (under the panel and the cable tunnel). Front lip on the plate at the top-leg edge, up to 2.6 mm along the face; tapered end walls with a slot for the beam; **bridge under the beam** (top 1.0 mm under the rib top, for the 1.5 mm pad) on 2 posts; **cable tunnel** under the bridge (14 mm, panel ↔ brain); rear floor on the plate, stepping up onto the back L top leg; 4 brain posts, cable bushing, low back wall (to 33 mm) with the 12 V lead hole and a cable-tie bar; 4 front roof columns. No floor in front (the plate is the floor) |
| Front roof | Face + top, from the lip seam up and back to the beam front face. Carries the panel PCB (2 posts at its top corners), 4 diamond button holes, 2 diamond LED windows, legends. 1/8 in tabs drop inside the end walls. **4 × M3 × 8 flat heads** into heat-set inserts in the base columns (x ≈ ±25.5 / ±26.8 mm, y 51.5 / 64 mm: 4.5 mm inside the walls, so the heads stay clear of the R 4 side round, like the rear roof screws). Each column has a web out into the end wall. Printed **top down** (the top is a plane); support only under the 2 panel posts |
| Rear roof | Top + the back-face band above 33 mm, from the beam back face to the back. 1/8 in tabs inside the end walls. **4 × M3 flat heads through 4 roof bosses and the 4 brain holes into the brain posts**: the roof clamps the brain (2 × M3 × 10 at the back holes, 2 × M3 × 12 at the front ones). The 4 screws are a rectangle (x ±28.4 mm; 3.6 mm and 54.4 mm in from the brain back edge: brain rev A.1). The tabs stop 0.3 mm over the brain PCB. Printed **top down**, no supports. Engraved AQUALIGHT |
| Fixing | **The beam clamps the base**: a 1.5 mm foam strip (EPDM / silicone, adhesive) on the bridge is squeezed 0.5 mm when the beam is bolted to the ribs. No bolts through the beam. Plus the hood's **back center edge bolt** goes through the base rear floor (M4 flat head, countersunk in the floor, plain hole in the back L leg) into its window standoff. The front center edge bolt stays in the front leg, in front of the face |
| Material | **PETG or ASA** (not PLA). 0.2 mm layers, 4 walls, 30 % infill |
| Front face | Centered: **2 spread staggered button pairs**: PWR (high, outer) + MODE (low, inner) on the left, − (low, inner) + + (high, outer) on the right; 10.7 mm apart across in a pair, 2.2 mm step, inner buttons 15 mm apart. **STATUS / NET LEDs between the buttons of each pair**, above them (windows 23.75 mm apart). Face positions (x from the center, s up the face): PWR / + ±18.2, 11.2; MODE / − ±7.5, 9.0; LED windows ±11.875, 14.7 (the PCB LEDs are at ±11.5, 15.2: they cannot move, the switch courtyards are in the way; the window and pipe are 0.375 mm out and 0.5 mm down from the LED and still over its face). Layout drawing: [images/panel_layout_mock.png](images/panel_layout_mock.png). LED windows are small **rounded diamonds** (3.0 mm across the points); button holes are rounded diamonds (7.6 mm). Corner radius 0.24 × the size: soft, almost a squircle. The panel base line is 2.0 mm above the middle of the 18.2 mm flat face (the PCB bottom edge is 0.35 mm over the front floor). Small engraved legends under each button (PWR / + 5.0 mm, MODE / − 4.3 mm) and 2.3 mm **above** each LED: PWR / MODE / − / +, STATUS / NET. The base lip seam is 2.6 mm up the face, under the MODE / − legends |
| Panel PCB | **Rev H, 50 × 22 mm** (`hardware/panel`), parallel to the face, PCB face 16.4 mm behind the outer face, on 2 front-roof posts at its top corners (M3 × 8 self-tapping). J1 (XH 8, vertical) is on the back **above** the buttons (no extra width). The PCB top edge is 1.3 mm under the roof and 4.4 mm inside the angled walls |
| Button caps | **Black** (same filament as the module), **rounded diamond**: 7.2 mm across the points, 9.8 mm flange inside, only **1.2 mm proud** of the face, with a beveled top (5.2 mm flat) for a low embossed look. The diamond hole keys them (no rotation). Light pipes: clear diamonds, from 0.3 mm above the LEDs to flush |
| Brain | 64 × 58 mm, **parts down**, centered, 1.5 mm behind the beam (the roof is higher there). PCB at 38.5–40.1 mm. Bus cable on **J4** (J3 is the same bus, unused) |
| 12 V input | **2-core 16 AWG lead** (~6 mm OD) through a 6.5 mm hole **centered** in the base back wall (as high as the base wall allows under the roof seam), tied to the tie bar inside (9 mm off center, clear of the module bolt head), then straight down the bushing to the driver J1. Outside, on the lead: the **inline ATM fuse holder** and an **XT60** (male on the hood lead, female on the supply cable). No panel connector and no fuse inside: this is what makes the module 3 in wide |
| Cables | Driver (12 V lead + bus XH 6) through the **3/8 in hole in the plate** (x = −18 mm, y = 128 mm: just in front of the back top leg, behind the driver, in the LED-free gap; no hole in the L), in the base bushing (under the brain's back corner). Panel cable (brain J5 → panel J1, 8 × 28 AWG, ~8 in) **under the beam, through the base tunnel**; leave slack to lift the front roof |

Why the heights: the front edge (1.66 in) is the lowest that keeps the button row (and the panel
behind it) in the middle of the face. The top cannot go over the beam top (the beam is the top at the middle). The back face
(1.70 in) is set by the brain: its antenna is 15 mm over the back L leg; lower would cost WiFi range.

Service: take off a roof (4 screws); the beam and the base stay. The rear roof screws also hold the
brain: with the rear roof off, the brain sits loose on its posts. To take the base off, unbolt the
beam from the ribs and the back center edge bolt.

Layout (from above, front at the bottom):

```
 back     ┌───────────────────────────┐  back face 1.70 in: base wall (12 V lead) + roof band
  lead ═══╪(tie)  (hole)   antenna    │  antenna end, 15 mm over the back leg
          │ ┌──────── BRAIN ────────┐ │  rear roof: 4 x M3 through the brain holes
          │ │ J4 bus     parts down │ │
          │ │ J5 panel              │ │
 beam ════╪═╧═════ cable tunnel ════╪═╪═  beam clamps the base bridge (foam pad)
           \ ▪         │ panel cable ▪ /
            \ ▪                    ▪ /  front roof (4 x M3), panel on it      ▪ = roof columns
 front       \  ST◇      NT◇   /    20° face, 1.66 in, 63 mm; sides angle in from the beam
              \◆PWR ◆MODE ◆− ◆+/     ◇ = LED window, ◆ = button (MODE / − lower)
```

### Antenna

| Direction | What is there |
|---|---|
| Up | 2.4 mm roof (plastic), ~1.3 mm above the PCB |
| Down | Base floor, then the back L top leg **15 mm** (the plate 20 mm) below the antenna |
| Front | The beam, 47 mm away |
| Back | The back wall (plastic), then open air behind the tank |
| Sides | Plastic walls; the nearest rib is ≥ 1.5 in (18 in hood) to 8 in (48 in) beyond the module ends |

Better than the minimal hood (antenna 8 mm under a metal ceiling with an RF window). Check the RSSI in
the app (better than −70 dBm is good).

### Optional top cover

A 1 mm aluminum sheet can lie on the ribs later (rib tops are flush at 1.375 in). Cut it around the
control module and the beam or split it in two (front/back of the beam). It shades the black plate: expect
roughly +2–4 °C (§9, estimate); paint its top black.

---

## 6. Parts and cost (USD, 2026, big-box / Amazon / online metal supplier)

### 6.1 Size-specific materials

| Item | 18 in | 24 in | 48 in |
|---|---|---|---|
| 2 mm (0.080 in) 5052 sheet, cut 6 × 24 in (48: 6 × 48 in) | $24 | $24 | $42 |
| 3/4 × 3/4 × 1/8 aluminum angle (4 ft; 24: 6 ft; 48: 8 ft + 2 ft) | $13 | $17 | $31 |
| 1/8 in clear acrylic (12 × 24 in; 48: 24 × 48 in, makes 4) | $15 | $15 | $50 |
| 3M VHB 5952, 1/2 in × 15 ft (one roll: one 48 in or two small hoods) | $18 | $18 | $18 |
| 1/2 in square tube, 1/16 wall (ribs 24 in + beam 6.5 / 8.5 / 16.5 in: one 4 ft piece covers any size; e.g. Orange Aluminum 48 in $10.87, MyAluminumSupply $1.17/ft cut to size) | $0 if you have it, else ~$11 | same | same |
| **Subtotal** | **$70** | **$74** | **$141** |

### 6.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| M4 × 12 hex F-F standoffs, aluminum or brass (pack of 25) | 10–14 | $9 |
| Stainless M4: flat heads × 10 and × 12, button heads × 10, × 12 and × 25 (end-rib center bolts), nylocs, washers; M4 nylon washers | 1 assortment | $15 |
| M5 spacers 1/8 in (nylon or aluminum) + 1 mm nylon washers (eye bolts) | 2 | $3 |
| Stainless M5 eye bolts, ≥ 40 mm thread + M5 nylocs | 2 | $8 |
| XT60 male + female pair (16 AWG pigtails) | 1 | $6 |
| Inline ATM fuse holder (16 AWG) + fuses | 1 | $6 |
| Heat-set inserts: M3 × 8 (+ spares) | 1 kit | $10 |
| M3 kit: flat heads × 8 / × 10 / × 12 (roofs), self-tapping × 8 (panel), M3 × 10 pan heads + 0.5 mm nylon washers (driver + cover); M3 tap | 1 | $10 |
| Silicone thermal pad 0.5 mm, 100 × 100 mm | 1 | $8 |
| PETG/ASA (~175 g: module + driver cover + 8 rib-end caps) + clear PETG (pipes) | 1 | $4 |
| Wire: 16 AWG 2-core lead (~6 mm OD, module → XT60), JST PH 5-pin cables × 8 (24 AWG, strip feeds), JST XH 6 and 8 cables | 1 set | $16 |
| 1/2 in square tube end plugs | 2 | $4 |
| 18 AWG 2-core cable, 10 ft (supply → hood, XT60 female) | 1 | $10 |
| **Subtotal** | | **$107** |
| Optional: adjustable steel-cable hanging kit | 1 | $12 |

### 6.3 Shared consumables (first hood only)

| Item | Cost |
|---|---|
| High-heat spray, flat black (plate top) | $8 |
| Isopropyl alcohol (VHB prep), painter's tape | $6 |
| Kapton tape, adhesive cable clips, heat-shrink | $10 |
| Sandpaper 220, maroon Scotch-Brite | $8 |
| White paint pen (legends) | $3 |
| Neutral-cure silicone (optional corner seams) | $9 |
| **Subtotal** | **$44** |

### 6.4 Totals (excludes LED strips, PCBs, tools)

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Size-specific | $70 | $74 | $141 |
| Hardware | $107 | $107 | $107 |
| Supply + cord | $12 | $12 | $25 |
| **Each additional hood** | **$189** | **$193** | **$273** |
| + shared consumables (first hood) | $44 | $44 | $44 |
| **First hood** | **$233** | **$237** | **$317** |

---

## 7. Tools

| Required | Nice to have |
|---|---|
| Miter saw or hacksaw with a non-ferrous blade (45° rib miters, square cuts); files; deburr tool | Drill press, miter box |
| Drill; bits 2.5, 4.3, 5.3, 6.0 mm, 3/8 in; 90° countersink (M4 flat heads); M3 tap | Bench vise with soft jaws |
| Acrylic scoring knife or fine-tooth saw; straightedge | Hand roller (VHB) |
| 3D printer (PETG/ASA), soldering iron with a heat-set insert tip | |
| Soldering iron, wire stripper, multimeter, heat gun | |

---

## 8. Build steps

### 8.1 Metal
1. Cut both side L to **L − 1/4 in**, both end caps to **6.0 in**, the beam to the middle-rib span (L/3 + 1/2 in: 6.5 / 8.5 / 16.5 in), the ribs to
   6.0 in with **45° miters**: the long (6.0 in) edge is the rib bottom, the miter rises inward to
   5.0 in at the top.
2. End caps: notch the top leg **3/4 × 3/4 in** at both ends (saw along the root, then across).
   The tab stays full in the middle; drill 4.3 mm for the end-rib center bolt (3/8 in from the face).
3. Print the cut sheet at 100 % (check the scale), tape on, center-punch, drill. Countersink the
   top-leg edge holes so the M4 flat heads sit flush (not the ones under the rib ends, not the back
   center one: its head is in the module floor). Ribs: drill the two edge-bolt holes in the bottom
   wall only. Tap the 4 driver holes in the plate M3.
4. Plate: drill all holes, deburr both faces. Mask the **VHB bands** (0.125–0.75 in from each long
   edge), then paint the top **flat black high heat**.
   Leave the underside bare (strip lanes, driver area).
5. Brushed finish on the L, ribs and beam (220 grit lengthwise + Scotch-Brite). Reef tanks: clear
   enamel against salt creep.

### 8.2 Frame and plate (VHB)
1. Dry fit upside down on a flat bench: side L and end caps top-leg down, plate dropped in. Check
   the plate fits between the vertical legs (5.73 in in 5.75 in) and between the caps.
2. Clean the top-leg undersides and the plate bands with isopropyl. Apply VHB 5952 to the legs
   (not to the plate, not to the end-cap tabs). Warm everything to ≥ 20 °C.
3. Lay the plate in (black side down onto the tape), press hard along every band (roller or a
   wood block and body weight, ~15 psi). Turn the frame over.
4. Edge bolts not under a rib: M4 × 10 flat heads down through the top legs and the plate; thread
   an M4 × 12 standoff on each from below, snug. VHB reaches full strength in 72 h; the bolts hold
   it now. The rib-end bolts go in with the ribs (§8.4). The 3/8 in cable hole is in the plate
   only (drilled with the other plate holes, §8.1); the L has no cable hole.

### 8.3 Strips and driver (from below, window off)
1. Stick the strips (front → back WHITE, RGB, RGBW front, RGBW back) at the centers in §2, runs per
   §2, feed end at the center gap. Lanes, tape and fixing: [`docs/LED_STRIPS.md`](../../docs/LED_STRIPS.md)
   (bare aluminum lanes, no VHB under the strips).
2. Driver rev E (128.4 × 46 mm): trim THT leads flush; cut the 0.5 mm thermal pad to the pad area
   (board x 36–90 mm, y 9–37 mm, under the MOSFETs; keep it off the THT pins). Front edge (J3, front
   notch) toward the front, 12 mm from the front face; the notches fit round the two center standoffs. The driver
   cover (step 6) and the board go on together: 4 × M3 × 10 pan heads from below through the cover
   posts, the board and a 0.5 mm nylon washer into the tapped plate holes (the tip stays 0.4 mm under
   the plate top: check it, the module floor is on the plate). Nothing shows on the plate top.
3. Feeds: one JST PH 5-pin side-entry socket per strip half on both long edges (rev E: each on its strip lane), opening outward.
   Physical order on both edges, front → back: +12V, R, G, B, W (silkscreen next to each socket). Right
   half of the hood ← J8–J11 (right edge), left half ← J4–J7 (left edge). The two halves are in
   parallel. Use ready-made PH 5-pin cables (24 AWG, ~150 mm), plug at the driver, bare ends soldered to
   the strip pads. White strip: +12 V and W only. (Left sockets: pin 1 = +12 V; right sockets are turned
   180°: pin 1 = W. Match the wires by position, not by pin number.)
4. 12 V: 2 × 16 AWG soldered into J1 (+12V, GND), beside the back notch. Bus: XH 6 plug into J2
   (side entry, opens into the back notch).
5. The 8 wires go straight up from the back notch through the 3/8 in cable hole in the plate
   (x = L/2, y = 128 mm, just in front of the back top leg), ~8 in long.
6. Driver cover (`enclosure/cad/out/driver_cover.stl`, black PETG / ASA, flat bottom down, no supports):
   a 67.4 × 131.4 mm tray under the driver, the 8 strip plugs, the J2 plug, the 12 V wires and the cable
   hole, in the center gap (1.2 mm from each strip end). Flat 1.2 mm bottom 2.9 mm over the window,
   45° chamfers up to low side walls (7.3 mm), 9.9 mm deep. Its front and back walls wrap the two center
   standoffs (d 11 mm clear, 1.2 mm wall), so the standoffs pass straight through to the window. Two small
   posts behind each JST PH plug stop it backing out. Each strip's PH cable comes straight out of its plug,
   rises inside the wall and leaves through a **7.5 × 1.4 mm slot** in the wall edge on the plate, in line
   with the socket: 5 wires side by side (5 × 1.4 mm OD, 24 AWG UL1007) + 0.25 mm each side, 1.4 mm deep =
   the wire OD, so the wall presses the row lightly onto the plate when the cover is screwed up (print
   tolerance adds a little more; a strip of Kapton or foam tape in the slot clamps and seals more). For
   26 AWG cable (OD 1.3) set `CAB_OD = 1.3` in `hood_rib.scad`. Then the wires bend down onto the
   strip-end pads (1.2 mm gap to the strip end). The 4
   driver screws hold both (posts up to the board; heads in 1.5 mm recesses). Coat the driver with
   acrylic conformal coating first (MG Chemicals 419D; mask the PH and XH sockets, J1 and the pad area).

### 8.4 Ribs, beam, eye bolts
1. Middle ribs on the L top legs at L/3 and 2L/3. Each has only 3 bolts: the 2 rib-end edge bolts
   (step 3) and the eye bolt at the center (step 4). Put a 4.3 mm spacer stack (1/8 in spacer +
   1 mm washer) on the plate under each rib center, over the 5.3 mm hole.
2. End caps: put a 1 mm washer on the plate hole (it fills the VHB gap under the tab), slide each
   cap on. End ribs on the tabs, flush with the inner face of the cap leg (1/8 in in from the end
   face). Center bolt: M4 × 25 button head down through the whole rib (head on the rib top), the
   cap tab, the washer and the plate; M4 nyloc under the plate (before the window goes on). Then
   the rib-end edge bolts (step 3). The center bolt is the only cap fixing. To take a cap off
   later: window off, remove the center bolt, pull the 2 end-rib caps, loosen the 2 rib-end bolts one turn, pull the cap out.
3. Rib-end edge bolts (all 4 ribs, both ends): M4 × 12 button head dropped into the open miter,
   down through the rib bottom wall, the top leg and the plate into an M4 × 12 standoff below. A
   2.5 mm hex key goes straight down through the miter.
4. Set the control module base first (§8.5 step 2): the beam goes over it. Beam on the middle ribs: the **M5 eye bolts** go
   through the beam, rib, the spacer stack and the plate, nyloc below. Snug only: do not crush
   the tubes. Plug the beam ends.
5. Rib-end caps (`enclosure/cad/out/rib_cap.stl`, 8 off, black ASA / PETG, **face down, no supports**,
   0.12–0.16 mm layers; a textured sheet gives a matte face): push each plug into a mitered rib end
   until the face sits on the miter. If a cap is loose, warm the crush ribs and press again; if tight,
   scrape the crush ribs. To reach a rib-end bolt: a thin blade under the top edge, pull the cap out.

### 8.5 Control module
1. Print the base, the two roofs and the caps (§5). Press in the heat-set inserts: 4 × M3 (brain
   posts), 4 × M3 (front roof columns). The panel posts take M3 × 8 self-tapping screws.
2. Base: stick the 1.5 mm foam strip on the bridge. Before the beam goes on (§8.4), set the base on
   the plate in the middle: lip against the front top-leg edge, rear floor step on the back top leg,
   bushing into the cable hole. Pull the driver wires up through the bushing. Back center edge
   bolt: M4 flat head down through the base floor, the back leg and the plate into its standoff.
3. Beam onto the ribs over the base bridge; bolt it to the ribs (the pad squeezes).
4. 12 V lead: through the back wall hole, cable tie to the tie bar, down the bushing to the driver
   J1 (+ / −). Outside: inline ATM fuse holder in the + wire, then the XT60 male.
5. Brain: flash it first (OTA after). Set it parts down on the 4 posts. Bus XH 6 → **J4**. Leave
   enough slack in the bus and panel cables to lift the brain and turn it over: its USB-C, RESET and
   BOOT are on the underside (rear roof off, 4 screws).
6. Front roof: caps into the face holes from inside, light pipes into the LED windows, panel PCB onto
   its two posts. Every cap must click with a light press; shim the posts if not. Plug the 8-wire
   XH cable (28 AWG, ~8 in) into J1, run it through the tunnel under the beam to brain J5.
7. Roofs on: tabs inside the end walls. Front roof: 4 × M3 × 8 flat heads. Rear roof: 4 × M3 flat
   heads through the roof and the brain into the posts (× 10 at the back, × 12 at the front).

### 8.6 Window
1. Peel the film. Hold the window up under the frame.
2. Every window screw: M4 × 10 button head + nylon washer up through the 6 mm hole into the
   standoff. Snug, do not crack the acrylic. Start in the middle and work outward.
3. To clean: unplug, remove the bottom screws only, lower the window. The frame stays together.

---

## 9. Heat and power budget (25 °C room)

Model: 78 % of the strip power becomes heat in the plate, +1.5 W from the boards. The plate top is
exposed between the L top legs (4.5 in wide, minus the module footprint 76 × 114 mm). Black top:
~12 W/m²K (convection + radiation), bare: ~6.5 W/m²K. The L legs, ribs and beam take heat through
the VHB and the bolts and add fin area; a small path goes down through the window to the tank.
The plate is nearly isothermal across (2 mm aluminum, < 0.5 °C between strips). Accuracy ±5 °C.

Plate / strip temperature:

| Load | 48 in **black** | 48 in bare | 24 in black | 24 in bare | 18 in black | 18 in bare |
|---|---|---|---|---|---|---|
| **100 %** (40 / 17 / 12 W) | **38 / 42 °C** | 43 / 47 °C | 37 / 41 °C | 41 / 45 °C | 37 / 41 °C | 40 / 44 °C |
| 75 % | 35 / 39 °C | 39 / 43 °C | 35 / 39 °C | 37 / 41 °C | 34 / 38 °C | 37 / 41 °C |
| 50 % | 32 / 36 °C | 34 / 38 °C | 32 / 36 °C | 34 / 38 °C | 32 / 36 °C | 33 / 37 °C |

The control module covers part of the plate: about +1.5 °C against an open plate at the same load.

| `powerBudgetW` | 18 in | 24 in | 48 in |
|---|---|---|---|
| Plate ≤ 50 °C, black top | 27 | 37 | 79 |
| Plate ≤ 50 °C, bare top | 21 | 28 | 58 |
| **Set** | **12 (full load)** | **17 (full load)** | **40 (full load)** |

Both budgets are above the full load at 1 LED/in, so no limit is needed, black or bare: set
`powerBudgetW` to the full load as a guard. Black paint is still worth it (−5 °C at 48 in). Room
above 25 °C: the margin shrinks by ~3 W per °C (48 in), ~1.5 W (24 in), ~1 W (18 in) with a black
top (~2.4 / 1.2 / 0.9 W bare). Full load stays under 50 °C up to a ~37 °C room with a black top,
~32 °C with a bare top (48 in); above that set `powerBudgetW` lower. The driver sits on the
plate at about plate + 3–5 °C; the module interior is ~plate − 5 °C (brain ≤ ~45 °C). VHB 5952 is
rated 93 °C long-term. The window stays below ~40 °C.

---

## 10. Sealing and water

| Path | Protection |
|---|---|
| Bottom | Full window under every L edge, screwed every ≤ 8 in. Not a gasket seal: drips run off |
| Sides, ends | Solid aluminum; optional silicone in the corner seams |
| Top | Plate bonded to the legs with VHB (a continuous seal along all four edges); the plate top is open to the air between the ribs |
| Cable | Bushing in the plate cable hole, under the module; the 12 V lead leaves the module back wall; the inline fuse and the XT60 hang behind the tank (keep a drip loop, away from the water) |
| Buttons, LEDs | Printed caps and pipes in the sloped face, above the beam line: splash-resistant only |

Splash-resistant, not waterproof: do not hose or submerge.

---

## 11. Hanging or rim mount

| Method | How |
|---|---|
| **Hanging** | Two cables to the M5 eye bolts at the middle ribs (L/3, 2L/3). Load path: eye bolt → beam + rib → plate → VHB + bolts → side L. Hang 4–8 in above the water |
| **Rim** | The hood stands on the tank frame on **window feet**: one printed TPU 95A cup (`enclosure/cad/out/window_foot.stl`, 11 mm × 4.4 mm) pushed over each M4 button head + nylon washer under the window (the heads stand 3.2 mm proud). The 7.3 mm bore grips the 7.6 mm head (0.15 mm per side): firm, and it pulls off by hand. Print flat bottom down, no supports, black or clear. The window sits 4.4 mm over the rim. Bought alternative: M4 silicone socket-screw covers (6.7 mm bore, e.g. Accu HRSC-6.7-6.5-RB) or 8 mm (5/16 in) vinyl end caps cut to ~5 mm |

Module front toward you (buttons on its face), 12 V lead at the back.

---

## 12. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line. **GFCI** outlet.
* **Inline fuse** in the 12 V lead, close to the hood, per §2. Never bypass or upsize it beyond 1.25 × the load. The
  driver's 15 A SMD fuse is only a backup.
* Drip loops on the AC cord and the 12 V cable. Polarity check with a meter before power-on (the
  XT60 is keyed; check the pigtail anyway).
* Unplug before you remove the window. The plate top reaches ~40 °C at full power (~45 °C bare).

---

## 13. Checklist

- [ ] Side L at L − 1/4 in, caps 6.0 in notched 3/4 × 3/4 in, ribs 6.0 in with 45° miters, beam 6.5 / 8.5 / 16.5 in
- [ ] All holes per the cut sheet; edge holes countersunk (not under the ribs); driver holes tapped M3; plate top black, VHB bands bare
- [ ] VHB on the top legs (not the cap tabs), plate pressed; end-rib center holes 4.3 mm; edge flat heads + standoffs on; cable hole in the plate (none in the L)
- [ ] Strips at 0.844 / 2.281 / 3.719 / 5.156 in, runs per §2, fixed per `docs/LED_STRIPS.md`
- [ ] Driver coated, on the pad, cover + 4 × M3 × 10 from below (flat hood: back 2 × M3 × 14 into the module), tips below the plate top; PH plugs in, cables flat in the cover slots (pressed onto the plate), halves in parallel
- [ ] 8 wires up through the cable hole, inside the cover
- [ ] Middle ribs (3 bolts each: 2 rib-end + eye bolt), spacers under the eye bolts, rib-end edge bolts in, end ribs against the cap legs + center bolts, eye bolts in, beam ends plugged, 8 rib-end caps in
- [ ] Module printed in PETG/ASA, inserts in, panel caps click (1.2 mm proud), LEDs visible through the diamond pipes
- [ ] Module base clamped by the beam (pad squeezed) + back center bolt, roofs screwed on, inline fuse 5 / 2 / 2 A (48 / 24 / 18 in) in the 12 V lead, XT60 polarity checked
- [ ] Brain flashed before mounting, parts down, antenna edge to the back
- [ ] Window on, all bottom screws snug
- [ ] App: strip types, order, LED counts; `powerBudgetW` per §9; RSSI checked
- [ ] 30 min at full load: plate top warm (< 45 °C), no hot smell

---

## 14. CAD files

| File | Content |
|---|---|
| `../cad/hood_rib.scad` | Hood model: `L_in` (any length >= 12 in, e.g. 46.375), `gap_in` (min center gap), `min_end_in`, `max_end_in`, `plate_black`, `show_elec`, `show_box`, `view`; driver `DRV_REV` ("E" / "F"), `DRV_LX/LY/H/Y0/HOLES/PLUG`. Includes `topbox.scad` |
| `../cad/topbox.scad` | Control module: `TB_*` (base, roofs, profile: `TB_ZR` back height, `TB_SLOPE` face angle, `TB_TILT` side lean, `TB_RS`/`TB_RV` edge rounds, `TB_SSEAM`/`TB_ZSEAM` roof seams, `TB_PAD` beam pad, `TB_COLS` roof columns, `TB_LEAD` 12 V lead; width and front height follow from the brain and the panel), `PN_*` (panel rev H positions), `TB_XF`/`TB_PK` (plan taper in front of the beam), `TB_CAP_*` (diamond caps), `BR_*` (brain), `tb_view` |
| `../cad/render.py` | `python3 enclosure/cad/render.py rib` regenerates every image here, the STLs and the cut sheets (`rib-section`, `rib-center`, `rib-box`, `rib-stl`, `rib-cutsheet`, `rib-ribcap`, … for single views). `--length <L>`: the full set for one length in `build/<L>in/` |
| `../cad/breakout_export.py` | `python3 breakout_export.py [L_in] [OUT_DIR] [--assembled]`: STLs per part + Blender file + GLB, broken out or assembled |
| `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` | 1:1 cut sheets (mm) |
| `../cad/out/topbox_{base,froof,rroof,caps}.stl` | Control module parts, print orientation |

Hood views: `assembled`, `exploded`, `section`, `center`, `endcap`, `top`, `bottom`, `elec`,
`cutsheet`, `cutparts`, `cuttext`, `cutdxf`. Box views (`tb_view`): `assembly`, `see`, `exploded`,
`inside`, `base`, `froof`, `rroof`, `caps`, `print`. Every run prints `ECHO: "DIMS ..."` (heights, gaps, runs,
rib and bolt positions, direct-light %), `ECHO: "BUILD|..."` (cut lengths and positions, used by `--length`) and `ECHO: "MODULE ..."`. Example:

```sh
cd enclosure/cad
openscad -o out/cutsheet_rib36.svg -D 'L_in=36' -D 'view="cutsheet"' hood_rib.scad
openscad -o out/topbox_base.stl -D 'tb_view="base"' topbox.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`. PNG export needs an X display
(`render.py` uses `:0` when `DISPLAY` is unset).
