# AquaLight rib-frame hood: enclosure and build guide

The newest AquaLight hood. Two **3/4 × 3/4 × 1/8 in aluminum L-angles** form the long sides, two
short L-angles close the ends. A **2 mm aluminum plate** sits inside the L legs, pressed up under
their top legs with **3M VHB 5952** tape and M4 bolts; the LED strips are on its underside. Four
**1/2 in square-tube ribs** (45° mitered ends) sit across the top on the L top legs, and one
**1/2 in square-tube beam** runs lengthwise on the ribs (two eye bolts = hang points). The full-size
**1/8 in acrylic window** is under every L bottom edge, flush with the outside, held only by M4
screws from below into hex standoffs: it comes off alone. The **driver** is under the plate in an
LED-free center gap; the **brain, front panel, fuse and 12 V input** are in a 3D-printed **top box**
in the middle third, straddling the beam. Only 12 V DC goes into the hood.

Lengths: **48 in** (main size), **24 in** and **18 in** (`L_in`). Width **6.0 in**, height
**0.875 in** at the L, **1.875 in** over the beam, **1.97 in** over the top box.

![assembled 48 in](images/rib48_assembled.png)

![cross-section](images/rib_section.png)

| View | Image |
|---|---|
| Assembled 24 in / 18 in | [images/rib24_assembled.png](images/rib24_assembled.png) · [images/rib18_assembled.png](images/rib18_assembled.png) |
| Exploded 48 in | [images/rib48_exploded.png](images/rib48_exploded.png) |
| Section through a middle rib (heights, bolts, beams) | [images/rib_section.png](images/rib_section.png) |
| Center section (top box, driver, cable) | [images/rib_center.png](images/rib_center.png) |
| Center gap from below, window off (driver, feeds, grommet) | [images/rib_electronics.png](images/rib_electronics.png) |
| Left end: end cap and end rib off | [images/rib_endcap.png](images/rib_endcap.png) |
| Top / bottom 48 in, bottom 24 in | [images/rib48_top.png](images/rib48_top.png) · [images/rib48_bottom.png](images/rib48_bottom.png) · [images/rib24_bottom.png](images/rib24_bottom.png) |
| Top box: on the hood / see-through / lid off / exploded | [images/topbox_assembly.png](images/topbox_assembly.png) · [images/topbox_see.png](images/topbox_see.png) · [images/topbox_inside.png](images/topbox_inside.png) · [images/topbox_exploded.png](images/topbox_exploded.png) |
| Cut sheets | [images/cutsheet_rib48.png](images/cutsheet_rib48.png) · [images/cutsheet_rib24.png](images/cutsheet_rib24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines, mm) | `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` |
| Top box STLs | `../cad/out/topbox_body.stl`, `topbox_lid.stl`, `topbox_caps.stl` (4 button caps + 2 light pipes) |

Board data: driver rev B (`hardware/driver`), panel rev D (`hardware/panel/README.md`). If a
board changes, edit `DRV_*` in `hood_rib.scad` or `PN_*` in `topbox.scad` and re-run
`python3 enclosure/cad/render.py rib`.

---

## 1. Design decisions

