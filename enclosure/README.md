# AquaLight hood — enclosure and build guide

A DIY LED hood ("light bar") for the AquaLight controller. It has a poplar frame, a
painted aluminum top that also cools the LEDs, a 1/4 in plywood control plate, and an
acrylic lens that slides out for cleaning. Only 12 V DC goes inside the hood. Three
lengths are supported: **18 in, 24 in and 48 in**. The 48 in version has an optional
center gap over the tank's cross brace.

![assembled 48 in](images/hood48_assembled.png)

| View | Image |
|---|---|
| Assembled 24 in | [images/hood24_assembled.png](images/hood24_assembled.png) |
| Exploded 48 in / 24 in | [images/hood48_exploded.png](images/hood48_exploded.png) · [images/hood24_exploded.png](images/hood24_exploded.png) |
| Cross-section | [images/hood_section.png](images/hood_section.png) |
| Top (buttons) | [images/hood_top.png](images/hood_top.png) |
| Rear (power in, switch, vents) | [images/hood_rear.png](images/hood_rear.png) |
| Bottom, center gap (48 in) | [images/hood48_bottom.png](images/hood48_bottom.png) |
| Electronics chamber (lens removed) | [images/hood_electronics_bay.png](images/hood_electronics_bay.png) |
| Wiring | [images/wiring.png](images/wiring.png) |
| Cut sheets | [images/cutsheet_48.png](images/cutsheet_48.png) · [images/cutsheet_24.png](images/cutsheet_24.png) |
| Cut files (SVG 1:1 with dimensions, DXF outlines in mm) | `cad/out/cutsheet_48.svg/.dxf`, `cad/out/cutsheet_24.svg/.dxf` |

![cross-section](images/hood_section.png)

---

## 1. Layout in one paragraph

The hood is an open-bottom box, 8 in (203 mm) wide and 2.75 in (70 mm) tall. A
lengthwise **divider** splits it into two chambers:

* **LED chamber** (front, 3.75 in / 95 mm deep). The four strips are stuck to the
  underside of a **0.063 in aluminum top**. The top is painted satin black and is the heat
  sink. The lens is about 2 in (50 mm) below the LEDs.
* **Electronics chamber** (rear, 2.75 in / 70 mm deep). The driver (100 × 50 mm) and brain
  (64 × 58 mm) boards hang on M3 standoffs from a plywood **carrier**. The carrier hangs on
  1/2 in spacers under the **control plate**. The panel board sits directly under the plate, and its buttons come up through
  four holes. The GX16 power input and the toggle switch are in the **rear rail**.

One **1/8 in acrylic lens** covers the full bottom. It slides in a saw-kerf groove in the
front and rear rails. To remove it, take out the left end cap (4 screws) and slide the lens
out. This also opens the electronics chamber for service from below. The lens is masked
black under the electronics chamber.

---

## 2. Design choices

### 2.1 Construction

| Option | Cost (48 in) | Thermal | Water / salt | Work | Verdict |
|---|---|---|---|---|---|
| All-plywood box (1/4 + 1/2 in) | ~$30 | Poor. Wood insulates, so the LEDs run 80 °C+ at full power | Ply edges absorb water and delaminate | Easy | No |
| **Poplar frame + aluminum top over the LEDs + plywood control plate** | **~$60** | **Good. The whole top is the heat sink** | Sealed hardwood plus painted 5052 aluminum | Easy (saw, drill) | **Chosen** |
| Aluminum U-channel / extrusion + plywood ends | $80–150 | Best | Good if anodized | Metal cutting, many holes. Wi-Fi antenna is boxed in metal | Only if you have stock |

Why: poplar is cheap, straight, stable and sold as 1/2 × 3 in hobby boards at every big-box
store. The aluminum top costs about $25. It gives a passive heat sink as large as the hood,
and the plywood plate keeps the ESP32-C3 antenna out from under metal.

### 2.2 Wood finish

| Finish | Cost | Moisture / salt | Notes | Verdict |
|---|---|---|---|---|
| **Oil-based spar / marine urethane, 3–4 coats on all faces and edges** | $18/qt | Very good. Flexible, UV-stable | Brush or spray. 24 h between coats | **Chosen** |
| Epoxy (e.g., TotalBoat / West System) + varnish | $45+ | Best | Messy. Needs a UV topcoat | Overkill |
| Water-based poly | $15 | Fair | Softer. Fails sooner in humidity | No |
| Vinyl / laminate wrap | $15–25 | Good face, weak edges | Edges lift in humid, warm air | No |
| Exterior paint over primer | $20 | Good | Fine if you want a color. Seal the end grain first | Alternative |

