# AquaLight minimal hood: enclosure and build guide

> Newer design: the [rib-frame hood](../rib/README.md) (2 mm plate on VHB, ribs + beam, flush
> screwed window, electronics in a printed top box).

The cheapest, flattest AquaLight hood. Four **1 × 1 × 1/8 in aluminum L-angles** form the frame with
the **horizontal leg on top**: the vertical leg is the wall, the top leg laps 1 in over a
**1/4 in plywood core** that sits inside the walls. **One 1/8 in aluminum plate, 4.0 in wide**, lies on
the plywood between the top legs, flush with them, so the whole top is flat aluminum. The LED strips
stick to the plate underside through slots in the plywood, 0.62 in above the window. A **1/2 in
square tube** runs on top as stiffener and hook point. The **acrylic window slides in from the left
end** in two U-channels bonded inside the front and back walls. The driver and brain sit in an
LED-free bay with their PCB backs on the aluminum ceiling. Only 12 V DC goes into the hood.

Lengths: **48 in** (main size) and **24 in**; 18 in also works (`L_in = 18`). Width **6.0 in**,
height **1.0 in** (1.5 in over the tube).

![assembled 48 in](images/min48_assembled.png)

![cross-section](images/min_section.png)

| View | Image |
|---|---|
| Assembled 24 in | [images/min24_assembled.png](images/min24_assembled.png) |
| Exploded 48 in / 24 in | [images/min48_exploded.png](images/min48_exploded.png) · [images/min24_exploded.png](images/min24_exploded.png) |
| Cross-section (strips, beams, heights) | [images/min_section.png](images/min_section.png) |
| Top-leg joint (section) | [images/min_end.png](images/min_end.png) |
| Left end: end L off, window slides out | [images/min_corner.png](images/min_corner.png) |
| Top | [images/min_top.png](images/min_top.png) |
| Bottom, 48 in (bay over the brace) / 24 in (bay at the control end) | [images/min48_bottom.png](images/min48_bottom.png) · [images/min24_bottom.png](images/min24_bottom.png) |
| Electronics bay (from below, window removed) | [images/min_electronics.png](images/min_electronics.png) |
| Control panel | [images/min_panel.png](images/min_panel.png) |
| Rear (cable gland, vent plug) | [images/min_rear.png](images/min_rear.png) |
| Cut sheets | [images/cutsheet_min48.png](images/cutsheet_min48.png) · [images/cutsheet_min24.png](images/cutsheet_min24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines, mm) | `cad/out/cutsheet_min48.svg/.dxf`, `cad/out/cutsheet_min24.svg/.dxf` |
| Button cap (3D print) | `cad/out/button_cap.stl` |

Wiring is the same as rev 2 ([../images/wiring.png](../images/wiring.png)), except: the driver (rev B)
has only a 15 A SMD backup fuse and there is no switch in the hood. The fuse and the optional switch are inline on the
12 V cable outside the hood (§8.6).

---

## 1. Design decisions

| Item | Choice | Why |
|---|---|---|
| Walls + top rim | 1 × 1 × 1/8 L, vertical leg = wall, **horizontal leg on top**, laps 1 in over the plywood; front/back full length | Your stock; one part is wall, top rim and plywood clamp. 1.0 in total height |
| Corners | End L 5.75 in, between the front/back legs; its top leg trimmed to **5/8 in**. The front/back top legs are cut back 5/8 in at each end | Flush top. The 5/8 in end leg keeps the strip ends (0.75 in from the ends) on the plate, not on the removable left end |
| Core | 1/4 in (6 mm) Baltic birch, 5.75 × (L − 0.25) in, inside the walls, under the top legs | Spacer and screw base for the top legs and the plate; hidden, so no stain |
| Top legs → core | #8-32 flat heads, countersunk in the L, nylocks under the plywood, rows ≤ 8 in apart; bedded in neutral-cure silicone | No brackets needed |
| Heat sink | **One 1/8 in plate**, 4.0 in × (L − 1.25 in), on the plywood between the top legs, flush with them; flat black top | Same thickness as the L leg → flat top. One piece across the bay, so the boards sit against it too |
| Strips | On the plate underside, through 3.5 in plywood slots, 0.625 in pitch | 0.62 in above the window; 120° beams clear the channel lips (§3) |
| Window | 1/8 in clear acrylic **slides in from the left end** in two U-channels (1/4 × 1/2 × 1/16 in, 1/8 in slot) epoxied inside the front/back walls | No screws in the view. Bottom flat, **1/16 in recessed** from the L edge |
| Left end | Removable: 2 flat heads into tee nuts | Take it off to slide the window out for cleaning |
| Electronics | In a 4.5 in LED-free **bay** (center over the brace on 48 in, control end on 24/18 in). PCB backs up against the aluminum ceiling on a thermal pad, parts down | The ceiling is the heat sink; 17.6 mm clear height (§8.6) |
| Antenna | 60 × 34 mm **RF window** in the plate over the brain's antenna, flush 1/8 in acrylic/HDPE insert | The module must not sit under solid metal (§8.8) |
| Tube | 1/2 in square, full length, on the plate center line; #8-32 screws **tapped into the plate**; 1/4 in cross holes 1.5 in from each end = hook points | Stiffener + hanging; no nut sticks out between the strips |
| Panel | Rev C PCB (106 × 14 mm) behind the right end L leg, top edge against the plate | 14 mm board fits under the 1 in wall |
| Power | **PG7 cable gland** in the back wall, 12 V cable straight to driver J1; **inline ATM fuse** + optional inline switch outside | A GX16 + rocker do not fit a 1 in wall |
| Breathing | 1–2 ePTFE vent plugs (M12) in the back wall | Equalizes pressure, blocks water (§9) |