| Item | Choice | Why |
|---|---|---|
| Sides | 3/4 × 3/4 × 1/8 L, **L − 1/4 in** long, vertical leg outside down to the window, top leg inward | Smallest stock that gives a 0.75 in light chamber and a bolting flange |
| Ends | 3/4 L, **6.0 in**, face covers the side L ends; top leg notched 3/4 × 3/4 in at both ends so the side top legs fit; the tab sits at the side top-leg level | One part closes the corner, no miters on the frame. Nothing on the ends but 2 screw heads |
| Plate | **2 mm (0.080 in)** 5052 or 6061, **5.73 in** wide, L − 1/4 in long, inside the four L legs, pressed up under all top legs and tabs with **VHB 5952** | Heat sink + strip base + structural diaphragm. Flat black top between the legs |
| Window | 1/8 in clear acrylic, **full 6 × L in**, under every L bottom edge, flush outside | No channels; held by the standoffs only. 6 mm holes for M4 = room for acrylic growth |
| Edge bolts | M4 flat head down through the top leg + VHB + plate into an **M4 × 12 hex F-F standoff** (+ 0.8 mm washer); **M4 × 10 button head + nylon washer** up through the window into the same standoff | Top screws hold the frame; bottom screws hold only the window. Window comes off alone |
| Edge bolt spacing | 0.5 in beside each rib (middle ribs: on the center-third side), then filled so no gap > 8 in; a bolt that falls in the center gap is split into two just outside it | 48 in: 8 per side, max 7.87 in; the gap stays free front to back for the driver |
| Ribs | 4 × 1/2 in sq. tube (1/16 wall), **6.0 in**, **not notched**, on the L top legs; ends mitered 45° from the outer top corner of the L | Stiffness across, frame for the beam and an optional top cover. Middle ribs stand 4.3 mm over the plate: spacers on their bolts |
| Rib positions | End ribs over the end caps (flush with the end face); middle ribs at **L/3 and 2L/3** | Center third stays open for the top box |
| Beam | 1/2 in sq. tube, full length, on the ribs at the width center | Stiffness along; carries the top box and the 2 eye bolts |
| Hanging | **M5 eye bolts** at the two middle ribs: beam → rib → spacer → plate → nyloc | The eye bolt is the beam-rib bolt there: load goes straight into the plate and ribs |
| Strips | 4 × 10 mm on the plate underside, **1.4375 in pitch**, half a pitch from each wall | Even spread across the 5.75 in chamber; 120° beams meet at the window |
| Driver | Rev B, **108 × 46 mm**, under the plate in the **2.0 in LED-free center gap**, long side front-to-back (front edge 6 mm from the front face), PCB back on a 0.5 mm thermal pad, parts down (≤ 6.1 mm) | Feeds both strip halves from the center (parallel); J1 12 V and J2 bus at the back edge, next to the grommet |
| Top box | PETG / ASA, 126 × 152 × 28 mm, middle third, beam passes through | Brain antenna under plastic, buttons on a sloped face, user fuse and 12 V input off the light chamber |
| Power in | **XT60E-M** panel connector in the box back face (§8.3) | Unplug the hood without tools; keyed, 30 A, fits a 28 mm face |

### How it differs from the minimal hood

| | Minimal (`../minimal/README.md`) | **Rib-frame** |
|---|---|---|
| Frame | 1 × 1 × 1/8 L, plywood core | **3/4 × 3/4 × 1/8 L**, no wood |
| Heat sink | 1/8 in plate, 4.0 in wide, flush between the top legs | **2 mm plate, 5.73 in wide**, under the top legs (VHB + bolts) |
| Top | Flat, one tube | **4 ribs + beam** (open frame), black plate between |
| Window | Slides in U-channels, 1/16 in recessed, 4.75 in opening | **Full 6 in, flush**, screwed from below; opening 5.75 in |
| Strip pitch / height over the window | 0.625 in / 0.62 in | **1.4375 in / 0.42 in** |
| Electronics | Driver + brain in a 4.5 in bay, RF window in the plate | **Driver in a 2 in gap; brain, panel, fuse, input in the top box** |
| Antenna | Under a 60 × 34 mm RF window | **Under the plastic lid, 21 mm over the nearest metal** |
| Height | 1.0 in (1.5 over the tube) | **0.875 in at the L, 1.875 over the beam, 1.97 over the box** |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W | 18 × 6 in | 24 × 6 in | 48 × 6 in |
| Height at the L / beam / top box | 0.875 / 1.875 / 1.97 in | same | same |
| Ribs (centers) | 0.25, 6, 12, 17.75 in | 0.25, 8, 16, 23.75 in | 0.25, 16, 32, 47.75 in |
| Center gap (driver) | 2.0 in, 8–10 in | 2.0 in, 11–13 in | 2.0 in, 23–25 in |
| Strip runs (fed in parallel from the center) | 2 × 6 in: 2–8, 10–16 | 2 × 9 in: 2–11, 13–22 | 2 × 21 in: 2–23, 25–46 |
| LEDs in the app (every strip, 1 LED/in) | 12 | 18 | 42 |
| Current per channel (12 channels) | 0.08 A | 0.12 A | 0.28 A |
| Worst-case load (all 100 %) | 12 W, 0.96 A | 17 W, 1.44 A | 40 W, 3.36 A |
| Fuse in the box (ATM) | 2 A | 2 A | 5 A |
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
| L top = rib bottom = top-box floor bottom | 0.875 | 22.2 |
| Rib top = beam bottom | 1.375 | 34.9 |
| **Beam top** | **1.875** | 47.6 |
| Top-box lid | 1.973 | 50.1 |
| Eye bolt top (M5, 15 mm eye) | ~2.9 | ~73 |