**Aluminum top**: scuff, then self-etching primer + satin black enamel (any color is OK. A
painted surface radiates heat about 10× better than bare aluminum).

### 2.3 Lens

| Material | Cost (24 × 48 in, 1/8 in) | Light transmission | Heat / yellowing | Cleaning | Verdict |
|---|---|---|---|---|---|
| **Extruded acrylic (PMMA)** | **$45–55** | **92 %** | Softens ~90 °C. Does not yellow | Wipe with microfiber. Scratches with grit | **Chosen** |
| Cast acrylic | $70–90 | 92 % | Same, more craze-resistant | Same | Upgrade |
| Polycarbonate | $70–100 | 88 % | Yellows under blue/UV LEDs over time. Scratches easily | Softer | No |
| PETG | $50–70 | 89 % | Softens ~70 °C | Scratches easily | No |
| Glass (1/8 in) | $30–60 cut | 90 % | No issue | Best | Heavy, breaks, sharp edges. Hard to slide in a wood groove |

1/8 in (0.118 in / 3 mm) extruded acrylic. The lens is about 2 in below the strips (the
minimum is 1/2 in), so its temperature stays within a few degrees of room air. 0.093 in
sheet also works (it fits loosely in the 1/8 in groove). Do **not** clean acrylic with
alcohol, ammonia or glass cleaner because they craze it.

### 2.4 Power input and switch

| Hood | Worst-case current | Input connector | Why |
|---|---|---|---|
| 18 in | 2.0 A | GX16-2 (5.5 × 2.1 mm 5 A jack is acceptable) | Any 5 A jack is fine |
| 24 in | 2.8 A | GX16-2 (5.5 × 2.1 mm 5 A jack is acceptable) | Same |
| 48 in | 6.0 A | **GX16-2 aviation, 2-pin, rated 7–10 A** | Barrel jacks are 5 A at most. GX16 locks with a screw collar, resists splash, and cannot be pulled out |

Use one connector type on all hoods so that every supply fits every hood. **Switch**: SPST
ON-OFF toggle, **20 A at 12 V DC**, 1/2 in (12 mm) bushing, **with a rubber splash boot**.
Snap-in rockers need a 2 mm panel and do not fit 1/2 in wood.

### 2.5 Sealants and glands

| Where | Product type | Examples / notes |
|---|---|---|
| Aluminum top and control plate to frame (bedding), outside seams | Marine polyether or polyurethane sealant, non-corrosive | 3M Marine 4000 UV, or 3M 5200 if you never remove it |
| Near electronics, wire holes, GX16 / toggle nuts | **Neutral-cure** 100 % silicone (label says "neutral cure", "sensor-safe" or "non-corrosive") | Acetoxy (vinegar-smell) silicone, including most aquarium silicone, corrodes copper. Do not use it inside the electronics chamber |
| Lens groove | Silicone dielectric grease | Seals the capillary path and lets the lens slide |
| Removable end cap | 1/8 × 3/8 in EPDM closed-cell foam tape | Compresses against rails, top and lens |
| Strip leads | JST-SM 5-pin pigtails + 22 AWG 5-core RGBW cable | Strips unplug for service or swapping. Heat-shrink the pigtail joints |
| Optional hard-wired cable instead of GX16 | Nylon cable gland IP68, **PG7** (3–6.5 mm cable) or **PG9** (4–8 mm) | Drill 1/2 in (PG7) or 5/8 in (PG9), counterbore inside like the GX16 |
| Boards (reef tanks) | Silicone conformal coating, e.g., MG Chemicals 422C | Mask the screw terminals, connectors and USB-C |

---

## 3. Dimensions