### How it differs

| | Rev 2 (`../README.md`) | Previous minimal (1.45 in) | **This minimal (flat)** |
|---|---|---|---|
| Shell | Plywood box + L corners | L perimeter, flange at the bottom, plywood top + 10 L brackets | L perimeter, **leg on top**, plywood core inside, no brackets |
| Top | Wood | Plywood with two 0.063 in plates on it | **All aluminum, flush:** L top legs + one 1/8 in plate |
| Height | 2.5 in (3.0 over the tube) | 1.45 in (1.95) | **1.0 in (1.5)** |
| Strip height above the window | 0.25 in | 1.19 in | **0.62 in** |
| Direct light (Lambertian, outer / inner strip) | unclipped | 83 / 88 % | **92 / 95 %**; 120° beams unclipped |
| Window | Screwed, gasket | Thumb screws into the flanges, foam gasket | **Slides in channels**, no screws, 1/16 in recessed |
| Clear opening | 5.6 in | 4.0 in | **4.75 in** |
| Boards | Above the plate, under the top | Hung from the plywood in the bay | **PCB backs on the aluminum ceiling** in the bay |
| Antenna | Under wood | Under wood | Under a 60 × 34 mm RF window in the plate |
| Power in | GX16 + rocker | GX16 + rocker | **PG7 gland**; fuse + switch inline outside |
| Driver fuse | On the board | On the board | **Rev B: 15 A SMD backup only**; inline ATM fuse |
| Finish | Stain + 3 coats urethane on the box | Stain + urethane, one part | Urethane on the hidden core only; black top paint |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W × H | 18 × 6 × 1.0 in | 24 × 6 × 1.0 in (610 × 152 × 25 mm) | 48 × 6 × 1.0 in (1219 × 152 × 25 mm) |
| Over the tube | 1.5 in (38 mm) | 1.5 in | 1.5 in |
| Strip runs | 1 × 12 in | 1 × 18 in | 2 × 21 in |
| Bay (electronics) | 4.5 in at the right end (12.75–17.25 in) | 4.5 in at the right end (18.75–23.25 in) | 4.5 in center (21.75–26.25 in) |
| LEDs per channel in the app (all strips 1 / in) | 12 | 18 | 42 |
| Worst-case load (all 100 %) | 12 W, 1.0 A | 17 W, 1.4 A | 40 W, 3.4 A |
| Inline fuse (ATM) | 2 A | 2 A | 5 A |
| Supply | 12 V 2–3 A brick | 12 V 3 A brick | 12 V 5 A (Mean Well GST60A12 or LRS-75-12) |
| Weight (approx.) | 3.5 lb (1.6 kg) | 4.5 lb (2.0 kg) | 8.3 lb (3.8 kg) |

Strip lengths are multiples of 3 in. Load formula: `docs/LOADS_AND_SCALING.md`. The hood is about
1.4 lb heavier than the previous minimal on 48 in (1/8 in plate, channels).

### Heights (from the L bottom edge)

| Level | in | mm |
|---|---|---|
| L bottom edge = channel lower leg bottom | 0 | 0 |
| Window bottom / top (rests on the channel lower leg) | 0.063 / 0.181 | 1.6 / 4.6 |
| Channel top | 0.250 | 6.4 |
| Plywood underside | 0.639 | 16.2 |
| **LED face** (2 mm strip) | **0.796** (0.616 above the window top) | 20.2 (15.6) |
| Plywood top = plate underside = top-leg underside (bay ceiling) | 0.875 | 22.2 |
| **Top face (body height)** | **1.000** | 25.4 |
| Tube top | 1.500 | 38.1 |

### Strip spacing and window (all sizes)

| Item | Value |
|---|---|
| Clear opening (between the channel lips) | **4.75 in**, y = 0.625 to 5.375 in from the front face |
| Window | 1/8 in acrylic, **(L − 5/16) × 5-9/16 in** (48: 47.69 × 5.56 in); 1/32 in play each side |
| Strip centers from the front face | **2.062, 2.687, 3.312, 3.937 in** (52.4, 68.3, 84.1, 100.0 mm) |
| Order front → back | WHITE, RGB, RGBW front, RGBW back |
| Plate | 4.0 in wide (y 1.0–5.0 in), x = 0.625 in to L − 0.625 in; plywood slots 3.5 in (y 1.25–4.75 in) |

---

## 3. Light coverage

The LED face is 0.80 in above the L bottom edge. The edge that limits the light is the inner corner
of each channel's lower leg (0.625 in from the outer face, at the bottom). For the outer strips that
edge is **61° from vertical**, so the whole 120° beam (±60°) leaves directly: no strip is clipped
inside its beam angle. Only the far tail of the Lambertian spread (> 61° outward) hits the channel.

| Pitch | Strip centers (in) | Lip angle, outer strips | Outer / inner strip direct (Lambertian) | Average direct |
|---|---|---|---|---|
| 0.5 in | 2.25 … 3.75 | 64° | 93 / 95 % | 94 % |
| **0.625 in (used)** | **2.06 … 3.94** | **61°** | **92 / 95 %** | **93 %** |
| 0.75 in | 1.88 … 4.13 | 58° | 91 / 95 % | 93 % |
| 1.0 in | 1.5 … 4.5 | 48° | 86 / 94 % | 90 % |

