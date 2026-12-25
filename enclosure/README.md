# AquaLight hood (rev 2): enclosure and build guide

A slim DIY LED hood for the AquaLight controller. It is a stained plywood box with bare
aluminum corners: two **1 × 1 in L-angles** on each end and one **1/2 in square tube** along
the top. The four LED strips are on a flat aluminum plate **1/4 in above a removable acrylic
window** and span the full window front to back. The control boards sit **above the LED
plate**, the control panel is in the **right end**, and the 12 V input and switch are in a
recessed bay in the back. Only 12 V DC goes into the hood.

Lengths: **18, 24 and 48 in** (48 in is the main size; it has two strip runs with a center
gap over the tank brace). Width is **6.0 in** for every size, height **2.5 in** (3.0 in over
the tube).

![assembled 48 in](images/hood48_assembled.png)

![cross-section](images/hood_section.png)

| View | Image |
|---|---|
| Assembled 24 in | [images/hood24_assembled.png](images/hood24_assembled.png) |
| Exploded 48 in / 24 in | [images/hood48_exploded.png](images/hood48_exploded.png) · [images/hood24_exploded.png](images/hood24_exploded.png) |
| Cross-section (strip spacing, beams, heights) | [images/hood_section.png](images/hood_section.png) |
| Right end (L-angles, tube, panel) | [images/hood_end.png](images/hood_end.png) |
| Control panel close-up | [images/hood_panel.png](images/hood_panel.png) |
| Top | [images/hood_top.png](images/hood_top.png) |
| Rear (power bay, vents) | [images/hood_rear.png](images/hood_rear.png) |
| Bottom, center gap (48 in) | [images/hood48_bottom.png](images/hood48_bottom.png) |
| Electronics on top of the LED plate | [images/hood_electronics.png](images/hood_electronics.png) |
| Wiring | [images/wiring.png](images/wiring.png) |
| Cut sheets | [images/cutsheet_48.png](images/cutsheet_48.png) · [images/cutsheet_24.png](images/cutsheet_24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines in mm) | `cad/out/cutsheet_48.svg/.dxf`, `cad/out/cutsheet_24.svg/.dxf` |
| Button cap (3D print) | `cad/out/button_cap.stl` |
| **Minimal variant** (1.0 in tall, L-angle frame with a flat aluminum top, slide-in window, fewest parts) | [minimal/README.md](minimal/README.md) |
| **Rib-frame hood** (3/4 in L frame, 2 mm plate heat sink on VHB, 4 ribs + beam, full flush window screwed from below, driver in a center gap, brain/panel/fuse/12 V in a printed control module on the plate) | [rib/README.md](rib/README.md) |
| **Flat hood** (newest: the rib-frame hood without the top beam: 4 ribs at an equal pitch, eye bolts in ribs 2 and 3, one low printed control module flush with the rib tops (1.375 in), CONTROL board = brain + buttons in one, FPC antenna) | [flat/README.md](flat/README.md) |
| Strip mounting (lanes, tape, silicone, coating) for every hood | [../docs/LED_STRIPS.md](../docs/LED_STRIPS.md) |

---

## 1. Design in short