All parts: `cad/hood.scad` (parameter `L_in`). Overall width 8 in (203 mm). Height 2.5 in
frame + top = 2.56 in at the aluminum, 2.75 in (70 mm) at the control plate.

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W × H | 18 × 8 × 2.75 in (457 × 203 × 70 mm) | 24 × 8 × 2.75 in (610 × 203 × 70 mm) | 48 × 8 × 2.75 in (1219 × 203 × 70 mm) |
| LED run per strip | 15 in (381 mm) | 21 in (533 mm) | 2 × 21 in with 2.5 in gap, or 45 in with no gap |
| LEDs: white / RGB / each RGBW | 15 / 15 / 30 | 21 / 21 / 42 | 42 / 42 / 84 (no gap: 45 / 45 / 90) |
| Worst-case load (all channels 100 %) | 24 W, 2.0 A | 34 W, 2.8 A | 67 W, 5.6 A (no gap: 72 W, 6.0 A) |
| Driver fuse (mini blade) | 3 A | 5 A | 10 A |
| Supply | 12 V 5 A brick or LRS-50-12 | 12 V 5 A brick or LRS-50-12 | Mean Well LRS-100-12 (8.5 A) or LRS-150-12 |
| Weight (approx.) | 3 lb (1.4 kg) | 4 lb (1.8 kg) | 8 lb (3.6 kg) |

Strip lengths are rounded down to 3 in multiples. A 3 in cut is a valid cut for all strips
(3 LEDs at 1/in, 6 LEDs at 2/in). Load = 77 W × (strip inches / 192), so it scales with LED
count.

**Center gap (48 in)**: each strip is in two halves. The jumpers wire the halves **in
parallel** on the same channel. **In the app/controller config, enter the full LED count
(both halves together, e.g., RGBW = 84)**. The power and current estimate uses this count.
The gap has no effect on the electrical load.

---

## 4. Cut list

Thickness: poplar 1/2 in (12.7 mm). Plywood 1/4 in (6 mm) Baltic birch. Aluminum 0.063 in
(1.6 mm) 5052. Lens 1/8 in (3 mm) acrylic. Legs 1/8 × 3/4 in aluminum flat bar. L = hood
length.

| Part | Qty | Material | Size (L = 18 / 24 / 48 in) | Notes |
|---|---|---|---|---|
| A Front rail | 1 | poplar 1/2 × 2-1/2 | L × 2.5 in | 1/8 × 1/4 in deep groove, 1/4 in above the bottom edge |
| B Rear rail | 1 | poplar | L × 2.5 in | Same groove. GX16 hole 5/8 in (16 mm) + 1 in counterbore. Toggle hole 1/2 in + 3/4 in counterbore (inside, leave a 1/4 in wall). 10 vent slots 1/4 × 13/16 in |
| C Divider | 1 | poplar, ripped | (L − 1) × 2.0 in | 3 × 3/8 in wire holes near the driver |
| D Ledger | 1 | divider rip offcut | (L − 1) × ~3/8 × 1/2 in | Glue to the back of the divider, flush with the top |
| H End caps | 2 | poplar | 7.0 × 2.5 in | 2 vent slots 1/4 × 1-3/4 in each. The left cap is removable |
| K Center rib | 1 (48 in only) | poplar | 1 × 3.75 in | Flat under the aluminum seam |
| F Aluminum top | 1 (48 in: 2 halves) | 0.063 in 5052 | L × 4.75 in (48 in: 2 × 24 × 4.75 in) | 5/32 in (3.8 mm) screw holes. Paint the outside |
| E Control plate | 1 | 1/4 in Baltic birch | L × 3.25 in | 4 × 1/4 in button holes, 2 × 1/8 in LED holes. Drill from the real panel board |
| J Carrier | 1 | 1/4 in Baltic birch | 7.16 × 2.65 in | M3 slots (±5 mm along X) for driver and brain, 6 mounting holes |
| G Lens | 1 | 1/8 in extruded acrylic | (L − 1-1/16) × 7-7/16 in: 16-15/16 / 22-15/16 / 46-15/16 in | Score and snap. Mask the rear 2-3/4 in black |
| L Rim legs | 2 (optional) | 1/8 × 3/4 in Al flat bar | tank depth + 1 in (13 in tank → 14 in) | 2 slots each (screws into rail bottoms) |

Exact hole positions are on the cut sheets: `images/cutsheet_48.png`, `images/cutsheet_24.png`.
The 1:1 SVG has the dimensions. The DXF has outlines only (mm) for a CNC or laser cutter.

**Stock to buy**

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Poplar 1/2 × 3 in | 1 × 72 in | 2 × 48 in | 3 × 48 in + 1 × 24 in |
| Baltic birch 1/4 in | 1 × 2 × 2 ft | 1 × 2 × 2 ft | 1 × 2 × 4 ft |
| Aluminum sheet 0.063 in | 1 × 12 × 24 in | 1 × 12 × 24 in | 1 × 12 × 24 in (gives the 2 halves) |
| Acrylic 1/8 in | 1 × 12 × 24 in | 1 × 12 × 24 in | 1 × 24 × 48 in (gives 3 lenses) |
| Al flat bar 1/8 × 3/4 in | 1 × 36 in | 1 × 36 in | 1 × 36 in |