The VHB (1.1 mm) puts the plate 0.043 in lower than the nominal 0.75 / 0.67 in, so the middle ribs
stand **4.3 mm** over the plate (spacer stack: 1/8 in spacer + 1 mm washer) and the standoff space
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
| C Side L 3/4 × 3/4 × 1/8 | 2 | 17.75 | 23.75 | 47.75 | Top leg: M4 4.3 mm, countersunk, 0.40 in from the outer face at the edge-bolt x (§4). **Front L only:** 2 × M3 3.4 mm countersunk at x = L/2 ± 20 mm, 9.5 mm from the outer face (driver front screws). Wall: no holes |
| D End cap 3/4 × 3/4 × 1/8 | 2 | 6.0 | 6.0 | 6.0 | Top leg notched 3/4 × 3/4 in at both ends (tab 4.5 in). 4.3 mm at y = 1.5625, 3.0, 4.4375 in, 5/16 in from the face |
| A Plate 2 mm 5052/6061 | 1 | 17.75 × 5.73 | 23.75 × 5.73 | 47.75 × 5.73 | Edge, cap, rib and end-beam holes 4.3 mm; eye bolts 5.3 mm; driver M3 3.4 mm at x = L/2 ± 20 mm, y = 9.5 and 110.5 mm; grommet 3/8 in at x = L/2 − 12 mm, y = 125.5 mm |
| E Rib, middle (1/2 sq., 1/16 wall) | 2 | 6.0 | 6.0 | 6.0 | 6.0 in at the bottom, 45° miters to 5.0 in at the top. 4.3 mm at y = 1.5625, 4.4375 and 5.3 mm at 3.0 through both walls, on the rib center |
| E Rib, end | 2 | 6.0 | 6.0 | 6.0 | Same miters. 3 × 4.3 mm at y = 1.5625, 3.0, 4.4375, **5/16 in from the rib's outer face** (1.6 mm off center) |
| F Beam (1/2 sq., 1/16 wall) | 1 | 18.0 | 24.0 | 48.0 | 3/8 in access (top wall) + 4.3 mm (bottom wall) at 5/16 in from each end and at L/2 ± 40 mm (box screws); 5.3 mm through both walls at L/3 and 2L/3 (eye bolts). Plastic end plugs, fins trimmed to ≤ 3 mm |
| B Window 1/8 acrylic | 1 | 18 × 6 | 24 × 6 | 48 × 6 | 6.0 mm holes: 12 (18/24 in), 20 (48 in) |

Stock: 3/4 L 47.5 in (18), 59.5 in (24), 107.5 in (48: an 8 ft stick gives both sides, 1 ft more for
the caps). 1/2 in tube: 42 / 48 / 72 in.

---

## 4. Bolts and hole positions

