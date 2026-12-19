# AquaLight minimal hood: enclosure and build guide

The cheapest, simplest AquaLight hood. Four **1 × 1 × 1/8 in aluminum L-angles** form the base
(leg = wall, horizontal leg = bottom flange). A **1/4 in plywood top** sits on the walls and is held
by ten short **L brackets cut from the same stock**. Two **0.063 in aluminum plates, 4.0 in wide**, lie
on top of the plywood over long slots: the LED strips stick to their undersides and the plates
shed the heat straight into the room. A **1/2 in square tube** runs on top as stiffener and hook
point. The **acrylic window** screws up against the bottom flanges on a foam gasket. Only 12 V
DC goes into the hood.

Lengths: **48 in** (main size) and **24 in**; 18 in also works (`L_in = 18`). Width **6.0 in**,
height **1.45 in** (1.95 in over the tube).

![assembled 48 in](images/min48_assembled.png)

![cross-section](images/min_section.png)

| View | Image |
|---|---|
| Assembled 24 in | [images/min24_assembled.png](images/min24_assembled.png) |
| Exploded 48 in / 24 in | [images/min48_exploded.png](images/min48_exploded.png) · [images/min24_exploded.png](images/min24_exploded.png) |
| Cross-section (strips, beams, heights) | [images/min_section.png](images/min_section.png) |
| Bracket joint (end view section) | [images/min_end.png](images/min_end.png) |
| Corner (notched end flange, brackets) | [images/min_corner.png](images/min_corner.png) |
| Top | [images/min_top.png](images/min_top.png) |
| Bottom, electronics bay over the brace | [images/min48_bottom.png](images/min48_bottom.png) |
| Electronics bay | [images/min_electronics.png](images/min_electronics.png) |
| Control panel | [images/min_panel.png](images/min_panel.png) |
| Rear (input, switch, vent plugs) | [images/min_rear.png](images/min_rear.png) |
| Cut sheets | [images/cutsheet_min48.png](images/cutsheet_min48.png) · [images/cutsheet_min24.png](images/cutsheet_min24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines, mm) | `cad/out/cutsheet_min48.svg/.dxf`, `cad/out/cutsheet_min24.svg/.dxf` |
| Button cap (3D print) | `cad/out/button_cap.stl` |

Wiring is the same as rev 2: [../images/wiring.png](../images/wiring.png).

---

## 1. Design decisions

| Item | Choice | Why |
|---|---|---|
| Walls + bottom | 1 × 1 × 1/8 L, leg vertical, flange inward at the bottom; front/back full length, ends 5.75 in between them | Your stock; one part is wall, window seat and rim foot |
| Corners | End L flange cut back 7/8 in at each end (two hacksaw cuts); end leg butts inside the front/back legs | Flush bottom, no miters |
| Walls → top | 1 in pieces of the same L, one leg trimmed to 3/4 in; **2 screws each, tapped 8-32, no nuts** | Works with L only; C-channel not needed. The trim clears the flange root |
| Top | 1/4 in (6 mm) Baltic birch, full 6 × L, with one 3.5 in slot per strip run | One part covers the 1 in gap each side of the plate, carries the brackets, and is RF-transparent over the antenna |
| Heat sink | 0.063 in aluminum, **4.0 in** wide, **on top** (outside); 1/4 in lap onto the plywood each side, bedded in silicone | Outside air on the whole top face. Wider plates do not add light (see §3) |
| Strips | On the plate underside, centered, 0.625 in pitch | Lowest possible mount with the plate on top; see coverage in §3 |
| Electronics | In a 4.5 in **bay** with no LEDs: the center (over the tank brace) on 48 in, the control end on 24/18 in; hung from the plywood | Only place with 50–58 mm of width and no light to block |
| Tube | 1/2 in square, full length, centered on the plates; 2 screws at the ends; 1/4 in cross holes 1.5 in from each end = hook points | Stiffener + hanging with no eye bolts |
| Window | 1/8 in clear extruded acrylic, full footprint, **under** the flanges; 3/8 in EPDM foam gasket; nylon thumb screws into tapped flanges | Tool-free removal; screws are outside the seal line |
| Panel | Right end L leg; PCB behind it | 0.87 in board fits the 0.875 in clear height |
| Power | GX16-2 + mini IP65 rocker in the back leg, next to the bay | Shortest 12 V run; nothing sticks out at the front |
| Breathing | 1–2 ePTFE vent plugs (M12) in the back leg | Equalizes pressure, blocks water; no open vents needed (§9) |