---

## 5. Materials and parts, with cost

Prices are typical US big-box / Amazon prices (2026), USD. Sources: **HD** = Home Depot /
Lowe's, **AMZ** = Amazon / AliExpress, **MW** = Mean Well distributors (Digi-Key, Mouser,
Amazon).

### 5.1 Size-specific materials

| Item | Source | 18 in | 24 in | 48 in |
|---|---|---|---|---|
| Poplar 1/2 × 3 in hobby boards | HD | $14 | $18 | $33 |
| Baltic birch 1/4 in project panel | HD | $10 | $10 | $18 |
| 5052 aluminum sheet 0.063 × 12 × 24 in | HD / AMZ | $25 | $25 | $25 |
| Extruded acrylic 1/8 in (Optix or similar) | HD | $15 | $15 | $50 |
| Aluminum flat bar 1/8 × 3/4 × 36 in (legs) | HD | $10 | $10 | $10 |
| **Subtotal** | | **$74** | **$78** | **$136** |

### 5.2 Per-hood hardware (all sizes)

| Item | Qty | Source | Cost |
|---|---|---|---|
| GX16-2 panel socket + plug (7–10 A) | 1 set | AMZ | $7 |
| Toggle switch SPST 20 A 12 V DC + splash boot | 1 | AMZ / auto parts | $8 |
| Mini blade fuse (3 / 5 / 10 A) | 2 | auto parts | $1 |
| Stainless screw eyes #8 × 1 in (316 if available) | 4 | HD | $6 |
| Adhesive rubber bumpers 1/2 in | 4 | HD | $4 |
| M3 nylon standoffs 12 mm + screws + nuts (from a kit) | 8 | AMZ | $3 |
| 16 AWG 2-conductor cable, 10 ft | 1 | HD / AMZ | $9 |
| Fiberglass screen mesh scrap (no metal near the antenna) | — | HD | $2 |
| 22 AWG 5-core RGBW extension cable, ~4 ft used | 1 spool | AMZ | $10 |
| JST-SM 5-pin pigtail pairs (one per strip) | 4 | AMZ | $9 |
| **Subtotal** | | | **$59** |
| Optional: adjustable steel-cable hanging kit (2 cables) | 1 | AMZ | $12 |

### 5.3 Shared consumables (buy once, enough for several hoods)

| Item | Source | Cost |
|---|---|---|
| #6 × 5/8 in stainless pan-head screws (50) + #8 × 1-1/4 in stainless flat-head (25) | HD | $15 |
| Hookup wire kit 18 / 20 / 22 AWG silicone | AMZ | $15 |
| Heat-shrink assortment | AMZ | $6 |
| Titebond III (waterproof wood glue) | HD | $9 |
| Oil-based spar urethane, 1 qt | HD | $18 |
| Self-etching primer + satin black enamel spray | HD | $16 |
| 3M Marine 4000 UV (or neutral-cure silicone) | HD / marine | $14 |
| Silicone dielectric grease | auto parts | $6 |
| EPDM foam tape 1/8 × 3/8 in | HD | $7 |
| Waterproof printable vinyl + clear laminate (button overlay) | AMZ / office | $12 |
| Sandpaper 120/220, tack cloth | HD | $8 |
| Black vinyl or electrical tape (lens mask) | HD | $5 |
| **Subtotal** | | **$131** |

### 5.4 Totals (excludes LED strips, PCBs and tools)

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Size-specific materials | $74 | $78 | $136 |
| Per-hood hardware | $59 | $59 | $59 |
| Power supply (+ cord) | $15 | $15 | $31 (LRS-100-12 + cord) |
| **Each additional hood** | **$148** | **$152** | **$226** |
| Shared consumables (first hood only) | $131 | $131 | $131 |
| **First hood total** | **$279** | **$283** | **$357** |

---

## 6. Tools