Previous minimal (1.45 in): 86 % average, beams clipped at 46°. Light above ~60° from vertical mostly
hits the tank glass in the first inches anyway. 0.625 in is the widest pitch with unclipped 120°
beams; closer pitch mixes colors a little better, wider loses light. The plywood slot edges are at
79° and do not clip.

### Minimal LED-to-acrylic clearance

Heat is not the limit: the strips run at ≤ ~50 °C with a black plate (§10), and extruded acrylic is
fine to ~70 °C continuous. The limits are the electronics bay height (the boards share the same
ceiling-to-window space) and beam mixing on the window. Keep **≥ 1/4 in**; this design has
**0.62 in** (15.6 mm).

---

## 4. Metal cut list

All L-angle is 1 × 1 × 1/8 in; x is measured from the hood's **left** end, y from the **front** face.
Hole positions are also on the 1:1 cut sheets.

| Part | Qty | 18 in | 24 in | 48 in | Holes / notes |
|---|---|---|---|---|---|
| D Front L | 1 | 18.0 | 24.0 | 48.0 | **Top leg cut back 5/8 in at each end** (cut along the root, then across). Top leg: #8 4.3 mm countersunk at y = 0.5 in, x = 48: 1.25, 7.95, 14.65, 21.35, 26.65, 33.27, 39.88, 46.5; 24: 1.25, 6.95, 12.65, 18.35; 18: 1.25, 6.8, 12.35. Brain M3 holes (3.4 mm csk) per the cut sheet. Wall: no holes |
| E Back L | 1 | 18.0 | 24.0 | 48.0 | Same top leg. Driver M3 holes per the cut sheet. Wall, 0.563 in up: PG7 gland 12.5 mm at 48: 18.0 / 24: 15.5 / 18: 9.575; vent 12.5 mm at 48: 29.96 / 24: 9.8 / 18: 4.025 |
| F End L | 2 | 5.75 | 5.75 | 5.75 | **Top leg trimmed to 5/8 in** (one rip cut). #8 4.3 mm countersunk in the top leg, 3/8 in from the outer face, 1/2 in from each end of the hood width (y = 0.5 and 5.5 in). Right end: panel holes (§7) |
| G U-channel 1/4 × 1/2 × 1/16 in (1/8 in slot) | 2 | 17.75 | 23.75 | 47.75 | No holes. Ends square |
| H Tube 1/2 in sq., 1/16 wall | 1 | 18.0 | 24.0 | 48.0 | Top wall 3/8 in access + bottom wall 4.3 mm at 48: 2.25, 13.125, 24.75, 34.875, 45.75; 24: 2.25, 12, 21.75; 18: 2.25, 9, 15.75. Side walls: 1/4 in cross holes at 1.5 and L − 1.5. Plastic end plugs |
| C Plate 1/8 in 6061 | 1 | 16.75 × 4.0 | 22.75 × 4.0 | 46.75 × 4.0 | #6 3.7 mm countersunk at the top-leg x positions, y = 1.125 and 4.875 in; **tap 8-32** at the tube screws (y = 3.0); M3 3.4 mm countersunk at the board screws; **RF window** R3 corners, y = 1.14–2.48 in: 48 in 60 × 34 mm at x = bay start + 0.83 in; 24/18 in 40 × 34 mm starting 1.5 mm past the driver (x = bay start + 1.95 in); see the cut sheet |

L-angle used: 48 in hood 107.5 in (9 ft), 24 in 59.5 in. Tube 48 / 24 in. Channel 2 × (L − 0.25) in.

**48 in plate sourcing:** 1/8 × 4 in 6061 flat bar is a stock item in 4 ft lengths (metal suppliers,
some big-box stores); cut 46.75 in from one bar. If you can only get 24 in pieces, use **two plates
23.375 in long with a butt joint under the tube** at x = 24.0 in (in the bay, behind the brain):
move the 24.75 in tube screw to 23.5 in and add one at 24.5 in, so the tube splices the joint
(2 tapped screws each side of the joint). Bed the joint in silicone.

### Sheet parts

| Part | Qty | Material | 18 in | 24 in | 48 in | Notes |
|---|---|---|---|---|---|---|
| A Core | 1 | 1/4 in (6 mm) Baltic birch | 17.75 × 5.75 | 23.75 × 5.75 | 47.75 × 5.75 | Slots 3.5 in wide (y 1.25–4.75) over each run + 1/16 in; bay cut-out (y 0.375–5.625, 1/4 in rims left along the walls); panel pocket at the right end (x ≥ L − 1.375, y 0.875–5.125); 0.9 × 0.6 in notches at the back-wall gland and vents; 48 in only: a 17 × 22 mm **plug pocket** for the driver's J2 plug just left of the bay (y 114.5–136 mm, cut sheet). Holes: #8 4.3 mm, #6 3.7 mm, 1/4 in tee-nut holes at the 4 corners |
| B Window | 1 | 1/8 in clear extruded acrylic | 17.69 × 5.56 | 23.69 × 5.56 | 47.69 × 5.56 | No holes |
| I RF insert | 1 | 1/8 in acrylic or HDPE | 59.4 × 33.4 mm | same | same | R2.7 corners; flush in the plate |
| Membrane | 1 | 0.5 mm clear silicone sheet | 3.8 × 0.4 in | same | same | Behind the panel holes |