| Decision | Choice | Why |
|---|---|---|
| Shell | 1/2 in Baltic birch: front, back, 2 ends, top | One sheet, holds screws and inserts, stable when sealed |
| Corners | 1 × 1 × 1/8 in L-angle on the 4 end corners, flanges inward | Your stock. Bottom L's are the feet on the rim lips; top L's carry the tube |
| Top rail | 1/2 in square tube, full length, center line, screwed to both top L's | Your stock. Hook point, stiffener, and rain cap over the exhaust slot |
| LED plate | 0.063 in 5052 aluminum, hung under two 1/2 in ledgers | Heat spreader; flat, cheap, removable from below |
| Strip height | LED face **0.25 in** above the window | As close as practical; acrylic stays below ~50 °C |
| Window | 0.093 in clear **extruded acrylic**, full width, between the bottom L flanges | Cheapest clear sheet that does not yellow under LEDs and is fine to ~80 °C |
| Boards | Driver + brain hang from the top panel on M3 standoffs, above the plate | No rear chamber; wood above the antenna, 27 mm from the plate |
| Panel | **Right end**, in the 1/2 in band between the L-angle legs (see §6) | Reachable from the side of the tank; back faces the wall |
| Power | Recessed bay in the back: GX16-2 + sealed rocker | Nothing sticks out past the 6.0 in width |
| Finish | Oil stain (dark walnut / ebony) + spar urethane; aluminum bare, brushed | Dark wood, metal accents |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W × H | 18 × 6 × 2.5 in (457 × 152 × 64 mm) | 24 × 6 × 2.5 in (610 × 152 × 64 mm) | 48 × 6 × 2.5 in (1219 × 152 × 64 mm) |
| Height over the tube | 3.0 in (76 mm) | 3.0 in | 3.0 in |
| Strip runs | 1 × 15 in | 1 × 21 in | 2 × 21 in, 2.5 in center gap |
| LEDs per channel, all strips 1 / in | 15 | 21 | 42 |
| Worst-case load (all 100 %) | 14 W, 1.2 A | 20 W, 1.7 A | 40 W, 3.4 A (46 W with 4 × 48 in strips) |
| Inline ATM fuse (driver rev B has only a 15 A SMD backup) | 2 A | 3 A | 5 A |
| Supply | 12 V 3 A brick | 12 V 3 A brick | 12 V 5 A (Mean Well GST60A12 or LRS-75-12) |
| `powerBudgetW` (passive, 25 °C room, §10) | 20 W | 28 W | 55 W |
| Weight (approx.) | 2.5 lb (1.1 kg) | 3.5 lb (1.6 kg) | 6.5 lb (3.0 kg) |

All strips are 1 LED / in (RGBW = RGB + W chips side by side). Strip lengths are multiples of 3 in (the cut unit). Load formula:
`docs/LOADS_AND_SCALING.md`. In the app, enter the **total** LED count per strip (both halves).

### Heights (from the bottom of the L-angle = bottom of the window)

| Level | in | mm |
|---|---|---|
| Window bottom (flush with the L flanges) | 0.0 | 0 |
| Window top / wood bottom edges | 0.094 / 0.125 | 2.4 / 3.2 |
| LED face | 0.344 | 8.7 |
| LED plate top = ledger bottom | 0.485 | 12.3 |
| Top panel underside | 1.875 | 47.6 |
| Top panel top / top L-angle top | 2.375 / 2.5 | 60.3 / 63.5 |
| Tube top | 3.0 | 76.2 |

### Strip spacing and beam check (all sizes)

| Item | Value |
|---|---|
| Strip centers from the hood front face | **1.000, 2.333, 3.667, 5.000 in** (25.4, 59.3, 93.1, 127.0 mm) |
| Order front → back (default) | WHITE, RGB, RGBW front, RGBW back (reorder in the app) |
| Pitch | 1.333 in (33.9 mm) |
| Lowest framing corner | inside bottom edge of the front / back panel, 0.219 in (5.6 mm) below the LED face |
| 120° beam: half angle 60° → horizontal reach to that plane | 0.219 × tan 60° = 0.379 in |
| + half emitter width (5050) | + 0.098 in |
| Minimum strip center to inner wall | **0.477 in** → used **0.500 in** |
| Result | No beam is clipped by wood; the four beams overlap at the window and cover the full 5.0 in opening |

The ledgers and the plate are above the LEDs, and the window spans the full width, so the
front/back panels are the only framing near the beams.

---

## 3. Cut list (wood: 1/2 in Baltic birch)

L = hood length. Hole positions: cut sheets (print the SVG at 100 %).

| Part | Qty | 18 in | 24 in | 48 in | Notes |
|---|---|---|---|---|---|
| A Front | 1 | 17.75 × 1.75 | 23.75 × 1.75 | 47.75 × 1.75 | Plain. L − 1/4 in |
| B Back | 1 | 17.75 × 1.75 | 23.75 × 1.75 | 47.75 × 1.75 | 3/8 × 3 in vent slots (2 / 3 / 8). Power bay opening 2.75 × 1.0 in, 9.125–11.875 in from the panel's **right** end, 0.575 in above its bottom edge |
| C Ends | 2 | 5.0 × 1.75 | 5.0 × 1.75 | 5.0 × 1.75 | Right end: switch slot + 4 holes on a line 1.125 in above the bottom edge (§6) |
| D Top | 1 | 17.75 × 6.0 | 23.75 × 6.0 | 47.75 × 6.0 | 3/8 in × 45° chamfer on both long top edges. 3/8 in exhaust slot on the center line (5 / 11 / 33 in total). Blind: 3/4 in × 3/8 in deep eye-nut counterbores, 8 × M3 insert pilots |
| E End cleats | 2 | 5.0 × 0.625 | 5.0 × 0.625 | 5.0 × 0.625 | Glued inside each end, on the bottom; they back the window ends |
| F Ledgers 1/2 × 1/2 | – | front 15.5; back 4.2 + 7.45 | front 21.5; back 10.2 + 7.45 | front 2 × 22.5; back 22.5 + 11.2 + 7.45 | Rip from the sheet. Back ledger stops 0.15 in clear of the power bay plate |
| G Center brace | 1 | – | – | 5.0 × 1.39 | Two 3/4 in holes (air, wires). Splits the 48 in plate and ledgers |