| Bolt set | 18 in | 24 in | 48 in |
|---|---|---|---|
| Edge bolts, x (each side, y = 0.40 / 5.60 in) | 1, 6.75, 11.25, 17 | 1, 8.75, 15.25, 23 | 1, 8.875, 16.75, 22.75, 25.25, 31.25, 39.125, 47 |
| Per side / max gap | 4 / 5.75 in | 4 / 7.75 in | 8 / 7.87 in |
| End-cap bolts (window screws) | 4: x = 5/16 in from each end, y = 1.5625, 4.4375 in | 4 | 4 |
| Window screws + standoffs, total | 12 | 12 | 20 |
| Rib-plate M4 × 30 (middle ribs, spacers, nyloc) | 4 | 4 | 4 |
| M5 eye bolts (middle ribs, y = 3.0 in) | 2 | 2 | 2 |
| Beam → end rib M4 × 30 socket (head inside the beam, nyloc under the plate) | 2 | 2 | 2 |
| Box → beam M4 × 8 socket (inside the beam, into the box inserts) | 2 | 2 | 2 |

On 48 in the middle-third bolt (x = 24) would sit in the driver gap, so it is split into two at
22.75 and 25.25 in (0.25 in outside the gap). Both are under the top box: their flat heads are
flush and the box floor sits on them. No bolt is in a strip lane: the edge bolts are 0.25 in outside the front/back
strips, the rib bolts are in the gaps between strips 1–2, 2–3 and 3–4.

---

## 5. Top box (3D printed)

![top box](images/topbox_assembly.png)

| Item | Value |
|---|---|
| Size | **126 × 152.4 × 27.9 mm** (4.96 × 6.0 × 1.10 in), floor bottom on the two L top legs, lid top 1.97 in above the window |
| Material | **PETG or ASA** (not PLA: the plate under it runs ~40 °C, more in a hot room or under a top cover). 0.2 mm layers, 4 walls, 30 % infill |
| Parts | `topbox_body.stl` (print floor down, no supports), `topbox_lid.stl` (top face down), `topbox_caps.stl` (4 caps + 2 light pipes: caps in PETG, pipes in clear PETG) |
| Beam | Passes through U-notches in both end walls and runs under the lid; the lid closes the notches. The box drops over the fitted beam from above |
| Fixing | 2 × M4 × 8 socket heads from inside the beam (3/8 in access holes, under the lid) into M4 heat-set inserts in two bosses under the beam |
| Lid | 4 × M3 × 8 flat heads into M3 heat-set inserts |
| Front face | **30° from vertical**, facing up; 4 × 6.4 mm button holes (9 mm pitch, for the printed caps) and 2 × 6 × 3 mm LED windows, engraved legends PWR / MODE / + / − / STATUS / NET (fill with a white paint pen) |
| Panel PCB | Rev D (final), 106 × 14 mm, parallel to the face, PCB face 16.4 mm behind the outer face, on 2 printed 5 mm OD posts at H1/H2 (M3 × 8 self-tapping screws). 6 mm caps with an 8 mm flange sit on the 13 mm plungers, 1 mm proud. Clear light pipes (5.7 × 2.7 mm) run from 0.3 mm above the LEDs to flush. J1 (XH 8, vertical, on the back) plugs straight back: the plug + cable bend (~15 mm) ends 1.1 mm above the floor, so bend the cable sideways at the plug |
| Brain | 64 × 58 mm, **parts down**, on 4 posts, PCB back 2.6 mm under the lid, behind the beam, antenna edge to the back |
| Fuse | Inline ATM holder (16 AWG pigtails, ≤ 52 × 20 × 14 mm), lying in a cradle in front of the beam, left |
| 12 V input | **XT60E-M** in the flat back face, left: 16.4 × 8.8 mm cut-out, 2 × M2.5 at 20.5 mm (check against your part) |
| Cable | 14 mm floor hole over the plate grommet (box x = −12 mm, y = 125.5 mm) |

Layout (from above, front at the bottom):