---

## 5. Parts and cost (USD, 2026 typical big-box / Amazon / online metal supplier)

### 5.1 Size-specific materials

| Item | 18 in | 24 in | 48 in |
|---|---|---|---|
| 1/4 in Baltic birch (2 × 2 ft; 48: 2 × 4 ft, makes 4 cores) | $12 | $12 | $20 |
| 1/8 × 4 in 6061 flat bar (2 ft; 48: 4 ft) | $20 | $20 | $38 |
| 1/8 in clear acrylic (12 × 24 in; 48: 24 × 48 in, makes 4) | $15 | $15 | $50 |
| U-channel 1/4 × 1/2 × 1/16 in (4 ft; 24: 6 ft; 48: 2 × 4 ft) | $12 | $16 | $24 |
| 1 × 1 × 1/8 L-angle and 1/2 in tube (you have them) | $0 | $0 | $0 |
| **Subtotal** | **$59** | **$63** | **$132** |

### 5.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| PG7 nylon cable gland, IP68, cable 3–6.5 mm (pack) | 1 | $7 |
| ePTFE breather vent plugs M12 × 1.5, IP67 (pack) | 1–2 | $8 |
| Inline waterproof ATM fuse holder (16 AWG) + fuses | 1 | $6 |
| Inline DC switch, ≥ 10 A (optional) | 1 | $6 |
| Inline power connector pair ≥ 8 A (XT30 or Anderson Powerpole 15 A) | 1 | $6 |
| Stainless: #8-32 × 1/2 in flat heads + nylocks, 4 × #8-32 tee nuts (barrel ≤ 1/4 in), #8-32 × 5/8 in pan heads, #6-32 × 1/2 in flat heads + nylocks | 1 assortment | $14 |
| M3 kit: M3 × 10 flat heads, M3 nylon nuts, 0.8 mm nylon washers (boards); M3 × 12 mm F-F nylon standoffs, M3 × 8 flat heads, M3 × 6 pan heads (panel) | 1 | $10 |
| Silicone thermal pad 1.0 mm, 100 × 100 mm (insulating, ≥ 3 W/mK) | 1 | $8 |
| 0.5 mm clear silicone sheet (membrane) | 1 | $9 |
| Clear bumper feet, 3/8 in (on the channels, rim mount) | 4 | $5 |
| 1/2 in square tube end plugs | 2 | $4 |
| Stainless S-hooks (for the hanging cables) | 2 | $4 |
| 20 AWG silicone wire (leads, jumpers) | 1 set | $10 |
| 18 AWG 2-core round cable, OD 5–6.5 mm, 10 ft (hood → supply) | 1 | $10 |
| JST XH 8-pin cable (48 in: 600 mm; 24 in: 150 mm) | 1 | $6 |
| Black vinyl lettering (POWER, MODE, +, −, STATUS, NET) | 1 | $6 |
| **Subtotal** | | **$119** |
| Optional: adjustable steel-cable hanging kit | 1 | $12 |

### 5.3 Shared consumables (first hood only)

| Item | Cost |
|---|---|
| Spar urethane, satin, 1/2 pt (Minwax **Helmsman**), for the core | $12 |
| Neutral-cure silicone: **GE Silicone 2** (oxime cure) or **Permatex Ultra Black/Grey** (sensor-safe). Not acetoxy (vinegar smell) near electronics | $9 |
| Epoxy for the channels: **J-B Weld** (original, 24 h) or a structural acrylic adhesive | $7 |
| High-heat spray: flat black (top) + white (core underside) (Rust-Oleum High Heat) | $16 |
| Kapton tape + adhesive cable clips + heat-shrink | $10 |
| Sandpaper 120/220, maroon Scotch-Brite | $8 |
| **Subtotal** | **$62** |

### 5.4 Totals (excludes LED strips, PCBs, tools)

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Size-specific | $59 | $63 | $132 |
| Hardware | $119 | $119 | $119 |
| Supply + cord | $12 | $15 | $31 |
| **Each additional hood** | **$190** | **$197** | **$282** |
| + shared consumables (first hood) | $62 | $62 | $62 |
| **First hood** | **$252** | **$259** | **$344** |

The 1/8 in plate and the U-channels cost more than the old thin plates and brackets: 48 in is now
about the same as rev 2 ($335) and $45 more than the previous minimal ($299). The saving is height,
parts and build time (§12).

---

## 6. Tools

| Required | Nice to have |
|---|---|
| Hacksaw or miter saw with a non-ferrous blade; files; deburr tool | Drill press |
| Drill; bits 2.0 mm, #29 (0.136), 3.4 mm, 3.7 mm, 4.3 mm (11/64), 1/4, 3/8 in; step bit to 1/2 in (12.5 mm); 82° countersink | Bench vise with soft jaws |
| **8-32 tap** + tap handle, cutting fluid (WD-40 is fine on aluminum) | Band saw (rip cuts in the L) |
| Jigsaw with a wood blade (core) and a metal blade (RF window) | Router with a flush-trim bit |
| Acrylic scoring knife, metal straightedge, clamps, square, tape | |
| Soldering iron, wire stripper, multimeter, heat gun | |

---