### How it differs from rev 2

| | Rev 2 (`../README.md`) | Minimal |
|---|---|---|
| Shell | Plywood box (front, back, ends, top, cleats, ledgers, brace) + L corners | Aluminum L perimeter + one plywood top |
| LED plate | Inside, 1/4 in above the window | **Outside on top**, strips on its underside |
| Strip height above the window | 0.25 in, beams unclipped | 1.19 in, beams clipped by the flanges (83–88 % direct, §3) |
| Boards | Above the plate, under the top | In an LED-free bay, under the plywood |
| 48 in center gap | 2.5 in | 4.5 in (it is the bay); strip ends move 0.875 in closer to the tank ends |
| 24 in strips | 21 in | 18 in (bay needs 4.5 in) |
| Vents | Back slots + top exhaust slot | None; ePTFE vent plugs only |
| Finish | Stain + 3 coats urethane on all wood | Top only (one part) |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W × H | 18 × 6 × 1.45 in | 24 × 6 × 1.45 in (610 × 152 × 37 mm) | 48 × 6 × 1.45 in (1219 × 152 × 37 mm) |
| Over the tube | 1.95 in (50 mm) | 1.95 in | 1.95 in |
| Strip runs | 1 × 12 in | 1 × 18 in | 2 × 21 in |
| Bay (electronics) | 4.5 in at the right end | 4.5 in at the right end (18.75–23.25 in) | 4.5 in center (21.75–26.25 in) |
| LEDs in the app: white / RGB / each RGBW | 12 / 12 / 24 | 18 / 18 / 36 | 42 / 42 / 84 |
| Worst-case load (all 100 %) | 19 W, 1.6 A | 29 W, 2.4 A | 67 W, 5.6 A |
| Driver fuse F1 (ATM) | 2 A | 3 A | 7.5 A |
| Supply | 12 V 3 A brick | 12 V 5 A brick | Mean Well LRS-100-12 or 12 V 8 A brick |
| Weight (approx.) | 3 lb | 3.8 lb (1.7 kg) | 6.9 lb (3.1 kg) |

Strip lengths are multiples of 3 in. Load formula: `docs/LOADS_AND_SCALING.md`.

### Heights (from the window bottom)

| Level | in | mm |
|---|---|---|
| Window bottom / top | 0 / 0.118 | 0 / 3.0 |
| Gasket (compressed) = flange bottom | 0.150 | 3.8 |
| Flange top | 0.275 | 7.0 |
| Wall top = plywood underside | 1.150 | 29.2 |
| **LED face** (in the plywood slot) | **1.307** (1.19 above the window top) | 33.2 |
| Plywood top = plate underside | 1.386 | 35.2 |
| **Plate top (body height)** | **1.449** | 36.8 |
| Tube top | 1.949 | 49.5 |

### Strip spacing (all sizes)

| Item | Value |
|---|---|
| Window opening (between the flange edges) | 4.0 in, y = 1.0 to 5.0 in from the front face |
| Strip centers from the front face | **2.062, 2.687, 3.312, 3.937 in** (52.4, 68.3, 84.1, 100.0 mm) |
| Order front → back | WHITE, RGB, RGBW front, RGBW back |
| Plate | 4.0 in wide (y 1.0–5.0 in); plywood slot 3.5 in (y 1.25–4.75 in) |

---

## 3. Light coverage and plate width