```
 back  ┌──────────────────────────────────────────────┐
       │ XT60 ║         ┌──────────── BRAIN ─────────┐│  antenna end (plastic lid above)
       │      ║  (hole) │ J3/J4 bus        parts down ││
       │      ║    ●    │ J5 panel    USB-C           ││
 beam ═╪══════╩═════════╧═══════════════════════════╪═╪═  (through the end walls, under the lid)
       │  ATM fuse holder              J5 cable      │
       │  [==========]                    │          │
 front └─[STATUS]──[PWR][MODE][+][−]──[NET]┘─────────┘  30° sloped face
```

### Antenna

| Direction | What is there |
|---|---|
| Up | 2.5 mm lid (plastic) |
| Down | Box floor, then the back L top leg **21 mm** below the antenna |
| Front | The beam, 54 mm away |
| Back | The box back wall (plastic), then open air behind the tank |
| Sides | Plastic walls; the nearest rib is ≥ 0.3 in (18 in hood) to 8 in (48 in) beyond the box ends |

Much better than the minimal hood (antenna 8 mm under a metal ceiling with an RF window). Check
the RSSI in the app anyway (better than −70 dBm is good).

### Optional top cover

A 1 mm aluminum sheet can lie on the ribs later (rib tops are flush at 1.375 in). Cut it around the
top box and the beam or split it in two (front/back of the beam). It shades the black plate: expect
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
| 1/2 in square tube (you have it) | $0 | $0 | $0 |
| **Subtotal** | **$70** | **$74** | **$141** |

### 6.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| M4 × 12 hex F-F standoffs, aluminum or brass (pack of 25) | 12–20 | $9 |
| Stainless M4: flat heads × 12, button heads × 10 and × 25, socket heads × 30 and × 8, nylocs, washers; M4 nylon washers | 1 assortment | $15 |
| M4 spacers 1/8 in (nylon or aluminum) + 1 mm nylon washers | 6 | $6 |
| Stainless M5 eye bolts, ≥ 40 mm thread + M5 nylocs | 2 | $8 |
| Amass XT60E-M panel connector + XT60 female pigtail (16 AWG) | 1 | $8 |
| Inline ATM fuse holder (16 AWG) + fuses | 1 | $6 |
| Rubber grommets (3/8 in hole, 1/4 in ID) | 1 | $6 |
| Heat-set inserts: M3 × 8, M4 × 2 (+ spares) | 1 kit | $10 |
| M3 kit: flat heads (lid), pan heads (brain, panel), button heads + nylon nuts (driver); M2.5 × 8 + nuts (XT60) | 1 | $10 |
| Silicone thermal pad 0.5 mm, 100 × 100 mm | 1 | $8 |
| PETG/ASA (~110 g) + clear PETG (pipes) | 1 | $3 |
| Wire: 16 AWG silicone red/black, 20 AWG strip feeds, JST XH 6 and 8 cables | 1 set | $14 |
| 1/2 in square tube end plugs | 2 | $4 |
| Black vinyl (window patch under the driver) | 1 | $3 |
| 18 AWG 2-core cable, 10 ft (supply → hood, XT60 female) | 1 | $10 |
| **Subtotal** | | **$120** |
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
| Hardware | $120 | $120 | $120 |
| Supply + cord | $12 | $12 | $25 |
| **Each additional hood** | **$202** | **$206** | **$286** |
| + shared consumables (first hood) | $44 | $44 | $44 |
| **First hood** | **$246** | **$250** | **$330** |

---

## 7. Tools

| Required | Nice to have |
|---|---|
| Miter saw or hacksaw with a non-ferrous blade (45° rib miters, square cuts); files; deburr tool | Drill press, miter box |
| Drill; bits 3.4, 4.3, 5.3, 6.0 mm, 3/8 in; 90° countersink (M4 flat heads) | Bench vise with soft jaws |
| Acrylic scoring knife or fine-tooth saw; straightedge | Hand roller (VHB) |
| 3D printer (PETG/ASA), soldering iron with a heat-set insert tip | |
| Soldering iron, wire stripper, multimeter, heat gun | |

---

## 8. Build steps