## 7. Control panel (right end)

The panel PCB rev D (106 × 14 mm, `hardware/panel` at git `29228b5`; rev E is 23 mm tall and does not fit here) stands upright behind the right end L leg,
component side toward the leg, **top edge against the plate underside**. Its button/LED row is 7 mm
below the top edge = **0.599 in (15.2 mm) above the L bottom edge**. The PCB bottom edge is at
8.2 mm, above the window (4.6 mm).

The plywood would hit the plungers and standoffs (the plywood underside is only 6 mm below the
plate, the row is 7 mm below it), so the core has a **pocket** behind the panel (x ≥ L − 1.375 in,
y 0.875–5.125 in) instead of a relief slot. The PCB top edge touches the aluminum directly. The
pocket also clears the JST XH 8 plug on the back of the PCB (J1 + plug + cable bend ≈ 15 mm; the
pocket starts 2 mm beyond it).

![panel](images/min_panel.png)

| Layer (outside → in) | Detail |
|---|---|
| L leg | Buttons: 1/4 in holes at **2.469, 2.823, 3.177, 3.531 in** from the front face (9 mm pitch). LEDs: 3 × 6 mm slots at **1.307, 4.693 in**. M3 3.4 mm at **1.031, 4.969 in** for **button heads** (a countersink would leave only 0.7 mm to the LED slot). All on one line **0.599 in** up from the bottom edge |
| Caps | 6 mm round (`cad/out/button_cap.stl`, PETG), 0.8 mm proud |
| Membrane | 0.5 mm clear silicone strip bonded inside the leg with neutral-cure silicone around (not over) the holes |
| Standoffs | M3 × 12 mm F-F nylon, round 5 mm OD, + ~1 mm washer: membrane to PCB face = 13 mm (plunger height) |
| PCB | Component side toward the leg; JST XH 8 (vertical) on the back at x = 70.6–93 mm; cable to brain J5 |

Legend: black vinyl letters on the leg just below each hole. The end-leg screws (y = 0.5 / 5.5 in)
are outside the panel (y 0.91–5.09 in).

---

## 8. Build steps

### 8.1 Cut and drill the metal
1. Cut front/back L to the hood length, the two ends to **5.75 in**, the channels to **L − 0.25 in**,
   the tube to length. File every end square; break all edges.
2. Front/back L: cut the **top leg** off for the first and last **5/8 in** (saw along the root, then
   across; file flush with the wall).
3. End L: rip the top leg down to **5/8 in** wide over its full 5.75 in.
4. Print the cut sheet at 100 % (check the 1 in scale), tape it on, center-punch.
5. Drill: top-leg holes 4.3 mm + countersink (head flush or 0.1 mm below); back wall PG7 and vent
   holes 12.5 mm; right-end panel holes. Tube: 3/8 in access holes in the top wall, 4.3 mm through
   the bottom wall below them, 1/4 in cross holes through both side walls.
6. Plate: drill #6 (3.7 mm) and M3 (3.4 mm), countersink from the top; drill **#29 and tap 8-32**
   at the tube screws (straight, with fluid, back off every half turn). Cut the **RF window**: 1/4 in
   holes in the corners, jigsaw with a metal blade, file to 60 × 34 mm.
7. Brushed finish on the L-angles: 220 grit lengthwise, then Scotch-Brite; wipe with alcohol. Reef
   tanks: 1–2 coats of clear enamel against salt creep.
8. Plate top: **flat black high heat** (recommended, §10). Leave the underside bare (strip lanes and
   the board areas).

### 8.2 Core
1. Cut 5.75 in × (L − 0.25 in). Lay out the slots, the bay cut-out (leave the 1/4 in rims), the panel
   pocket and the back notches; drill 3/8 in at the corners, jigsaw, file straight.
2. Drill the #8 (4.3 mm) and #6 (3.7 mm) holes and the four 1/4 in tee-nut holes.
3. **Spar urethane, 2 coats, every face and every cut edge.** Underside: then high-heat white
   (reflector).
4. Press the four **#8-32 tee nuts** in from below at the corners (clamp them in; a drop of epoxy
   under the flange). The barrel must not stick out above the plywood; file it if it does.

### 8.3 Window channels
1. Scuff the channel webs and the inside of the front/back walls with 120 grit; clean with alcohol.
2. Lay each L wall-side down. Epoxy the channel web to the wall, **lower leg flush with the L bottom
   edge**, open side inward, ends 1/8 in short of the L ends (where the end legs go).
3. Clamp with the window strip (or a 1/8 in spacer) in the slot so the slot stays parallel; wipe
   squeeze-out out of the slot. Cure 24 h.

### 8.4 Frame, core, plate and tube
1. Dry fit: front and back L, both end L, core inside, plate between the top legs. Square the
   corners; check that the plate top is flush with the L.
2. Bead of neutral-cure silicone on the core top along the walls and under the plate edges, and in
   the corner seams.
3. Front/back top legs: #8-32 × 1/2 in flat heads through the L and the core, nylocks under the core.
   End legs: #8-32 × 1/2 in flat heads into the tee nuts (right end now; the left end after the
   window).
4. Plate: #6-32 × 1/2 in flat heads + nylocks. Wipe off the squeeze-out.
5. RF insert: neutral-cure silicone on the hole edge, press the insert in flush, tape it from the top
   until cured.