### Other sheet parts

| Part | Qty | Material | 18 in | 24 in | 48 in |
|---|---|---|---|---|---|
| H Window | 1 | 0.093 in clear extruded acrylic | 15.94 × 6.0 | 21.94 × 6.0 | 45.94 × 6.0 |
| J LED plate | 1 (48 in: 2) | 0.063 in 5052 aluminum | 15.125 × 4.94 | 21.125 × 4.94 | 2 × 22.25 × 4.94 |
| N Power bay plate | 1 | 0.063 in aluminum (plate offcut) | 3.55 × 1.31 | same | same |
| K Face bars | 2 | 1/8 × 1/2 in aluminum flat bar | 6.0 | 6.0 | 6.0 |
| Membrane | 1 | 0.5 mm clear silicone sheet | 6.0 × 0.5 | same | same |

Window holes: 3/16 in, 1/4 in in from each long edge (8 / 10 / 18 holes). Plate holes: #6
(5/32 in), 1/4 in from each long edge, about every 5 in (into the ledgers).

### Aluminum stock (L-angle and tube are your stock: $0)

| Part | Qty | Stock | Length | Holes (measured from the outer end face; "along" = from the front end) |
|---|---|---|---|---|
| Bottom L | 2 | 1 × 1 × 1/8 L-angle | 6.0 in | Flange: 4 × #6 countersunk (5/32 in) at 0.25, 2.0, 4.0, 5.75 in along, 0.375 in from the leg face. Leg: 2 × #6 countersunk at 1.0 and 5.0 in along, 0.55 in up |
| Top L | 2 | 1 × 1 × 1/8 L-angle | 5.25 in | Flange: 2 × #10 (3/16 in) on the center line at 0.375 and 0.875 in from the leg face (tube screws); 2 × #6 countersunk at 0.625 and 4.625 in along, 0.6 in from the leg face. Leg: 2 × #6 countersunk at 0.625 and 4.625 in along, 0.3 in above its lower edge |
| Tube | 1 (or 2 joined) | 1/2 in square, 1/16 wall | 18 / 24 / 48 in | Each end: 0.375 and 0.875 in from the end, 3/8 in access hole in the top wall + 3/16 in in the bottom wall. Eye bolts: 17/64 in through both walls at 2.5 in from each end (+ center on 48 in) |
| Right face bar | 1 | 1/8 × 1/2 flat bar | 6.0 in | On the center line, from the front end: buttons 1/4 in at 2.469, 2.823, 3.177, 3.531 in; LED slots 0.24 × 0.12 in (6 × 3 mm) at 1.307, 4.693 in; M3 3.4 mm (button heads) at 1.031, 4.969 in |
| Left face bar | 1 | same | 6.0 in | Blank |

**Tube in two pieces** (short stock): join over the 48 in center brace with a 3 in long
3/8 in square aluminum or hardwood plug inside, epoxied, plus one screw through each side.

---

## 4. Parts and cost (USD, 2026 typical big-box / Amazon)

### 4.1 Size-specific materials

| Item | 18 in | 24 in | 48 in |
|---|---|---|---|
| 1/2 in Baltic birch (18: 2 × 2 ft; 24 and 48: 2 × 4 ft, the 24 in sheet makes two hoods) | $16 | $32 | $32 |
| 0.093 in clear acrylic (18 × 24 in; 48: 24 × 48 in, makes 4 windows) | $15 | $15 | $45 |
| 0.063 in 5052 aluminum sheet (12 × 12 in / 12 × 24 in) | $14 | $25 | $25 |
| 1/8 × 1/2 × 36 in aluminum flat bar | $8 | $8 | $8 |
| 1 × 1 in L-angle, 22.5 in (you have it) | $0 | $0 | $0 |
| 1/2 in square tube, L (you have it) | $0 | $0 | $0 |
| **Subtotal** | **$53** | **$80** | **$110** |