| Required | Nice to have |
|---|---|
| Table saw with a full-kerf (1/8 in) blade **or** circular saw + straightedge (ask the store to rip the divider) | Router + 1/8 in slot cutter for the groove |
| Drill/driver, bits 1/8, 5/32, 3/16, 1/4, 3/8, 1/2 in, step bit to 5/8 in (16 mm) | Drill press |
| Forstner bits 3/4 in and 1 in (counterbores) | |
| Jigsaw with a fine metal blade, or aviation snips (aluminum) | Bench shear |
| Acrylic scoring knife, metal straightedge | |
| Hacksaw + file (flat bar legs, deburring) | Countersink bit |
| Clamps (4+), square, tape measure, pencil | Brad nailer |
| Soldering iron, wire stripper, multimeter, heat gun | JST-XH pre-crimped leads avoid the crimper |
| Brush or spray for finish, sanding block | |

---

## 7. Build steps

### 7.1 Cut the wood
1. Crosscut both rails to **L**. Cut the divider blank to **L − 1 in**, and the end caps
   to **7.0 in** (two). On the 48 in hood, also cut the center rib to **1 × 3.75 in**.
2. Rip the divider to **2.0 in**. Keep the offcut (~3/8 × 1/2 in). It is the **ledger**.
3. **Lens groove**: on the inside face of both rails, set the blade height to **1/4 in**
   and the fence so that the kerf starts **1/4 in above the bottom edge**. Run the full
   length. This is one full-kerf pass, 1/8 in wide (or use a router with a 1/8 in slot
   cutter). Test the fit with a scrap of the lens. It must slide with a little friction.
4. Lay out from the cut sheet and drill:
   * rear rail: **5/8 in (16 mm)** GX16 hole and **1/2 in** toggle hole at 1-1/4 in
     height. From the **inside**, counterbore **1 in** (GX16) and **3/4 in** (toggle)
     until the wall is **1/4 in** thick, so the nuts reach.
   * rear rail vent slots: drill two 1/4 in holes and remove the material between them
     (jigsaw or chisel). Do the same for the end cap vents.
   * divider: 3 × 3/8 in wire holes at 0.9 in above the divider bottom, below the driver.
5. Ease all outside edges (1/16 in roundover or sanding).

### 7.2 Cut the aluminum, plywood, lens and legs
1. Aluminum: mark **L × 4.75 in** (48 in: two pieces **24 × 4.75 in**) on the 12 × 24
   sheet. Cut with a jigsaw (metal blade, masking tape under the shoe) or with snips. File
   and deburr. Drill 5/32 in screw holes and 3/16 in eye holes from the cut sheet.
2. Control plate **L × 3.25 in** and carrier **6.4 × 2.05 in** from 1/4 in Baltic birch.
   **Drill the button and LED holes with the real panel board as the template**: put the
   board under the plate, find the switch centers, drill 1/4 in for buttons and 1/8 in for
   LEDs. Then mark and drill the panel board M3 holes the same way. The carrier slots
   (±5 mm) take any board outline near nominal.
3. Lens: score **7-7/16 in × (L − 1-1/16 in)** 5–6 times along a straightedge, then snap it
   over a table edge. Scrape or sand the edges smooth. Leave the protective film on.
4. Legs: cut 2 × (tank depth + 1 in) from the 1/8 × 3/4 in bar. Drill and file the 2
   slots per leg, then round the corners.

### 7.3 Assemble the frame
1. Dry-fit: front rail, rear rail, right end cap, divider, ledger (and rib on 48 in).
2. Glue (Titebond III) and screw the **right end cap** between the rails: 2 × #8 × 1-1/4 in
   stainless flat-head screws per rail, countersunk.
3. Glue the **ledger** to the back face of the divider, flush with its top edge.
4. Fit the divider between the end caps, 3.75 in behind the front rail's inside face. Its
   bottom is 1/2 in above the rail bottoms (1/8 in above the lens). Screw through the
   right end cap into its end. The top screws hold the rest.
5. 48 in: glue the **center rib** flat between the front rail and the divider, at the
   middle, with its top flush with the rail tops.
6. Fit the **left end cap** dry. Drill and countersink 2 screw holes per rail. **Do not
   glue it.** Put EPDM foam tape on its rail, top and bottom contact faces.
7. Check that the frame is square (equal diagonals). Slide the lens in from the left to
   test the fit, then remove it.

### 7.4 Finish
1. Sand to 220. Remove dust.
2. Wood: 3–4 coats of spar urethane on **every** surface, including the inside, the end
   grain, the groove, vent slots and holes. Thin the first coat 10 % so it soaks in. Sand
   lightly between coats.
3. Control plate: same finish (both faces and edges).
4. Aluminum: scuff with a red pad, wipe with alcohol. Apply self-etching primer, then 2
   coats of satin black enamel on the **outside** face. Leave the inside bare where the
   strips go (better tape adhesion and heat contact). Cure 48 h.