6. Tube on the center line: #8-32 × 5/8 in pan heads through the access holes and the tube into the
   tapped plate. The tip must not stick out under the plate (file flush). Plug the tube ends.
   Note: two brain screws (y = 2.93 in) are under the tube: **fit the brain before the tube** (§8.6).

### 8.5 Strips (from below, window out)
1. Clean the plate underside lanes with alcohol. Stick the strips (front → back WHITE, RGB, RGBW
   front, RGBW back) at the centers in §2. Runs: 48 in x = 0.75–21.75 and 26.25–47.25; 24 in
   0.75–18.75; 18 in 0.75–12.75. The strip ends sit on the plate (it starts at 0.625 in) and on the
   right end leg (48 in).
2. Kapton strap or a dab of neutral-cure silicone every 4–6 in. Strip types, tapes, silicone and coating: [docs/LED_STRIPS.md](../../docs/LED_STRIPS.md).
3. **One feed per strip, at the bay end.** Solder 20 AWG silicone leads to the bay-end pads of the
   left run (24/18 in: the only run) and take them through the gap between the boards into the driver's
   20 AWG strip solder holes, J4–J7 or J8–J11 (rev B has a set on each long edge; CH1 white: +12 V
   and W only).
4. **48 in bay jumpers:** from the same pads, one ≤ 5 in wire per line across the bay to the start
   pads of the right run, line to line: +12V→+12V, R→R, G→G, B→B, W→W (5 wires RGBW, 4 RGB, 2
   white). Run them through the gap between the brain and the driver, up at the ceiling. Never join
   + to a color line. Heat-shrink every joint.
5. In the app, enter the total LED count of each strip (§2).

### 8.6 Electronics (bay)

Both boards mount **component side down**, PCB back against the aluminum ceiling (plate + top legs,
flush at 0.875 in).

| Item | Value |
|---|---|
| Stack (top → down) | Plate or top leg 3.2 mm → **1.0 mm silicone thermal pad** (compressed to 0.8 mm) with **0.8 mm nylon washers** at the screws → PCB 1.6 mm → parts → **M3 nylon nut** |
| Screws | M3 × 10 flat heads, countersunk from the top (flush), 4 per board |
| Clear height ceiling → window top | **17.6 mm** |
| PCB face → window top | **15.2 mm** |
| Driver, 48 in | Rev B, 108 × 46 mm, **along** the hood at the back (y = 96–142 mm), 3.2 mm from each bay end; J1 (12 V solder holes) and J2 (side-entry bus) at the **left** end, toward the gland. J2's plug sticks 13 mm past the bay: the core has a **plug pocket** there (§4). Strip holes J4–J7 on the front edge, facing the gap |
| Brain, 48 in | 64 × 58 mm, at the front-left of the bay (y = 14–78 mm), antenna edge toward the bay center (+x) under the RF window |
| Driver, 24/18 in | Rev B **across** the hood at the left of the bay (x = bay start + 2 mm, y = 16–124 mm), J1/J2 at the back, J2's plug ends 6 mm short of the back rim; strip holes J4–J7 on the left edge, facing the run end. (Along the hood it would hit the panel's J1 plug.) |
| Brain, 24/18 in | At the right of the bay (y = 14–78 mm), turned 180° so the antenna edge faces the bay center (−x); 6.3 mm from the driver, 2.8 mm from the panel PCB |
| Gap between the boards | 48 in: 18 mm, for the strip leads, bay jumpers and bus cable; 24/18 in: 6.3 mm (bus cable behind the brain) |

Tallest parts (KiCad 3D models of `hardware/driver` and `hardware/brain`, mated plug added):

| Part | Height below the PCB | Margin to the window |
|---|---|---|
| JST XH vertical (J3/J4/J5 brain) + mated plug + wire bend | 9.8 + ~3.5 = 13.3 mm | **1.9 mm** (bend the wires sideways at the plug) |
| J2/J3 driver rev B, side-entry XH (plug enters from the board edge) | 6.1 mm | 9.1 mm |
| 4 × 100 µF SMD caps (driver rev B) | 5.7 mm | 9.5 mm |
| J1 driver rev B: 16 AWG solder holes (no terminal) | — | — |
| J1 brain, PT 3.5 mm horizontal | 9.2 mm | 6.0 mm |
| Brain J6 UART header (unmated) | 8.6 mm | 6.6 mm. Do not leave a Dupont plug on it |

1. Before you mount: trim all THT leads on the PCB back to ≤ 0.5 mm, cover them with Kapton. The pad
   is the insulator; nothing metal may touch the plate.
2. Cut the thermal pad to the board outline minus 1 mm (cut holes at the screws). Brain: the pad may
   cover the RF insert (silicone is RF-transparent).
3. M3 × 10 flat heads from the top, 0.8 mm nylon washer between plate and PCB, nylon nut. Snug only.
4. **12 V:** cable in through the **PG7 gland** in the back wall (outside the bay: 48 in at 18.0 in,
   24 in at 15.5 in, 18 in at 9.575 in), along the back wall above the channel, to driver J1.
   Leave a drip loop outside. Outside the hood on the same cable: **inline ATM fuse** (§2) next to
   the supply, optional inline switch, inline connector. 18 AWG (0.75 mm²) round cable, OD 5–6.5 mm
   (the PG7 range); on 48 in keep it ≤ 2 m at full load (≈ 0.5 V drop) or splice to 16 AWG.