### 8.1 Metal
1. Cut both side L to **L − 1/4 in**, both end caps to **6.0 in**, the beam to L, the ribs to
   6.0 in with **45° miters**: the long (6.0 in) edge is the rib bottom, the miter rises inward to
   5.0 in at the top.
2. End caps: notch the top leg **3/4 × 3/4 in** at both ends (saw along the root, then across).
3. Print the cut sheet at 100 % (check the scale), tape on, center-punch, drill. Countersink the
   top-leg edge holes so the M4 flat heads sit flush.
4. Plate: drill all holes, deburr both faces. Mask the **VHB bands** (0.125–0.75 in from each long
   edge and the 0.625 in end bands under the tabs), then paint the top **flat black high heat**.
   Leave the underside bare (strip lanes, driver area).
5. Brushed finish on the L, ribs and beam (220 grit lengthwise + Scotch-Brite). Reef tanks: clear
   enamel against salt creep.

### 8.2 Frame and plate (VHB)
1. Dry fit upside down on a flat bench: side L and end caps top-leg down, plate dropped in. Check
   the plate fits between the vertical legs (5.73 in in 5.75 in) and between the caps.
2. Clean the top-leg undersides, the cap tabs and the plate bands with isopropyl. Apply VHB 5952
   to the legs and tabs (not to the plate). Warm everything to ≥ 20 °C.
3. Lay the plate in (black side down onto the tape), press hard along every band (roller or a
   wood block and body weight, ~15 psi). Turn the frame over.
4. Edge bolts: M4 × 12 flat heads down through the top legs and the plate; thread an M4 × 12
   standoff on each from below, snug. VHB reaches full strength in 72 h; the bolts hold it now.

### 8.3 Strips and driver (from below, window off)
1. Stick the strips (front → back WHITE, RGB, RGBW front, RGBW back) at the centers in §2, runs per
   §2, feed end at the center gap. Lanes, tape and fixing: [`docs/LED_STRIPS.md`](../../docs/LED_STRIPS.md)
   (bare aluminum lanes, no VHB under the strips).
2. Driver rev B (108 × 46 mm): trim THT leads flush; cut the 0.5 mm thermal pad to the pad area
   (board x 14–86 mm, y 8–38 mm; keep it off the XH pins, they stand ~1.9 mm proud). Front edge
   (J3) toward the front, 6 mm from the front face. Front screws: M3 × 12 flat heads down through the
   front top leg and the plate; back screws: M3 × 8 button heads through the plate (under the box
   floor). Nylon nuts below.
3. Feeds: 20 AWG solder holes on both long edges, one group of five (+12V, R, G, B, W) per strip
   A–D (front → back). Right half of the hood ← J8–J11 (right edge), left half ← J4–J7 (left edge),
   line to line. The two halves are in parallel. White strip: +12 V and W only.
4. 12 V: 2 × 16 AWG soldered into J1 (+12V, GND) at the back. Bus: XH 6 plug into J2 (side entry,
   opens to the back); the plug + cable bend needs ~13 mm behind the board.
5. Grommet in the 3/8 in plate hole beside J2's plug (x = L/2 − 12 mm, y = 125.5 mm; ≥ 1.8 mm from
   the back top leg and 2.5 mm from the plug). The 8 wires go up through it, ~8 in long.
6. Black vinyl on the window top face under the driver (L/2 ± 1 in, y 4–118 mm).

### 8.4 Ribs, beam, eye bolts
1. Middle ribs on the L top legs at L/3 and 2L/3: M4 × 30 button heads through the rib, a 4.3 mm
   spacer stack (1/8 in spacer + 1 mm washer) and the plate, nyloc below. Snug only: do not crush
   the tube.
2. End ribs on the end caps, flush with the end face: hold them with the cap bolts (§8.6).
3. Beam on the ribs: at each end an M4 × 30 socket head down through the beam (3/8 in access hole),
   the end rib, the tab and the plate, nyloc below. At the middle ribs the **M5 eye bolts** go
   through the beam, rib, a spacer stack and the plate, nyloc below. Plug the beam ends.