5. Lens: from the inside (top) face, put black vinyl or electrical tape on the rear
   2-3/4 in strip (under the electronics chamber).

### 7.5 Strips on the aluminum (before you install the top)
1. Clean the inside of the aluminum with isopropyl alcohol.
2. Mark 4 lines, spaced **0.55 in** apart and centered **2-3/8 in** from the front edge of
   the aluminum (the LED chamber centerline). Default order, front (viewer side) to back:
   **WHITE, RGB, RGBW front, RGBW back**. You can use a different order. If you do, set each
   strip's position in the app.
3. Cut each strip at a copper cut mark to the run length in §3. Peel the tape and press
   it on hard. Every 4–6 in, add a small dab of neutral-cure silicone or a Kapton tape
   strap. Adhesive alone lets go when the strips get warm.
4. **Center gap (48 in)**: put the halves so that the gap (2.5 in, over the rib) is
   centered. Solder **one jumper per pad** (V+, R, G, B, W as applicable) from the inside
   end of the right half to the inside end of the left half. Use 20–22 AWG and route the
   jumpers under the rib. Heat-shrink every joint.
5. **One universal 5-conductor lead per strip.** Solder a short JST-SM 5-pin pigtail to the
   **right-hand end** of each strip (near the driver). Run a 22 AWG 5-core RGBW extension
   cable (+12V, R, G, B, W) from the mating plug, through the divider holes, to a driver
   terminal. Make it long enough for the terminal, plus 4 in. Every strip uses the same
   lead, so you can swap strips without rewiring. On a white-only strip, connect only +12V
   and W. Leave R, G and B unconnected, and insulate them at the pigtail.

### 7.6 Electronics chamber
1. Install the **GX16** socket and **toggle** in the rear rail. Put a thin ring of
   neutral-cure silicone under each outside flange or boot, then tighten the nuts from
   inside the counterbores.
2. Mount the **driver (100 × 50 mm)** and the **brain (64 × 58 mm)** under the carrier.
   Each board has 4 × M3 holes. Use M3 × 10 mm nylon standoffs in the carrier slots. The
   slots allow ±5 mm along the length. Check the actual hole spacing before you cut the
   slots.
   * Put the driver's long screw-terminal edge to the **front** (toward the divider holes).
   * Put the brain at the **right end**, with its **64 mm antenna edge facing the wooden
     rear rail**. This keeps the antenna more than 2 in from the aluminum top. USB-C goes
     on a short edge, where you can reach it with the lens removed.
3. Mount the **panel board** under the control plate with M3 flat-head screws from above
   (the overlay covers them) and short spacers or washers. Shim until the tops of the tact
   switch plungers are **flush to 0.3 mm above** the plate top (6 mm switches, H 9.5 mm →
   about 2.5–3 mm spacer under 1/4 in plywood).
4. Hang the carrier under the control plate: 6 × #6 × 1-1/4 in screws through **1/2 in
   nylon spacers**. This puts the carrier below the ledger, so it can use the full chamber
   depth.
5. Wire as shown in `images/wiring.png`:
   * GX16 pin 1 (+12 V) → toggle → driver power terminal **+**. GX16 pin 2 → driver **−**.
     Use 18 AWG. Twist the pair and keep it short.
   * Put the correct fuse in the driver's mini-blade holder (§3).
   * Strip leads → driver CH1–CH4. **All 4 terminals are identical universal 5-pin
     terminals (+12V, R, G, B, W)**, so any strip can go on any terminal. Suggested:
     CH1 white, CH2 RGB, CH3 RGBW front, CH4 RGBW back. Set the strip type and position
     for each channel in the app. On a white-only strip, the 2 wires go into the +12V and W
     positions of the same 5-pin terminal. No adapter is needed.
   * Driver JST-XH 6-pin bus → brain. Panel JST-XH 8-pin → brain.
   * Tie the bundles to the carrier with small zip ties. Leave a slack loop so that the
     plate can lift 3 in without strain on the connectors.
6. Optional (reef): brush silicone conformal coat on the boards. Mask the connectors,
   terminals and USB-C.
7. Glue fiberglass mesh behind every vent slot (neutral-cure silicone). Do not use metal
   mesh near the brain antenna.