With the plate on top, the LEDs are 1.03 in above the flange tops. A 120° beam reaches 1.79 in
sideways in that height, so **no strip position gives an unclipped 120° beam** with 1 in flanges.
The flange edges cut the beam; the rest of the light leaves directly. Share of each strip's light
that leaves directly (long Lambertian strip, 2D):

| Pitch | Strip centers (in) | Outer / inner strip direct | Average direct | Est. with one bounce (white/bare Al flange tops) |
|---|---|---|---|---|
| 0.5 in | 2.25 … 3.75 | 85 / 89 % | 87 % | ~92 % |
| **0.625 in (used)** | **2.06 … 3.94** | **83 / 88 %** | **86 %** | **~91 %** |
| 0.75 in | 1.88 … 4.13 | 80 / 88 % | 84 % | ~90 % |
| 1.0 in | 1.5 … 4.5 | 70 / 87 % | 79 % | ~86 % |

Clip angles for the outer strips (0.625 in pitch): 46° toward their own side, 71° toward the
other side. Light above ~45° from vertical mostly hits the tank glass in the first inches anyway,
so the tank floor sees nearly the same spread as with rev 2. Spreading the strips wider only
loses light; packing them closer mixes colors better. **0.625 in** leaves 0.23 in between strips
for handling.

**Wider plate (5–5.5 in)?** Not worth it. The flanges set a 4.0 in window: a strip outside it sends
its light onto the flange. A wider plate only helps heat: about −3 °C (5.0 in) or −4 °C (5.5 in) at
67 W (§10), but it covers the plywood over the antenna and costs a wider sheet.

Lower LEDs would need a separate LED plate inside the box (that is rev 2).

---

## 4. Metal cut list

All L-angle is 1 × 1 × 1/8 in; x is measured from the hood's **left** end, y from the **front** face.
Hole positions are also on the 1:1 cut sheets.