### 8.5 Top box
1. Print body, lid and caps (§5). Press in the heat-set inserts: 4 × M3 (lid columns), 4 × M3
   (brain posts), 2 × M4 (beam bosses). The panel posts take M3 × 8 self-tapping screws.
2. Panel: caps into the face holes from inside, light pipes into the LED windows, panel PCB onto its two
   posts (M3 × 8 self-tapping). Every cap must click with a light press; shim the posts with a washer if not.
3. XT60E-M into the back face (2 × M2.5 + nuts). Solder 16 AWG: + to the fuse holder, − to the
   cable. Fuse holder into its cradle (a dab of silicone or a zip-tie).
4. Lower the box over the beam onto the L top legs, the 8 wires through the floor hole. Two M4 × 8
   socket heads through the beam access holes into the box bosses.
5. Wire: fuse out → driver 12 V +, XT60 − → driver 0 V (both 16 AWG, through the hole); bus XH 6
   → brain J3; brain J5 → panel J1 (XH 8, under the beam).
6. Brain: flash it first (its USB-C faces the beam and is hard to reach in the box; OTA after).
   Mount it parts down on the 4 posts (M3 × 6 pan heads). Lid on (4 × M3 × 8).

### 8.6 Window
1. Peel the film. Hold the window up under the frame; at the end caps put M4 × 25 button heads
   down through the end rib, tab and plate into their standoffs first (they also clamp the end
   ribs).
2. Every window screw: M4 × 10 button head + nylon washer up through the 6 mm hole into the
   standoff. Snug, do not crack the acrylic. Start in the middle and work outward.
3. To clean: unplug, remove the bottom screws only, lower the window. The frame stays together.

---

## 9. Heat and power budget (25 °C room)

Model: 78 % of the strip power becomes heat in the plate, +1.5 W from the boards. The plate top is
exposed between the L top legs (4.5 in wide, minus the top box footprint 126 × 114 mm). Black top:
~12 W/m²K (convection + radiation), bare: ~6.5 W/m²K. The L legs, ribs and beam take heat through
the VHB and the bolts and add fin area; a small path goes down through the window to the tank.
The plate is nearly isothermal across (2 mm aluminum, < 0.5 °C between strips). Accuracy ±5 °C.

Plate / strip temperature:

| Load | 48 in **black** | 48 in bare | 24 in black | 24 in bare | 18 in black | 18 in bare |
|---|---|---|---|---|---|---|
| **100 %** (40 / 17 / 12 W) | **38 / 42 °C** | 43 / 47 °C | 37 / 41 °C | 41 / 45 °C | 37 / 41 °C | 40 / 44 °C |
| 75 % | 35 / 39 °C | 39 / 43 °C | 35 / 39 °C | 37 / 41 °C | 34 / 38 °C | 37 / 41 °C |
| 50 % | 32 / 36 °C | 34 / 38 °C | 32 / 36 °C | 34 / 38 °C | 32 / 36 °C | 33 / 37 °C |

The top box covers part of the plate: about +1.5 °C against an open plate at the same load.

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
plate at about plate + 3–5 °C; the box interior is ~plate − 5 °C (brain ≤ ~45 °C). VHB 5952 is
rated 93 °C long-term. The window stays below ~40 °C.

---

## 10. Sealing and water

| Path | Protection |
|---|---|
| Bottom | Full window under every L edge, screwed every ≤ 8 in. Not a gasket seal: drips run off |
| Sides, ends | Solid aluminum; optional silicone in the corner seams |
| Top | Plate bonded to the legs with VHB (a continuous seal along all four edges); the plate top is open to the air between the ribs |
| Cable | Grommet in the plate; the 12 V cable enters the top box through the XT60 (keep a drip loop, face it away from the water) |
| Buttons, LEDs | Printed caps and pipes in the sloped face, above the beam line: splash-resistant only |

Splash-resistant, not waterproof: do not hose or submerge.

---

## 11. Hanging or rim mount