### 4.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| GX16-2 panel socket + plug, rated ≥ 7 A (if the listing says 5 A: GX16-4, pins paired) | 1 set | $7 |
| Round sealed rocker switch, 20 mm hole, 20 A 12 V DC, IP65 | 1 | $7 |
| ATM fuse (3 / 5 / 10 A) + spare | 2 | $2 |
| 1/4-20 stainless eye bolt, 1 in shank, nut + washer (18/24: 2, 48: 3), optional | 2–3 | $6–9 |
| M3 brass inserts for wood + M3 × 6 nylon standoffs + 2 × M3 × 12 round 5 mm OD nylon standoffs (panel) + M3 screws (kit) | 1 | $10 |
| Stainless screws: #6 × 5/8 pan, #6 × 3/4 flat, #6 × 1-1/4 flat, #10 × 1-1/2 pan; nylon washers | 1 assortment | $12 |
| Closed-cell foam tape 1/16 × 3/8 in (EPDM or neoprene) | 1 roll | $7 |
| Felt pads 1/16 in (under the bottom L's) | 1 pack | $4 |
| Clear silicone sheet 0.5 mm (membrane) | 1 | $9 |
| Fiberglass window screen (vents), scrap | – | $5 |
| 22 AWG 5-core RGBW cable, 10 ft | 1 | $10 |
| JST-SM 5-pin pigtail pairs (one per strip) | 4 | $9 |
| 16 AWG 2-conductor cable, 10 ft (supply → hood) | 1 | $9 |
| Black vinyl lettering / cut decal (POWER, MODE, +, −, STATUS, NET) | 1 | $6 |
| **Subtotal** | | **$103 (48 in: $106)** |
| Optional: 40 mm 12 V quiet fan (e.g., Noctua NF-A4x10 FLX), §10 | 1 | $15 |
| Optional: adjustable steel-cable hanging kit | 1 | $12 |

### 4.3 Shared consumables (first hood only)

| Item | Cost |
|---|---|
| Oil-based stain, 1/2 pt (Minwax Wood Finish **Dark Walnut 2716** or **Ebony 2718**) | $9 |
| Spar urethane, satin, 1 qt (Minwax **Helmsman Spar Urethane**) | $20 |
| Titebond III wood glue | $9 |
| Neutral-cure silicone (**GE Silicone 2** or **Permatex 81730** sensor-safe) | $9 |
| High-heat spray paint: flat black + white (Rust-Oleum High Heat) | $16 |
| Sandpaper 120 / 220, maroon Scotch-Brite pad | $8 |
| Thin CA glue (hardens screw holes in ply edges) | $5 |
| Kapton tape (strip hold-downs) + heat-shrink assortment | $12 |
| **Subtotal** | **$88** |

### 4.4 Totals (excludes LED strips, PCBs, tools)

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Size-specific | $53 | $80 | $110 |
| Hardware | $103 | $103 | $106 |
| Supply + cord | $15 | $15 | $31 |
| **Each additional hood** | **$171** | **$198** | **$247** |
| + shared consumables (first hood) | $88 | $88 | $88 |
| **First hood** | **$259** | **$286** | **$335** |

---

## 5. Tools

| Required | Nice to have |
|---|---|
| Table saw **or** circular saw + straightedge (rips, 45° chamfer) | Router with a 45° chamfer bit |
| Drill/driver; bits 1/8, 9/64, 5/32, 3/16, 7/32, 17/64, 3/8 in; 3/4 in Forstner; step bit to 13/16 in | Drill press |
| Jigsaw (slots, bay opening) | Oscillating tool |
| Hacksaw or miter saw with a non-ferrous blade; file; countersink | Belt sander for the aluminum ends |
| Acrylic scoring knife, metal straightedge | |
| Clamps, square, tape, 1/2 in brad nailer or hammer + 1 in brads | |
| Soldering iron, stripper, multimeter, heat gun | |
| Brushes / rags for stain and urethane | |

---

## 6. Control panel: right end

**Why the end:** the back faces the wall, so a panel there is hard to reach and invisible.
The end is reachable from the side of the tank. The L-angles cover the bottom 1 in and the
top 1 in of each end, and leave exactly a **1/2 in band** (1.0–1.5 in above the bottom). The
band holds one row of buttons and LEDs. A **1/8 × 1/2 in aluminum face bar** fills it flush
with the L legs, so the whole end looks like one machined metal cap, and the L's need no
cuts. The panel PCB (rev D, 106 × 14 mm, git `29228b5`; the current rev E is for the rib hood) sits behind the wood and the L legs. The brain is next to
it, so the 8-pin cable is short.

![panel](images/hood_panel.png)

| Layer (outside → in) | Detail |
|---|---|
| Face bar | Buttons: 1/4 in holes (9 mm pitch). LEDs: 6 × 3 mm slots. M3 button-head screws at both ends (3.4 mm holes; a countersink would leave 0.7 mm to the LED slot) |
| Caps | 6 mm round, 4 mm long (`cad/out/button_cap.stl`, PETG, or 6 mm acrylic rod), 0.8 mm proud |
| Membrane | 0.5 mm clear silicone strip, 6 × 1/2 in, bonded to the back of the bar with neutral-cure silicone around (not over) the holes. Seals all 8 holes; the caps are glued to it with a dot of silicone |
| Right end panel | On a line 1.125 in above its bottom edge: **one 3/8 × 1-7/16 in slot** for the 4 switch bodies (drill 4 overlapping 3/8 in holes at the button centers, file straight: separate holes at 9 mm pitch would overlap), 2 × 1/4 in (LEDs), 2 × 7/32 in (standoffs; only ~1 mm of wood stays between a standoff hole and the LED hole, so drill the LED holes last and slowly) |
| Standoffs | M3 × 12 mm F-F nylon, **round, 5 mm OD** (a 5.5 mm hex needs a bigger hole) + ~1 mm washer: membrane to PCB face = 13.0 mm (plunger height) |
| PCB | Component side out. JST XH 8 (vertical) on the back at x = 70.6–93 mm; plug + bend ≈ 15 mm, clear of the brain (11 mm) and the cleat (below); cable to brain J5 |

Hole centers (from the hood front face, 6 in hood, panel rev D): buttons 2.469, 2.823, 3.177, 3.531 in;
LEDs 1.307, 4.693 in; M3 1.031, 4.969 in. Legend: black vinyl letters on the top L-angle leg, just above
each hole (POWER, MODE, +, −, STATUS, NET). For an engraved look, have the face bar laser-
marked instead and put the letters between the holes in 2 mm type.

The membrane makes the bar stand 0.5 mm proud of the L legs. This is not visible.

---

## 7. Build steps

### 7.1 Wood
1. Cut A, B, C, D, E, G (§3). Rip the ledgers 1/2 × 1/2 in from the same sheet.
2. Chamfer both long top edges of the top **3/8 in × 45°**.
3. Tape the 1:1 cut-sheet print to each part and center-punch the holes.
4. Back: drill the ends of each vent slot 3/8 in and jigsaw between them. Cut the power bay
   opening (drill the corners, jigsaw).
5. Right end: drill the panel holes and the switch slot on one line (§6).
6. Top: drill the ends of the exhaust slot(s), jigsaw between. Drill the 3/4 in × 3/8 in deep
   eye-nut counterbores and the 4 mm pilots for the M3 inserts (8 board holes). Drill 2.4 mm
   pilots for the top L screws and 2.8 mm pilots for the tube screws.
7. Install the M3 inserts flush. Do it now; it is hard later.

### 7.2 Box
1. Glue (Titebond III) and brad the **ends between the front and back**, bottom edges flush.
   Check square (equal diagonals). The L-angles are the real corner lock later.
2. Glue the **end cleats** inside each end, on the bottom, flush with the bottom edges.
3. Glue the **ledgers** to the inside of the front and back with their **bottom 23/64 in
   (0.36 in) above the panel bottom edge**. Use a spacer block. Keep the back ledger 0.15 in
   clear of the power bay plate. Ledgers start and end at the cleats.
4. 48 in: glue the **center brace** at the middle, bottom flush with the ledger bottoms.
5. Glue the **top** on, flush at the ends, chamfers up.
6. Glue fiberglass screen behind each vent slot and over the top slot from inside (neutral-cure
   silicone). Do not use metal mesh: the brain antenna is near the back.

### 7.3 Finish
1. Sand to 220, ease the long edges, remove dust.
2. Stain (oil-based, 1 coat, wipe off after 5–10 min). Dark walnut reads dark brown; ebony is
   near black.
3. **Helmsman spar urethane, satin: 3 coats on every surface**, inside, end grain, slots, holes
   and the window edges of the ply. Sand lightly (320) between coats; 24 h cure each.

### 7.4 Aluminum
1. Cut the L's, the tube, both face bars, the plate(s) and the bay plate. File the ends square,
   break every edge.
2. Drill per §3. Countersink the #6 holes on the outside faces.
3. Brushed look: sand lengthwise with 220, then maroon Scotch-Brite, all strokes in one
   direction. Wipe with alcohol. Reef tanks: 1–2 coats of clear enamel against salt creep.
4. LED plate: mask 4 lanes 1/2 in wide on the underside at the strip positions (centers 0.47,
   1.80, 3.14, 4.47 in from the plate's front edge). Underside: high-heat **white** (reflects
   light, radiates heat). Top: high-heat **flat black** (radiates heat). Remove the tape;
   the strips go on bare metal.

### 7.5 Power bay
1. Bay plate: 5/8 in (16 mm) hole for the GX16, 25/32 in (20 mm) for the rocker, 4 corner
   holes. Mount both parts.
2. Bed the plate in neutral-cure silicone and screw it to the inside of the back (#4 × 1/2 in)
   over the opening. Nothing sticks out of the back face.

### 7.6 Boards (above the plate)
1. Screw M3 × 6 mm standoffs into the inserts under the top.
2. Driver (rev B, 108 × 46 mm): J1/J2 end to the left (power bay), strip holes J4–J7 on the front edge. Brain: its **antenna edge toward the
   wooden back**.
3. Wire (see `images/wiring.png`): GX16 pin 1 → rocker → inline ATM fuse (§2) → driver J1 +12V;
   GX16 pin 2 → J1 GND, 16–18 AWG twisted, soldered into the J1 holes. Bus cable driver J2 ↔ brain J3 (6-pin, 1:1).
4. Optional (reef): silicone conformal coat, masking terminals, connectors and USB-C.

### 7.7 Panel
Follow §6: membrane on the bar, caps glued to the membrane, bar bedded in silicone in the
band, M3 screws through bar + membrane into the standoffs, PCB on the standoffs. Shim with
washers until every cap clicks with a light press. Cable to brain J5.

### 7.8 Strips and plate
1. Clean the masked lanes with alcohol. Stick the strips (front → back: WHITE, RGB, RGBW
   front, RGBW back). Runs from the left outer end: 18 in 1.5–16.5; 24 in 1.5–22.5;
   48 in 1.75–22.75 and 25.25–46.25.
2. Add a Kapton strap or a dab of neutral-cure silicone every 4–6 in. The tape alone lets go
   when warm.
3. 48 in **gap jumpers** (bridge the gap; no wires run from the driver to the center): the
   driver lead feeds the start of one half only. One 20–22 AWG silicone wire per line, ≤ 4 in,
   from the end pads of that half to the start pads of the other half, line to line:
   +12V→+12V, R→R, G→G, B→B, W→W (5 wires RGBW, 4 RGB, 2 white). This is the normal way to
   extend a strip: both halves share the same bus lines. Never connect + to a color line (true
   series needs 24 V). Heat-shrink every joint. In the app, enter the lit LED count of both
   halves (e.g. 2 × 21 in at 1/in = 42).
4. Solder a JST-SM 5-pin pigtail to the right end of each strip. The lead passes up through
   the 3/16 in slot between the plate end and the right cleat.
5. Solder the 5-core leads into the driver's 20 AWG strip holes J4–J7 (rev B has a second set,
   J8–J11, on the other long edge; CH1 white: +12 V and W only; insulate R, G, B).
6. Lift the plate under the ledgers and fix it with #6 × 5/8 in pan heads (white plate face
   down).