5. Bus cable driver J2 ↔ brain J3 (6-pin). Panel cable brain J5 → along the front wall, above the
   channel, in adhesive clips → panel J1. Above the channel the front wall is in the shadow of the
   lip: the cable does not block light.
6. Optional (reef): silicone conformal coat, masking terminals, connectors and USB-C. Flash the
   brain before you mount it (USB-C faces the strip run; you can reach it only with the window out).
7. Optional: black vinyl on the window top face under the bay to hide the boards (not metal foil).

### 8.7 Panel, gland, vents
1. Panel per §7. Shim with washers until each cap clicks with a light press.
2. PG7 gland: O-ring outside, nut inside with its **flats up/down** (only 15.9 mm between the channel
   top and the top leg). Vent plugs the same way. Both sit in the core notches.

### 8.8 Antenna placement
The brain's ESP32-C3-WROOM-02 PCB antenna (module end, 18 × 6 mm) is mounted 0.8 + 1.6 + 3.2 mm
below the ceiling, so solid metal above it would detune it. In the bay it has:

| Direction | What is there |
|---|---|
| Up | **RF window** (flush acrylic/HDPE insert) over the antenna. 48 in: 60 × 34 mm centered, ≥ 27 mm of opening to each side along the hood, ≥ 8 mm across. 24/18 in: 40 × 34 mm, 14 mm of opening on the driver side, 26 mm on the other. The 1/2 in tube is 7 mm beyond the window's back edge, the front top leg 4 mm beyond its front edge |
| Down | The clear window, 4.75 in opening |
| Front | Front wall 34 mm away |
| Sides | Open bay; 48 in: the driver is 18 mm behind the brain; 24/18 in: the driver is 6 mm beside the antenna edge (its PCB is under the plate, not over the antenna) |

The window cannot be wider across: the front top leg and the tube limit it, so the 10 mm target is
met along the hood only. The aluminum shell is a closed box at 2.4 GHz apart from the RF window and
the bottom window. Expect shorter range than rev 2 (wood top). Check the RSSI in the app: better
than −70 dBm is good. If it is weak: put the router/AP in line of sight of the hood top or the tank
front; do not cover the RF window or the tube's side of it. If it is still weak, the fix is a brain
with an **ESP32-C3-WROOM-02U** (U.FL) and a small external antenna on top of the RF insert.

### 8.9 Window (fit / remove)
1. Peel the film. With the left end L off, slide the window into both channel slots from the left,
   until it touches the right end leg.
2. Fit the left end L: 2 flat heads into the tee nuts.
3. Bumper feet under the channels at the 4 corners if the hood rests on the rim.
4. To clean: unplug, turn out the 2 left-end screws, pull the end L off, slide the window out, wash,
   slide it back. No sealant on the window.

---

## 9. Sealing and water

| Path | Protection |
|---|---|
| Bottom | Full-width window in the channel slots (1/32 in play). No gasket: drips run off; a splash may wet the slot edge, which is below the boards and strips |
| Sides and ends | Solid aluminum walls; corner seams and top-leg seams in neutral-cure silicone |
| Top | All aluminum; plate, top legs and RF insert bedded in silicone; every screw bedded |
| Cable entry | PG7 gland (IP68); drip loop on the cable |
| Buttons, LEDs | Silicone membrane behind the leg |
| Breathing | ePTFE vent plug(s) in the back wall (pass air and vapor, block water) |

The hood is closed on top and on the sides: no open vent can let drips in. The plate does the
cooling, so vents are not needed for heat; the vent plugs stop the box from pumping humid air as
it heats and cools. Splash-resistant, not waterproof: do not hose or submerge.

---

## 10. Thermal estimate (48 in, 25 °C room)

Model: ~78 % of the electrical power becomes heat in the strips and flows into the plate, plus
~1.5 W from the boards. The plate (4.0 × 46.75 in, 0.121 m², 1/8 in thick, so nearly isothermal)
loses heat from its top by natural convection (~6 W/m²K) and radiation (flat black: ~6 W/m²K; bare
aluminum: < 1 W/m²K). The top legs take some heat through the silicone seams, the tube adds fin
area, and a smaller path goes down to the window and the tank.

| Load (48 in) | Plate / strip, **black top** | Plate / strip, bare top | Previous minimal, black |
|---|---|---|---|
| 67 W (old 2 / in RGBW strips) | 45 / 49 °C | 54 / 58 °C | 48 / 52 °C |
| 55 W | 42 / 46 °C | 49 / 53 °C | 44 / 48 °C |
| **40 W** (all channels 100 %, 1 / in strips) | 37 / 41 °C | 43 / 47 °C | 40 / 44 °C |

Rise per watt per inch of strip is the same for 24 and 18 in. Accuracy about ±5 °C.

**Recommendation:** paint the plate top (and the L top legs, if you like) flat black. Then no
`powerBudgetW` limit and no fan are needed (set `powerBudgetW` to the full load, 40 / 17 / 12 W, as a
guard). With a bare top the thermal budget is **62 W** (48 in), **27 W** (24 in), **18 W** (18 in), above
the 1 / in full load, so the full-load guard is enough there too.
Room above 25 °C: subtract ~1.5 W per °C (48 in). Keep 4 in of free air above the hood and do not
put anything on the top.