| Method | How |
|---|---|
| **Hanging** | Two cables to the M5 eye bolts at the middle ribs (L/3, 2L/3). Load path: eye bolt → beam + rib → plate → VHB + bolts → side L. Hang 4–8 in above the water |
| **Rim** | The window rests on the tank frame; put clear bumper feet under the window at the four corners (the screw heads stand 2.2 mm proud) |

Top box toward you (buttons on its front face), XT60 at the back.

---

## 12. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line. **GFCI** outlet.
* **Inline fuse** in the top box per §2. Never bypass or upsize it beyond 1.25 × the load. The
  driver's 15 A SMD fuse is only a backup.
* Drip loops on the AC cord and the 12 V cable. Polarity check with a meter before power-on (the
  XT60 is keyed; check the pigtail anyway).
* Unplug before you remove the window. The plate top reaches ~40 °C at full power (~45 °C bare).

---

## 13. Checklist

- [ ] Side L at L − 1/4 in, caps 6.0 in notched 3/4 × 3/4 in, ribs 6.0 in with 45° miters, beam L
- [ ] All holes per the cut sheet; edge holes countersunk; plate top black, VHB bands bare
- [ ] VHB on the top legs and tabs, plate pressed; edge flat heads + standoffs on
- [ ] Strips at 0.844 / 2.281 / 3.719 / 5.156 in, runs per §2, fixed per `docs/LED_STRIPS.md`
- [ ] Driver on the pad, M3 heads flush under the box floor; feeds line to line, halves in parallel
- [ ] Grommet in, 8 wires up; vinyl patch on the window
- [ ] Middle ribs with spacers, end ribs flush, beam bolts and eye bolts in, beam ends plugged
- [ ] Top box printed in PETG/ASA, inserts in, panel caps click, LEDs visible through the pipes
- [ ] Box bolted to the beam (2 × M4), fuse 5 / 2 / 2 A (48 / 24 / 18 in), XT60 polarity checked
- [ ] Brain flashed before mounting, parts down, antenna edge to the back
- [ ] Window on, all bottom screws snug
- [ ] App: strip types, order, LED counts; `powerBudgetW` per §9; RSSI checked
- [ ] 30 min at full load: plate top warm (< 45 °C), no hot smell

---

## 14. CAD files

| File | Content |
|---|---|
| `../cad/hood_rib.scad` | Hood model: `L_in` (18/24/48), `gap_in`, `min_end_in`, `plate_black`, `show_elec`, `show_box`, `view`; driver rev B `DRV_LX/LY/H/Y0/HOLES/PLUG`. Includes `topbox.scad` |
| `../cad/topbox.scad` | Top box: `TB_*` (box), `PN_*` (panel rev D positions), `BR_*` (brain), `XT_*` / `FU` (power parts), `tb_view` |
| `../cad/render.py` | `python3 enclosure/cad/render.py rib` regenerates every image here, the STLs and the cut sheets (`rib-section`, `rib-center`, `rib-box`, `rib-stl`, `rib-cutsheet`, … for single views) |
| `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` | 1:1 cut sheets (mm) |
| `../cad/out/topbox_{body,lid,caps}.stl` | Printable parts, print orientation |

Hood views: `assembled`, `exploded`, `section`, `center`, `endcap`, `top`, `bottom`, `elec`,
`cutsheet`, `cutparts`, `cuttext`, `cutdxf`. Box views (`tb_view`): `assembly`, `see`, `exploded`,
`inside`, `body`, `lid`, `caps`, `print`. Every run prints `ECHO: "DIMS ..."` (heights, gaps, runs,
rib and bolt positions, direct-light %) and `ECHO: "TOPBOX ..."`. Example:

```sh
cd enclosure/cad
openscad -o out/cutsheet_rib36.svg -D 'L_in=36' -D 'view="cutsheet"' hood_rib.scad
openscad -o out/topbox_body.stl -D 'tb_view="body"' topbox.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`. PNG export needs an X display
(`render.py` uses `:0` when `DISPLAY` is unset).