### 7.9 Aluminum outside
1. Bottom L's: bed the inner faces in a thin bead of neutral-cure silicone, screw the flanges
   up into the end/front/back bottom edges and the legs into the ends.
2. Face bars into the 1/2 in bands (right bar = panel, left bar = blank), bedded in silicone.
3. Top L's: legs into the ends, flanges into the top.
4. Tube: lay it on the top L flanges (1/8 in above the top = exhaust gap). #10 × 1-1/2 in pan
   heads through the access holes, the tube, the L flange, into the top/end. Eye bolts:
   through the tube, nut + washer in the counterbore below the tube.
5. Felt pads under both bottom L flanges.

### 7.10 Window (attach / remove)
1. Foam tape on the window top face: both long edges and both ends (the ends press on the
   cleats).
2. Peel the film, hold the window up between the bottom L flanges, and fasten it with #6 ×
   5/8 in stainless pan heads + nylon washers into the front/back bottom edges (pre-drill
   3/32 in, put one drop of thin CA in each hole, let it cure, re-drill).
3. Snug only. Over-tight screws crack acrylic.
4. To clean: remove the screws, drop the window, wash, refit. No sealant on the window:
   the gasket is the seal, so it stays removable.

---

## 8. Ventilation and water

| Opening | Where | Protection |
|---|---|---|
| Inlet vents | Back, 3/8 × 3 in slots, ~1.0 in above the bottom, above the ledger | Fiberglass mesh, faces the wall |
| Exhaust | 3/8 in slot on the top center line, LED zones only (not over the boards) | The tube is a cap 1/8 in above it; mesh |
| Bottom | None | Full window + foam gasket; L flanges flush |
| Front, ends | None | Ends are aluminum (L's + face bar) bedded in silicone |
| Power bay | Recessed in the back | Sealed bay plate, GX16 cap when unplugged |
| Buttons, LEDs | Face bar | Silicone membrane |

Splash-proof from below and the sides, not waterproof. Do not hose or submerge it.

---

## 9. Hanging or rim mount

| Method | How |
|---|---|
| **Rim** (default) | The bottom L flanges sit on the tank's left and right rim lips on felt pads. The hood length equals the tank length (48 in on a 48 in tank). The pads keep the window 1/16 in above the center brace; on 48 in the strip gap sits over the brace |
| **Hanging** | 2 eye bolts (18/24 in) or 3 (48 in) in the tube; adjustable cable kit to a ceiling or wall bracket. Hang 4–8 in above the water |

Control end (right) toward the side you can reach. Power bay (back) toward the wall. Keep 4 in
of free air above the top.

---

## 10. Thermal estimate (48 in, 25 °C room)

Model: ~78 % of the electrical power becomes heat in the strips. The heat goes into the plate
(4.85 in × 42.5 in = 0.133 m² per face). It leaves the plate (1) downward through the 1/4 in air
gap and the window (~0.56 W/K), and (2) upward into the chamber (black top: 11 W/m²K, ~1.5 W/K).
The chamber loses heat through the wood (~0.6 W/K) and by chimney flow from the back vents
(8.7 in²) to the exhaust gap (8.3 in², 1.2 in stack, ~0.7 W/K).

| Load (48 in) | Plate rise | Plate / strip temperature | Chamber (boards) | Window |
|---|---|---|---|---|
| 77 W (old 2 / in RGBW strips, 4 × 48 in) | **+49 °C** | 74 / ~78 °C: **too hot for continuous use** | +27 °C | +20 °C (45 °C) |
| 67 W (old 2 / in RGBW strips, 2 × 21 in) | +43 °C | 68 / ~72 °C: too hot | +24 °C | +18 °C |
| **55 W** (recommended `powerBudgetW`) | **+36 °C** | 61 / ~64 °C | +20 °C | +15 °C |
| **40 W** (all channels 100 %, 1 / in strips, 2 × 21 in) | +27 °C | 52 / ~55 °C | +15 °C | +11 °C |
| 30 W | +20 °C | 45 / ~48 °C | +12 °C | +9 °C |
| 77 W with the optional 40 mm fan | ~+31 °C | ~56 / ~60 °C | ~+8 °C | ~+15 °C |

The rise per watt per inch is the same for every length: use `powerBudgetW` = 20 W (18 in),
28 W (24 in), 55 W (48 in) for a passive hood in a 25 °C room. Subtract ~1.5 W (48 in) for
every °C above 25 °C. The firmware limits the total to this budget.

The limit is the plate area that touches air, not the vents: even with unlimited vents the
plate would still rise ~30 °C at 77 W. With the 1 / in strips the full load (40 W) is below the passive
budget, so no fan is needed. Only for denser strips (2 / in RGBW, 67–77 W) add the fan: mount
a 40 mm 12 V fan on the inside of the back at the left end over a 1-1/2 in hole (mesh guard),
blowing out, wired to +12 V after the switch. It pulls room air in through the vents and
across the plate.

The window stays below ~50 °C in every case (extruded acrylic is fine to ~80 °C). The boards
see the chamber temperature; the driver derates only above 70 °C.

---

## 11. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line. LRS supplies
  are open-frame: use a vented enclosure or a closed brick.
* **GFCI** outlet or plug-in GFCI adapter.
* **Drip loops** on the AC cord and the 12 V cable: lowest point below the outlet, supply and
  hood.
* **Inline ATM fuse** per §2. Never bypass or upsize it. The driver's 15 A SMD fuse is only a backup.
* Polarity check with a meter before the first power-on.
* Unplug before you remove the window or open anything. Let it cool before cleaning.
* Do not cover the top or the vents.

---

## 12. Maintenance

| Interval | Task |
|---|---|
| Weekly | Wipe the window underside with a damp microfiber (fresh water, drop of dish soap). No alcohol, ammonia or glass cleaner: they craze acrylic |
| Monthly (reef) | Wipe salt creep from the aluminum and wood with a damp cloth, then dry. Check the GX16 cap and the vent mesh |
| 3–6 months | Remove the window, clean both faces. Check strip adhesion, jumpers, terminals for corrosion |
| Yearly | Recoat worn urethane. Re-tighten the L-angle, tube and eye bolt screws. Replace the foam gasket if it is flat |

---

## 13. Checklist

- [ ] Wood cut, chamfered, drilled; inserts in; screen behind every vent
- [ ] Box square; cleats, ledgers (0.36 in up), brace (48 in), top glued
- [ ] Stain + 3 coats spar urethane on every surface
- [ ] Aluminum cut, drilled, deburred, brushed; plate painted (white down, black up, lanes bare)
- [ ] Bay plate sealed; GX16 → rocker → J1; correct fuse
- [ ] Driver and brain on standoffs; antenna edge at the wood back; bus cable on
- [ ] Panel: membrane, caps, bar bedded, all 4 buttons click, both LEDs visible; cable to J5
- [ ] Strips in order, held every 4–6 in; gap jumpers on every pad (48 in); white uses +12 V and W only
- [ ] Plate screwed up; leads through the end slots; no strain on the pigtails
- [ ] L-angles, face bars, tube, eye bolts installed; felt pads on
- [ ] Window with gasket, screws snug
- [ ] App: strip types, order, total LED counts; `powerBudgetW` per §10
- [ ] GFCI, drip loops, supply outside and dry
- [ ] 30 min at the budget: plate area of the top < 50 °C to the hand, no hot smell

---

## 14. CAD files

| File | Content |
|---|---|
| `cad/hood.scad` | Parametric model: `L_in` (18/24/48), `gap_in`, `split_over_in`, `W_in` (≤ 6), `top_u_in` (height), `show_hooks`, `show_elec`, `view` |
| `cad/render.py` | Regenerates every PNG, the SVG/DXF cut sheets, the cap STL and the wiring PNG: `python3 cad/render.py [views...]`; also renders the rib-frame hood and control module (`rib`, `rib-*` views, see `rib/README.md`) |
| `cad/wiring.svg` | Wiring diagram source |
| `cad/out/cutsheet_{48,24}.svg` | 1:1 cut sheet with dimensions (mm units) |
| `cad/out/cutsheet_{48,24}.dxf` | Outlines only (mm) for CNC or laser |
| `cad/out/button_cap.stl` | 6 mm panel button cap |

Views: `assembled`, `exploded`, `section`, `end`, `panel`, `top`, `rear`, `bottom`, `elec`,
`cap`, `cutsheet`, `cutparts`, `cuttext`, `cutdxf`. The model prints its key numbers on every
run (`ECHO: "DIMS ..."`). Example for an 18 in cut sheet:

```sh
cd enclosure/cad
openscad -o out/cutsheet_18.svg -D 'L_in=18' -D 'view="cutsheet"' hood.scad
openscad -o out/cutsheet_18.dxf -D 'L_in=18' -D 'view="cutdxf"' hood.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`. Board outlines (this legacy hood): driver
rev B/C 108 × 46 mm (M3 at 6.7 / 3 mm in at the front end, 3.5 / 3 mm at the J1/J2 end; along the hood, J1/J2 end toward the power bay, J2's plug 13 mm past it; the flat and rib hoods use driver rev E),
brain 64 × 58 mm (M3 3.6 mm in, antenna on a 64 mm edge), panel 106 × 14 mm, rev D
(`hardware/panel/README.md`).