The boards sit on the same plate: about **plate + 3–5 °C** (≤ ~50 °C at full load, black top). All
parts are rated ≥ 85 °C; the CR1220 is fine to 60 °C. The driver's LM75 now reads close to the plate
temperature, which is a good proxy for the strips. The window is 0.62 in below the LEDs and stays
below ~40 °C.

---

## 11. Hanging or rim mount

| Method | How |
|---|---|
| **Hanging** | Two cables to S-hooks (or the kit's hooks) through the 1/4 in cross holes in the tube, 1.5 in from each end. The load goes tube → tapped screws → plate → screws → core → top legs → walls. Hang 4–8 in above the water |
| **Rim** | The L bottom edges and the bumper feet on the channels sit on the tank's end frames. On 48 in the bay sits over the center brace |

Control end (right) toward the side you can reach; back (cable gland) toward the wall. The left end
must stay reachable (window removal), or lift the hood off to clean the window.

---

## 12. Comparison (48 in)

| | Rev 2 | Previous minimal | **Minimal (flat)** |
|---|---|---|---|
| First hood cost | $335 | $299 | **$344** |
| Each additional | $247 | $235 | **$282** |
| Fabricated part types | 14 | 7 | **8** (front/back L, end L, channels, core, plate, tube, window, RF insert) |
| Screws and bolts (48 in) | ~85 | 56 | **51** (16 top leg, 16 plate, 4 end, 5 tube, 8 board, 2 panel), none in the window |
| Height | 2.5 in (3.0 over the tube) | 1.45 in (1.95) | **1.0 in (1.5)** |
| Light | Unclipped 120° beams | 86 % direct | **93 % direct, 120° beams unclipped** |
| Thermal at 67 W (old 2 / in strips) | Needs a 55 W budget or fan | 48 °C plate (black) | **45 °C plate (black)** |
| Looks | Dark wood box, metal corners | Slim metal frame, wood top edges | **All-aluminum slab, black/metal top, no wood visible** |
| Build time | ~2 weekends | ~1 day + finish cure | **~1 day** + epoxy and urethane cure |

---

## 13. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line.
* **GFCI** outlet or plug-in GFCI adapter.
* **Drip loops** on the AC cord and the 12 V cable.
* **Inline fuse** per §2, close to the supply. Never bypass or upsize it. The driver's 15 A SMD fuse
  (rev B) is only a backup.
* Polarity check with a meter before the first power-on.
* Unplug before you remove the window. Let it cool before cleaning.
* The top can reach ~45–55 °C at full power: warm, not burning, but keep it clear.

---

## 14. Checklist

- [ ] Front/back L top legs cut back 5/8 in; end L top legs ripped to 5/8 in; all holes drilled
- [ ] Plate drilled, tube holes tapped 8-32, RF window cut; top painted black
- [ ] Channels epoxied, lower leg flush with the L edge, slots clean
- [ ] Core cut (slots, bay, pocket, notches), drilled, 2 coats spar urethane, white underside; tee nuts in
- [ ] Frame, core and plate screwed and bedded in silicone; top flush; RF insert in
- [ ] Strips in order at 2.06 / 2.69 / 3.31 / 3.94 in, held every 4–6 in
- [ ] One feed per strip at the bay end; 48 in jumpers line to line; white = +12 V and W only
- [ ] THT leads trimmed + Kapton; pads; boards screwed (brain before the tube); antenna under the RF window
- [ ] Driver rev B (no fuse holder, no tall can); inline ATM fuse on the cable
- [ ] Tube on, screw tips flush under the plate, plugs in
- [ ] Panel: membrane, caps, all 4 buttons click, both LEDs visible; cable to J5
- [ ] PG7 gland → J1; vent plug(s) in
- [ ] Window slid in; left end L on (2 screws)
- [ ] App: strip types, order, total LED counts; `powerBudgetW` per §10; RSSI checked
- [ ] GFCI, drip loops, supply outside and dry
- [ ] 30 min at full load: top warm to the hand (< 55 °C), no hot smell

---

## 15. CAD files

| File | Content |
|---|---|
| `cad/hood_min.scad` | Parametric model: `L_in` (18/24/48), `W_in`, `bay_in`, `margin_in`, `pitch_in`, `split_over_in`, `plate_black`, `show_elec`, `show_hooks`, `view` |
| `cad/render.py` | Regenerates every PNG, the SVG/DXF cut sheets (48 and 24 in) and the cap STL: `python3 cad/render.py [views...]` |
| `cad/out/cutsheet_min{48,24}.svg` | 1:1 cut sheet with dimensions and hole lists (mm units) |
| `cad/out/cutsheet_min{48,24}.dxf` | Outlines only (mm) for CNC or laser |
| `cad/out/button_cap.stl` | 6 mm panel button cap |

Views: `assembled`, `exploded`, `section`, `end`, `corner`, `top`, `bottom`, `rear`, `elec`,
`panel`, `cap`, `cutsheet`, `cutparts`, `cuttext`, `cutdxf`. Every run prints the key numbers
(`ECHO: "DIMS ..."`: heights, bay clear height, part margins, direct-light %, runs, bay, slots,
plate, window, every hole list, board and RF window positions). Example for an 18 in cut sheet:

```sh
cd enclosure/minimal/cad
openscad -o out/cutsheet_min18.svg -D 'L_in=18' -D 'view="cutsheet"' hood_min.scad
openscad -o out/cutsheet_min18.dxf -D 'L_in=18' -D 'view="cutdxf"' hood_min.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`.