| Part | Qty | 18 in | 24 in | 48 in | Holes / notes |
|---|---|---|---|---|---|
| D Front wall L | 1 | 18.0 | 24.0 | 48.0 | Leg: brackets (4.3 mm, countersunk outside) at x = 2.5 + (24 in: 18.0; 18 in: 12.0; 48 in: 26.75, 45.5), 0.563 in up. Flange: tap 8-32 at x = 1.5 then every ≤ 8 in to L − 1.5 (48: 1.5, 9, 16.5, 24, 31.5, 39, 46.5; 24: 1.5, 8.5, 15.5, 22.5), 0.4 in from the outer face |
| E Back wall L | 1 | 18.0 | 24.0 | 48.0 | Leg: brackets at 2.5 + (24: 16.0; 18: 10.0; 48: 21.25, 45.5). GX16 16 mm hole, rocker 21 × 15 mm, vent plug 12.5 mm, all 0.563 in up: 48 → 26.85 / 27.85 / 6 and 42; 24 → 17.15 / 18.15 / 9; 18 → 11.15 / 12.15 / 6. Flange: same tapped holes as the front |
| F End walls L | 2 | 5.75 | 5.75 | 5.75 | **Notch:** cut the flange off the first and last 7/8 in (keep the leg). Leg: brackets at 0.75 and 5.25 in from the front face (5.75 in piece: 0.625 and 5.125), 0.563 in up. Flange: tap 8-32 at the center, 0.4 in from the outer face. Right end: panel holes (§7) |
| G Brackets | 8 (18/24) · 10 (48) | 1.0 | 1.0 | 1.0 | Cut 1 in pieces; trim one leg to **3/4 in**. Holes tapped 8-32 (#29 drill): vertical leg 0.437 in from the outer corner, horizontal leg 0.525 in from the outer corner, both centered on the 1 in length |
| H Tube 1/2 in sq., 1/16 wall | 1 | 18.0 | 24.0 | 48.0 | Top wall 3/8 in access holes + bottom wall 4.3 mm at x = 0.4 and L − 0.4. Side walls: 1/4 in cross holes at x = 1.5 and L − 1.5, through both sides, mid-height. Plastic end plugs |
| C Plates 0.063 in Al | 1 (48: 2) | 13.06 × 4.0 | 19.06 × 4.0 | 2 × 22.06 × 4.0 | 4.3 mm at the tube screw; #6 (3.6 mm) at the outer end 0.4 in in, 0.75 in from each long edge, and at the bay end 1/8 in in, 0.2 in from each long edge |

L-angle used: 48 in hood 117.5 in (~10 ft), 24 in 67.5 in. Tube 48 / 24 in.

### Sheet parts

| Part | Qty | Material | 18 in | 24 in | 48 in | Notes |
|---|---|---|---|---|---|---|
| A Top | 1 | 1/4 in (6 mm) Baltic birch | 18 × 6 | 24 × 6 | 48 × 6 | Slots 3.5 in wide (y 1.25–4.75): 24 in → x 0.688–18.812; 48 in → x 0.688–21.812 and 26.188–47.312. Holes: bracket + tube 4.3 mm countersunk, M3 board holes 3.4 mm countersunk, #6 pilots 2.0 mm |
| B Window | 1 | 1/8 in clear extruded acrylic | 17.94 × 5.94 | 23.94 × 5.94 | 47.94 × 5.94 | 1/4 in holes (thermal clearance) at every flange screw |
| Membrane | 1 | 0.5 mm clear silicone sheet | 3.6 × 0.75 | same | same | Behind the panel holes |

---

## 5. Parts and cost (USD, 2026 typical big-box / Amazon)

### 5.1 Size-specific materials

| Item | 18 in | 24 in | 48 in |
|---|---|---|---|
| 1/4 in Baltic birch (2 × 2 ft; 48: 2 × 4 ft, makes 4 tops) | $12 | $12 | $20 |
| 0.063 in aluminum sheet 12 × 24 in (makes 3 plates 4 × 24) | $25 | $25 | $25 |
| 1/8 in clear acrylic (12 × 24 in; 48: 24 × 48 in, makes 4) | $15 | $15 | $50 |
| 1 × 1 × 1/8 L-angle and 1/2 in tube (you have them) | $0 | $0 | $0 |
| **Subtotal** | **$52** | **$52** | **$95** |

### 5.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| GX16-2 panel socket + plug, rated ≥ 7 A (or an 8 A-rated 5.5 × 2.5 mm panel jack) | 1 set | $7 |
| Mini rocker (KCD1 type, 21 × 15 mm cutout) with IP65 silicone boot, rated 10 A 125 VAC (fine at 12 V DC) | 1 | $5 |
| ePTFE breather vent plugs M12 × 1.5, IP67 (pack) | 1–2 | $8 |
| Stainless #8-32 flat heads 3/8 and 1/2 in, #8-32 × 1 in pan heads + 2 nylocks, #6 × 3/8 in pan wood screws | 1 assortment | $10 |
| #8-32 × 3/8 in nylon thumb screws, black (25 pack) | 10–16 | $8 |
| M3 kit: 6 mm and 12 mm F-F nylon standoffs, M3 × 10 flat heads, M3 × 6 pan heads | 1 | $10 |
| Closed-cell EPDM foam tape 1/16 × 3/8 in | 1 roll | $8 |
| 0.5 mm clear silicone sheet (membrane) | 1 | $9 |
| Clear bumper feet, 1/4 in tall | 4 | $5 |
| 1/2 in square tube end plugs | 2 | $4 |
| Stainless S-hooks (for the hanging cables) | 2 | $4 |
| 20 AWG silicone wire (leads, jumpers) | 1 set | $10 |
| 16 AWG 2-conductor cable, 10 ft (supply → hood) | 1 | $9 |
| JST XH 8-pin cable (48 in: 600 mm; 24 in: 150 mm) | 1 | $6 |
| Black vinyl lettering (POWER, MODE, +, −, STATUS, NET) | 1 | $6 |
| **Subtotal** | | **$109** |
| Optional: adjustable steel-cable hanging kit | 1 | $12 |

### 5.3 Shared consumables (first hood only)

| Item | Cost |
|---|---|
| Oil stain, 1/2 pt (Minwax **Dark Walnut** or **Ebony**) | $9 |
| Spar urethane, satin, 1/2 pt (Minwax **Helmsman**) | $12 |
| Neutral-cure silicone: **GE Silicone 2** (oxime cure) or **Permatex Ultra Black/Grey** (sensor-safe). Not acetoxy (vinegar smell) near electronics | $9 |
| High-heat spray: flat black (plate top) + white (plywood underside) (Rust-Oleum High Heat) | $16 |
| Kapton tape + adhesive cable clips + heat-shrink | $10 |
| Sandpaper 120/220, maroon Scotch-Brite | $8 |
| **Subtotal** | **$64** |

### 5.4 Totals (excludes LED strips, PCBs, tools)

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Size-specific | $52 | $52 | $95 |
| Hardware | $109 | $109 | $109 |
| Supply + cord | $12 | $15 | $31 |
| **Each additional hood** | **$173** | **$176** | **$235** |
| + shared consumables (first hood) | $64 | $64 | $64 |
| **First hood** | **$237** | **$240** | **$299** |

Most of the cost is hardware and the supply, so the cash saving against rev 2 is modest
(48 in: $299 vs $335). The real saving is parts and build time (§12).

---

## 6. Tools

| Required | Nice to have |
|---|---|
| Hacksaw or miter saw with a non-ferrous blade; files; deburr tool | Drill press |
| Drill; bits 2.0 mm (5/64), #29 (0.136), 4.3 mm (11/64), 1/4, 3/8 in; step bit to 5/8 in (16 mm); countersink | Bench vise with soft jaws |
| **8-32 tap** + tap handle, cutting fluid (WD-40 is fine on aluminum) | Oscillating tool (bracket trim) |
| Jigsaw (plywood slots) | Router with a flush-trim bit |
| Square file or nibbler (rocker cutout, LED slots) | |
| Acrylic scoring knife, metal straightedge, clamps, square, tape | |
| Soldering iron, wire stripper, multimeter, heat gun | |

---

## 7. Control panel (right end)

The right end L leg is 1 in tall; above the flange the clear height is 0.875 in (22.2 mm), so the
88 × 22 mm panel PCB stands upright behind the leg, resting on the flange, top edge under the
plywood. The button row is 7 mm below its top edge = **0.724 in above the leg bottom**.

![panel](images/min_panel.png)

| Layer (outside → in) | Detail |
|---|---|
| L leg | Buttons: 1/4 in holes at 1.740, 2.252, 2.764, 3.276 in from the front face. LEDs: 3 × 6 mm slots at 3.748, 4.102 in. M3 countersunk at 1.409, 4.591 in. All on one line 0.724 in up |
| Caps | 6 mm round (`cad/out/button_cap.stl`, PETG), 0.8 mm proud |
| Membrane | 0.5 mm clear silicone strip bonded inside the leg with neutral-cure silicone around (not over) the holes |
| Standoffs | M3 × 12 mm F-F nylon + ~1 mm washer: membrane to PCB face = 13 mm (plunger height) |
| PCB | Component side toward the leg; JST XH 8 on the back; cable to brain J5 |

Legend: black vinyl letters on the leg just below each hole. The end brackets sit in the corners
(0.25–1.25 in from each face) and clear the PCB by 0.02 in: fit the brackets first.

---

## 8. Build steps

### 8.1 Cut and drill the metal
1. Cut front/back L to the hood length, the two ends to **5.75 in**, the tube to length, and the
   brackets (1 in pieces). File every end square; break all edges.
2. End walls: hacksaw down the root of the flange 7/8 in from each end, then across, and file the
   notch flush with the leg.
3. Brackets: cut one leg of each to **3/4 in**.
4. Print the cut sheet at 100 % (check the 1 in scale), tape it on, center-punch.
5. Drill: wall bracket holes 4.3 mm + countersink outside; flange window holes #29; bracket holes
   #29; back-wall GX16 (16 mm step bit), vent (12.5 mm), rocker (drill corners, file to 21 × 15 mm);
   right-end panel holes. Tube: 3/8 in access holes in the top wall, 4.3 mm through the bottom wall
   below them, 1/4 in cross holes through both side walls.
6. **Tap 8-32**: all bracket holes and all flange window holes (straight, with fluid, back off
   every half turn).
7. Plates: cut 4.0 in wide strips from the sheet, length per §4; drill per the cut sheet.
8. Brushed finish: 220 grit lengthwise, then Scotch-Brite; wipe with alcohol. Reef tanks: 1–2 coats
   of clear enamel on the outside against salt creep.
9. Plate top: **flat black high heat** (recommended, §10); mask the underside lanes, leave the
   strip side bare.

### 8.2 Plywood top
1. Cut 6.0 in × L. Lay out the slots; drill 3/8 in at the corners, jigsaw, file straight.
2. Drill the bracket and tube holes (4.3 mm), M3 board holes (3.4 mm), #6 pilots (2.0 mm);
   countersink from the top.
3. Stain the top and edges; **spar urethane, 3 coats, every face and the slot edges**. Underside:
   1 coat urethane, then high-heat white (reflector).

### 8.3 Frame
1. Screw each bracket to its wall (#8-32 × 3/8 flat head from outside into the tapped bracket).
   Horizontal leg flush with the wall top.
2. Dry fit: front, back and both ends upside down on the plywood. Square the corners.
3. Run a thin bead of neutral-cure silicone on every wall top edge and in each inside corner seam.
4. Screw the plywood down: #8-32 × 1/2 flat heads from the top into the brackets. Wipe off the
   squeeze-out; let it cure 24 h.

### 8.4 Plates and tube
1. Bead of neutral-cure silicone along both 1/4 in laps and the end laps.
2. Lay the plates (black up), press, fix the #6 × 3/8 pan wood screws (4 per plate).
3. Tube on the center line; #8-32 × 1 in pan heads through the access holes, tube, plate,
   plywood; nylock under the plywood. Plug the tube ends.

### 8.5 Strips (from below, window off)
1. Clean the plate underside lanes with alcohol. Stick the strips (front → back WHITE, RGB, RGBW
   front, RGBW back) at the centers in §2. Runs: 48 in x = 0.75–21.75 and 26.25–47.25; 24 in
   0.75–18.75; 18 in 0.75–12.75.
2. Kapton strap or a dab of neutral-cure silicone every 4–6 in.
3. **One feed per strip, at the bay end.** Solder 20 AWG silicone leads to the bay-end pads of the
   left run (24/18 in: the only run) and take them to driver J4–J7 (CH1 white: +12 V and W only).
4. **48 in bay jumpers:** from the same pads, one ≤ 5 in wire per line across the bay to the
   start pads of the right run, line to line: +12V→+12V, R→R, G→G, B→B, W→W (5 wires RGBW, 4 RGB,
   2 white). This is the normal way to extend a strip. Never join + to a color line. Clip the
   jumpers to the plywood underside, above the boards. Heat-shrink every joint.
5. In the app, enter the total LED count of each strip (§2).

### 8.6 Electronics (bay)
1. M3 × 10 flat heads from the top through the plywood into M3 × 6 F-F standoffs.
2. **Driver** at the back of the bay, terminals toward the back wall. **Brain** at the front,
   **antenna edge toward the front** (§8.8). Parts face down.
3. 12 V: GX16 pin 1 → rocker → driver J1 +; pin 2 → J1 −, 18 AWG twisted. Fuse F1 per §2.
4. Bus cable driver J2 ↔ brain J3 (6-pin). Panel cable brain J5 → right end along the front, in
   adhesive clips under the rail.
5. Optional (reef): silicone conformal coat, masking terminals, connectors and USB-C. Optional:
   black vinyl on the window top face under the bay to hide the boards (not metal foil).

### 8.7 Panel, power parts, vents
1. Panel per §7. Shim with washers until each cap clicks with a light press.
2. GX16 and rocker: bed the flanges in silicone, tighten the nuts inside. Vent plugs: O-ring
   outside, nut inside.

### 8.8 Antenna placement
The brain's PCB antenna must not be boxed in by metal. In the bay it has:

| Direction | What is there |
|---|---|
| Up | Plywood only: the plates stop 5/16 in into the bay; the tube is 1.3 in away sideways |
| Down | The clear window (the antenna edge is 0.26 in inside the front flange edge) |
| Front | Front L leg, 1.1 in (29 mm) away |
| Sides | Open bay, strip ends ≥ 0.4 in away |

So the RF leaves up through the wood (to the room) and down/forward through the acrylic. Expect
normal room range for Wi-Fi and BLE (similar to rev 2). Check the RSSI in the app: better than
−70 dBm is good. If it is weak, raise the router/AP line of sight to the hood top; do not cover
the bay with foil, metal tape or a metal lid.

### 8.9 Window (attach / remove)
1. Foam tape on the flange bottoms all around, **inboard** of the screw holes (0.6–0.975 in from
   the outer face), butt-joined at the corners.
2. Peel the film, hold the window up, and turn in the nylon thumb screws (16 on 48 in, 10 on
   24 in). Snug only; nylon cannot crack the acrylic.
3. Bumper feet under the 4 corners if the hood rests on the rim.
4. To clean: unplug, turn out the thumb screws, drop the window, wash, refit. No sealant on the
   window.

---

## 9. Sealing and water

| Path | Protection |
|---|---|
| Bottom | Full-footprint window + 3/8 in EPDM foam gasket; screws outside the seal line |
| Sides and ends | Solid aluminum walls; corner seams and wall tops in neutral-cure silicone |
| Top | Plywood (urethane), plates and laps bedded in silicone; screws through it are bedded |
| Cable entry | GX16 (IP65 mated, cap when unplugged), flange bedded in silicone; drip loop on the cable |
| Switch | IP65 silicone boot |
| Buttons, LEDs | Silicone membrane behind the leg |
| Breathing | ePTFE vent plugs in the back leg (pass air and vapor, block water) |

The hood is closed: no open vent can let drips in. The plate on top does the cooling, so vents
are not needed for heat; the vent plugs only stop the box from pumping humid air through the
gasket as it heats and cools. Splash-resistant, not waterproof: do not hose or submerge.

---

## 10. Thermal estimate (48 in, 25 °C room)

Model: ~78 % of the electrical power becomes heat in the strips and flows into the plate. The
plate (4.0 × 43.5 in of strip zone, 0.112 m²) loses heat from its top face by natural convection
(~6 W/m²K) and radiation (flat black: ~6 W/m²K; bare aluminum: < 1 W/m²K), the tube adds a
little fin area, and a smaller path goes down through the box air to the window and the tank.

| Load (48 in) | Plate / strip, **black top** | Plate / strip, bare top | 5.5 in plate, black |
|---|---|---|---|
| **67 W** (all channels 100 %, max for 2 × 21 in) | **48 / 52 °C** | 58 / 62 °C | 44 / 48 °C |
| 55 W | 44 / 48 °C | 53 / 57 °C | 41 / 45 °C |
| 40 W (typical day) | 40 / 44 °C | 46 / 50 °C | 37 / 41 °C |

Rise per watt per inch of strip is the same for 24 and 18 in. Accuracy about ±5 °C.

**Recommendation:** paint the plate top flat black. Then no `powerBudgetW` limit and no fan are
needed (set `powerBudgetW` to the full load, 67 / 29 / 19 W, as a guard). With a bare top, set
`powerBudgetW` to **60 W** (48 in), **26 W** (24 in), **17 W** (18 in). Room above 25 °C: subtract
~1.5 W per °C (48 in). Keep 4 in of free air above the hood and do not put anything on the plates.

The window sits 1.19 in below the LEDs and stays near room + 10 °C. The boards in the bay see
about 35–40 °C at full load.

---

## 11. Hanging or rim mount

| Method | How |
|---|---|
| **Hanging** | Two cables to S-hooks (or the kit's hooks) through the 1/4 in cross holes in the tube, 1.5 in from each end. The load goes tube → end screws → plate + plywood → brackets → walls. Hang 4–8 in above the water |
| **Rim** | The bumper feet sit on the tank's end frames. On 48 in tanks the bay sits over the center brace |

Control end (right) toward the side you can reach; back (power input) toward the wall.

---

## 12. Comparison: rev 2 vs minimal (48 in)

| | Rev 2 | Minimal |
|---|---|---|
| First hood cost | $335 | **$299** |
| Each additional | $247 | **$235** |
| Fabricated part types | 14 (5 wood panels, cleats, ledgers, brace, 2 L types, tube, face bars, plate, bay plate, window) | **7** (walls, ends, brackets, top, plates, tube, window) |
| Screws and bolts (48 in) | ~85 | **56** (16 thumb screws, 20 bracket, 8 board, 8 plate, 2 tube, 2 panel) |
| Height | 2.5 in (3.0 over the tube) | **1.45 in (1.95 over the tube)** |
| Light | Unclipped 120° beams | 86 % direct, ~91 % with bounce |
| Thermal at 67 W | Needs a 55 W budget or fan | Full power with a black plate top |
| Looks | Dark wood box, metal corners | Slim metal frame, dark wood top edges, black/metal top |
| Build time | ~2 weekends (glue + 3 urethane coats on a box) | **~1 day** + finish cure (one wood part) |

---

## 13. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line.
* **GFCI** outlet or plug-in GFCI adapter.
* **Drip loops** on the AC cord and the 12 V cable.
* **Fuse** F1 per §2. Never bypass or upsize it.
* Polarity check with a meter before the first power-on.
* Unplug before you remove the window. Let it cool before cleaning.
* The plate top can reach ~50–60 °C at full power: warm, not burning, but keep it clear.

---

## 14. Checklist

- [ ] L parts cut, ends notched 7/8 in, brackets trimmed to 3/4 in, all holes drilled
- [ ] Bracket and flange holes tapped 8-32
- [ ] Plywood cut, slotted, drilled, stained, 3 coats spar urethane, white underside
- [ ] Walls on brackets, silicone on wall tops and corners, plywood screwed down, square
- [ ] Plates black side up, bedded, screwed; tube on, plugs in
- [ ] Strips in order at 2.06 / 2.69 / 3.31 / 3.94 in, held every 4–6 in
- [ ] One feed per strip at the bay end; 48 in jumpers line to line; white = +12 V and W only
- [ ] Driver and brain on standoffs; antenna edge to the front; bus cable; correct fuse
- [ ] Panel: membrane, caps, all 4 buttons click, both LEDs visible; cable to J5
- [ ] GX16 → rocker → J1; vent plugs in
- [ ] Gasket inboard of the screws; window on with thumb screws
- [ ] App: strip types, order, total LED counts; `powerBudgetW` per §10; RSSI checked
- [ ] GFCI, drip loops, supply outside and dry
- [ ] 30 min at full load: plate warm to the hand (< 55 °C), no hot smell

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
(`ECHO: "DIMS ..."`: runs, bay, slots, plates, strip centers, direct-light %, every hole list).
Example for an 18 in cut sheet:

```sh
cd enclosure/minimal/cad
openscad -o out/cutsheet_min18.svg -D 'L_in=18' -D 'view="cutsheet"' hood_min.scad
openscad -o out/cutsheet_min18.dxf -D 'L_in=18' -D 'view="cutdxf"' hood_min.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`.