### 7.7 Close up
1. Run a bead of marine sealant (4000 UV) on the rail, end cap, divider and rib tops under
   the aluminum. Screw the aluminum top down with #6 × 5/8 in stainless pan-heads. Wipe off
   the squeeze-out.
2. Put a bead on the ledger, rear rail and right end cap under the control plate. Screw the
   plate down. **Do not put sealant or screws into the left end cap.**
3. Put the button overlay on the plate. Print the labels on waterproof vinyl, laminate
   them, and stick them over the holes. The laminate is the membrane. Press each button to
   check it clicks. Shim the panel board if a button does not click.
4. Wipe dielectric grease on both long edges of the lens. Slide the lens into the grooves
   from the left (black mask at the rear). Install the left end cap with its foam
   gasket and 4 screws.
5. Install the screw eyes (pilot 1/8 in, through the top holes into the rails) and/or
   the rim legs (2 × #6 × 3/4 in screws per leg into the rail bottoms through the slots).
   Put bumpers under the leg ends where they sit on the rim.

---

## 8. Sealing points (IP44-ish: splash from below and from the sides)

| Point | Seal |
|---|---|
| Lens ↔ rails | Groove opens to the inside. 1/4 in drip lip below. Dielectric grease on the edges |
| Lens ↔ end caps | EPDM foam on the removable cap. Right end cap butts against the lens |
| Aluminum top / plate ↔ frame | Marine sealant bed + screws every 6 in |
| Aluminum seam (48 in) | Lands on the rib. Bed in sealant |
| Buttons, LED holes | Laminated vinyl overlay (membrane) |
| GX16, toggle | Silicone under the flanges. Rubber boot on the toggle. Cap the GX16 when it is unplugged |
| Vents | Rear and ends only, mesh behind. Not on the bottom, not on the top |
| All wood | Spar urethane on every face, edge and hole |

Not waterproof: never submerge it, and do not hose it down.

---

## 9. Thermal and ventilation

Heat goes **up into the aluminum top** and leaves by convection and radiation from the
painted outside face. The vents only exchange humid air and dry out condensation. They are
not the main heat path.

| Item | Value |
|---|---|
| Worst-case electrical load | 77 W / 48 in = 1.6 W per inch of hood |
| Heat (≈ 80 % of input) | ≈ 1.3 W/in |
| Aluminum area | 4.75 in² per inch of length (3.1 × 10⁻³ m²) |
| h (natural convection ~7 + radiation from a painted surface ~6, +15 % through the walls) | ≈ 15 W/m²K effective |
| **Rise of the aluminum, 100 % all channels** | **≈ 28 °C (50 °F)** → ~53 °C in a 25 °C room. LEDs about 5 °C higher, **~58 °C** |
| Typical use (30–50 %) | 10–15 °C rise → LEDs ~40–45 °C |
| Bare (unpainted) aluminum, 100 % | ≈ 49 °C rise. **Too hot. Paint the top** |
| Lens | ~2 in below the LEDs, below the warm air layer. Within ~5–10 °C of room air |
| Driver / brain | ~1–2 W. Rear vents are enough |

The rise per inch is the same at every length, so all three hoods run at the same
temperature. Do not put anything on the aluminum top. If the room is above 30 °C (86 °F),
limit the sustained all-channel brightness to about 80 %.

**Condensation**: the hood is warm when the lights are on, and it dries through the vents.
When the lights go off it cools, and moisture can condense on the lens underside. Keep the
lens ≥ 2 in above the water. On reef tanks, use a lid or glass cover between the hood and
the water if you can.

---

## 10. Installation

| Method | How | Use when |
|---|---|---|
| **Hanging** | 4 stainless screw eyes into the rails (2 per end). Adjustable cable kit to a ceiling or wall bracket. Hang 4–8 in above the water | Open-top reef tanks, more light spread, easy access |
| **Rim mount** | 2 aluminum legs across the tank at the hood ends, resting on the front and rear rims on rubber bumpers. The slots let you move the hood ±1/2 in forward or back | Standard tanks with a rim or glass lid. The center brace fits under the hood. On 48 in, the gap puts no LEDs over the brace |

* Hood center over the water. The control end (buttons) goes where you can reach it.
* The rear rail (power input) faces the wall.
* Leave space above the aluminum (≥ 4 in) for air to rise.

---

## 11. Safety

* **No mains in the hood.** The supply stays outside, dry, off the floor, away from the
  tank and above the spill line of the stand. A Mean Well LRS is an open-frame supply: put
  it in a ventilated enclosure or use a closed 12 V brick.
* **GFCI**: plug the supply into a GFCI outlet or a plug-in GFCI adapter.
* **Drip loops** on the AC cord and on the 12 V cable. The lowest point of each cable must be
  below the outlet, the supply and the hood connector.
* **Fuse** in the driver, sized per §3. Never bypass it or upsize it. The GX16 limit is 7 A.
* **Strain relief**: the GX16 collar holds the cable. Inside the hood, zip-tie the cables to
  the carrier.
* Disconnect power before you remove the lens. Unplug the GX16 before you service the hood.
* Unplug the hood and let it cool before you clean the top.

---

## 12. Maintenance

| Interval | Task |
|---|---|
| Weekly | Wipe the lens underside with a damp microfiber (fresh water, a drop of dish soap if needed). No paper towels, alcohol or ammonia |
| Monthly (reef) | Wipe salt creep from the rails, legs and screw eyes with a cloth wet with fresh water, then dry them. Check the GX16 and the toggle boot |
| 3–6 months | Remove the left end cap, slide out the lens, and clean both faces. Look for corrosion on the strip solder joints and the driver terminals. Put new dielectric grease on the lens edges |
| Yearly | Touch up the finish where it is worn. Re-tighten the top screws and eyes. Replace the toggle boot if it is cracked |

---

## 13. Checklist

- [ ] Rails, divider, end caps (+ rib on 48 in) cut. Groove fits the lens
- [ ] Rear rail: GX16 and toggle holes + counterbores. Vent slots in the rail and end caps
- [ ] Aluminum top cut, deburred, drilled, outside painted
- [ ] Control plate drilled from the real panel board. Carrier slotted
- [ ] All wood sealed (3–4 coats, inside and end grain)
- [ ] Strips on the aluminum (front to back: white, RGB, RGBW front, RGBW back, or order set in the app), cut at the marks, held every 4–6 in. Center jumpers on every pad
- [ ] One 5-core lead + JST-SM pigtail per strip. White uses +12V and W only
- [ ] Brain antenna edge toward the wooden rear rail, away from the aluminum
- [ ] Wiring: GX16 → toggle → driver PWR. Correct fuse. Polarity checked with a meter before first power-on
- [ ] Bus (6-pin) and panel (8-pin) cables connected. Slack loop
- [ ] Mesh behind all vents. Neutral-cure silicone only near the electronics
- [ ] Top and plate bedded in sealant. Left end cap with gasket, no glue
- [ ] Overlay on. All 4 buttons click. Both LED windows visible
- [ ] Lens greased and installed. Electronics section masked
- [ ] App config: strip type and position per channel. LED counts = total LEDs per strip (both halves)
- [ ] Hung or rim-mounted. Drip loops. GFCI. Supply outside and dry
- [ ] 30 min at full brightness: aluminum < 55 °C (can hold a hand on it for 5 s)

---

## 14. CAD files

| File | Content |
|---|---|
| `cad/hood.scad` | Parametric model. Parameters: `L_in` (18/24/48), `center_gap_in`, `tank_depth_in`, `show_legs`, `show_hooks`, `show_elec`, `view` |
| `cad/render.py` | Makes all PNGs, the SVG/DXF cut sheets and the wiring PNG (`python3 cad/render.py [views...]`) |
| `cad/wiring.svg` | Wiring diagram source |
| `cad/out/cutsheet_{48,24}.svg` | 1:1 cut sheet with dimensions (mm units) |
| `cad/out/cutsheet_{48,24}.dxf` | Outlines only, mm, for CNC or laser |

Views: `assembled`, `exploded`, `section`, `top`, `rear`, `bottom`, `bay`, `cutsheet`,
`cutdxf`. Example for an 18 in cut sheet:

```sh
cd enclosure/cad
openscad -o out/cutsheet_18.svg -D 'L_in=18' -D 'view="cutsheet"' hood.scad
openscad -o out/cutsheet_18.dxf -D 'L_in=18' -D 'view="cutdxf"' hood.scad
```

Board outlines: driver 100 × 50 mm and brain 64 × 58 mm (both measured, 4 × M3 each; the
antenna is on one 64 mm brain edge). The panel board (70 × 20 mm) is nominal. The model
puts the M3 holes 3.5 mm in from each corner, and the carrier slots allow ±5 mm along X.
Check the real hole positions in `hardware/*/README.md`, and drill the control plate
using the real panel board as a template.
