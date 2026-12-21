# AquaLight rib-frame hood: enclosure and build guide

The newest AquaLight hood. Two **3/4 × 3/4 × 1/8 in aluminum L-angles** form the long sides, two
short L-angles close the ends. A **2 mm aluminum plate** sits inside the L legs, pressed up under
their top legs with **3M VHB 5952** tape and M4 bolts; the LED strips are on its underside. Four
**1/2 in square-tube ribs** (45° mitered ends) sit across the top on the L top legs, and one
**1/2 in square-tube beam** runs lengthwise on the ribs (two eye bolts = hang points). The full-size
**1/8 in acrylic window** is under every L bottom edge, flush with the outside, held only by M4
screws from below into hex standoffs: it comes off alone. The **driver** is under the plate in an
LED-free center gap; the **brain, front panel, fuse and 12 V input** are in a 3D-printed **control
module** in the middle third: one printed shell sits on the plate between the L top legs, goes over
the beam (1/8 in) and bolts through it. Only 12 V DC goes into the hood.

Lengths: **48 in** (main size), **24 in** and **18 in** (`L_in`). Width **6.0 in**, height
**0.875 in** at the L, **1.875 in** over the beam; the module is **1.78 in** at its front edge,
**2.0 in** at its ridge over the beam and **1.75 in** at its back face.

![assembled 48 in](images/rib48_assembled.png)

![cross-section](images/rib_section.png)

| View | Image |
|---|---|
| Assembled 24 in / 18 in | [images/rib24_assembled.png](images/rib24_assembled.png) · [images/rib18_assembled.png](images/rib18_assembled.png) |
| Exploded 48 in | [images/rib48_exploded.png](images/rib48_exploded.png) |
| Section through a middle rib (heights, bolts, beams) | [images/rib_section.png](images/rib_section.png) |
| Center section (control module, driver, cable) | [images/rib_center.png](images/rib_center.png) |
| Center gap from below, window off (driver, feeds, cable hole) | [images/rib_electronics.png](images/rib_electronics.png) |
| Left end: end cap and end rib off | [images/rib_endcap.png](images/rib_endcap.png) |
| Top / bottom 48 in, bottom 24 in | [images/rib48_top.png](images/rib48_top.png) · [images/rib48_bottom.png](images/rib48_bottom.png) · [images/rib24_bottom.png](images/rib24_bottom.png) |
| Control module: on the hood / see-through / shell off / exploded | [images/topbox_assembly.png](images/topbox_assembly.png) · [images/topbox_see.png](images/topbox_see.png) · [images/topbox_inside.png](images/topbox_inside.png) · [images/topbox_exploded.png](images/topbox_exploded.png) |
| Cut sheets | [images/cutsheet_rib48.png](images/cutsheet_rib48.png) · [images/cutsheet_rib24.png](images/cutsheet_rib24.png) |
| Cut files (1:1 SVG with dimensions, DXF outlines, mm) | `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` |
| Control module STLs | `../cad/out/topbox_shell.stl`, `topbox_tray.stl`, `topbox_caps.stl` (4 button caps + 2 light pipes) |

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
| Edge bolts | At a rib: **M4 × 12 button head** inside the open mitered rib end, down through the rib bottom wall + top leg + VHB + plate; elsewhere: M4 × 10 flat head through the top leg + VHB + plate. Both into an **M4 × 12 hex F-F standoff** (+ 0.8 mm washer); **M4 × 10 button head + nylon washer** up through the window into the same standoff | Top screws hold the frame and clamp the rib ends to the L; bottom screws hold only the window. Window comes off alone |
| Edge bolt spacing | **One row per side**, lined up with the ribs: end ribs (5/16 in from the ends), middle ribs, **one at the hood center** (across the driver gap), then filled so no gap > 8 in | 48 in: 7 per side at 0.31, 8.16, 16, 24, 32, 39.84, 47.69 in |
| Ribs | 4 × 1/2 in sq. tube (1/16 wall), **6.0 in**, **not notched**, on the L top legs; ends mitered 45° from the outer top corner of the L | Stiffness across, frame for the beam and an optional top cover. Middle ribs stand 4.3 mm over the plate: spacers on their bolts |
| Rib positions | End ribs over the end caps (flush with the end face); middle ribs at **L/3 and 2L/3** | Center third stays open for the control module |
| Beam | 1/2 in sq. tube, full length, on the ribs at the width center | Stiffness along; holds the control module down and carries the 2 eye bolts |
| Hanging | **M5 eye bolts** at the two middle ribs: beam → rib → spacer → plate → nyloc | The eye bolt is the beam-rib bolt there: load goes straight into the plate and ribs |
| Strips | 4 × 10 mm on the plate underside, **1.4375 in pitch**, half a pitch from each wall | Even spread across the 5.75 in chamber; 120° beams meet at the window |
| Driver | Rev B, **108 × 46 mm**, under the plate in the **2.0 in LED-free center gap**, long side front-to-back (front edge 15 mm from the front face, between the front and back center edge-bolt standoffs), PCB back on a 0.5 mm thermal pad, parts down (≤ 6.1 mm), **4 × M3 × 4 pan heads from below into tapped plate holes** | Feeds both strip halves from the center (parallel); J1 12 V and J2 bus at the back edge. Nothing of the driver shows on the plate top |
| Control module | PETG / ASA, 126 mm long, one shell on the plate and over the beam ("roof" shape), tray under the brain (§5) | Brain antenna under plastic, buttons centered on a sloped face, user fuse and 12 V input off the light chamber; beam stays straight and open below |
| Power in | **XT60E-M** panel connector in the module back face (§8.5) | Unplug the hood without tools; keyed, 30 A |

### How it differs from the minimal hood

| | Minimal (`../minimal/README.md`) | **Rib-frame** |
|---|---|---|
| Frame | 1 × 1 × 1/8 L, plywood core | **3/4 × 3/4 × 1/8 L**, no wood |
| Heat sink | 1/8 in plate, 4.0 in wide, flush between the top legs | **2 mm plate, 5.73 in wide**, under the top legs (VHB + bolts) |
| Top | Flat, one tube | **4 ribs + beam** (open frame), black plate between |
| Window | Slides in U-channels, 1/16 in recessed, 4.75 in opening | **Full 6 in, flush**, screwed from below; opening 5.75 in |
| Strip pitch / height over the window | 0.625 in / 0.62 in | **1.4375 in / 0.42 in** |
| Electronics | Driver + brain in a 4.5 in bay, RF window in the plate | **Driver in a 2 in gap; brain, panel, fuse, input in the control module** |
| Antenna | Under a 60 × 34 mm RF window | **Under the plastic roof, 15 mm over the nearest metal** |
| Height | 1.0 in (1.5 over the tube) | **0.875 in at the L, 1.875 over the beam, module 1.78 / 2.0 / 1.75 in (front / ridge / back)** |

---

## 2. Dimensions

| | 18 in | 24 in | 48 in |
|---|---|---|---|
| Overall L × W | 18 × 6 in | 24 × 6 in | 48 × 6 in |
| Height at the L / beam / module (front, ridge, back) | 0.875 / 1.875 / 1.78, 2.0, 1.75 in | same | same |
| Ribs (centers) | 0.25, 6, 12, 17.75 in | 0.25, 8, 16, 23.75 in | 0.25, 16, 32, 47.75 in |
| Center gap (driver) | 2.0 in, 8–10 in | 2.0 in, 11–13 in | 2.0 in, 23–25 in |
| Strip runs (fed in parallel from the center) | 2 × 6 in: 2–8, 10–16 | 2 × 9 in: 2–11, 13–22 | 2 × 21 in: 2–23, 25–46 |
| LEDs in the app (every strip, 1 LED/in) | 12 | 18 | 42 |
| Current per channel (12 channels) | 0.08 A | 0.12 A | 0.28 A |
| Worst-case load (all 100 %) | 12 W, 0.96 A | 17 W, 1.44 A | 40 W, 3.36 A |
| Fuse in the module (ATM) | 2 A | 2 A | 5 A |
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
| Module back face top (rounded R 3 mm) | 1.750 | 44.5 |
| Module front top edge (rounded R 5 mm) | 1.778 | 45.2 |
| Module ridge (1/8 in over the beam) | 2.000 | 50.8 |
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
| C Side L 3/4 × 3/4 × 1/8 | 2 | 17.75 | 23.75 | 47.75 | Top leg: M4 4.3 mm, 0.40 in from the outer face at the edge-bolt x (§4); countersink all but the 4 under the ribs. **Back L only:** 3/8 in cable hole at x = L/2 − 18 mm, 12.4 mm from the outer face. Wall: no holes |
| D End cap 3/4 × 3/4 × 1/8 | 2 | 6.0 | 6.0 | 6.0 | Top leg notched 3/4 × 3/4 in at both ends (tab 4.5 in). 4.3 mm at y = 1.5625, 3.0, 4.4375 in, 5/16 in from the face |
| A Plate 2 mm 5052/6061 | 1 | 17.75 × 5.73 | 23.75 × 5.73 | 47.75 × 5.73 | Edge, cap, rib and end-beam holes 4.3 mm; eye bolts 5.3 mm; driver: 4 × M3 **tapped** (2.5 mm drill) at x = L/2 ± 20 mm, y = 18.5 and 119.5 mm; cable hole 3/8 in at x = L/2 − 18 mm, y = 140 mm (under the back top leg, drill leg + plate together) |
| E Rib, middle (1/2 sq., 1/16 wall) | 2 | 6.0 | 6.0 | 6.0 | 6.0 in at the bottom, 45° miters to 5.0 in at the top. 4.3 mm at y = 1.5625, 4.4375 and 5.3 mm at 3.0 through both walls, on the rib center. Edge bolts: 4.3 mm in the **bottom wall only** at y = 0.40 and 5.60 in, on the rib center |
| E Rib, end | 2 | 6.0 | 6.0 | 6.0 | Same miters. 3 × 4.3 mm at y = 1.5625, 3.0, 4.4375, **5/16 in from the rib's outer face** (1.6 mm off center); edge bolts: 4.3 mm in the bottom wall only at y = 0.40 and 5.60 in, same x |
| F Beam (1/2 sq., 1/16 wall) | 1 | 18.0 | 24.0 | 48.0 | 3/8 in access (top wall) + 4.3 mm (bottom wall) at 5/16 in from each end; 4.3 mm through both walls at L/2 ± 53 mm (module bolts); 5.3 mm through both walls at L/3 and 2L/3 (eye bolts). Plastic end plugs, fins trimmed to ≤ 3 mm |
| B Window 1/8 acrylic | 1 | 18 × 6 | 24 × 6 | 48 × 6 | 6.0 mm holes: 14 (18/24 in), 18 (48 in) |

Stock: 3/4 L 47.5 in (18), 59.5 in (24), 107.5 in (48: an 8 ft stick gives both sides, 1 ft more for
the caps). 1/2 in tube: 42 / 48 / 72 in.

---

## 4. Bolts and hole positions

| Bolt set | 18 in | 24 in | 48 in |
|---|---|---|---|
| Edge bolts, x (each side, y = 0.40 / 5.60 in) | **0.31**, **6**, 9, **12**, **17.69** | **0.31**, **8**, 12, **16**, **23.69** | **0.31**, 8.16, **16**, 24, **32**, 39.84, **47.69** |
| Per side / max gap | 5 / 5.69 in | 5 / 7.69 in | 7 / 8.0 in |
| End-cap bolts (window screws) | 4: x = 5/16 in from each end, y = 1.5625, 4.4375 in | 4 | 4 |
| Window screws + standoffs, total | 14 | 14 | 18 |
| Rib-plate M4 × 30 (middle ribs, spacers, nyloc) | 4 | 4 | 4 |
| M5 eye bolts (middle ribs, y = 3.0 in) | 2 | 2 | 2 |
| Beam → end rib M4 × 30 socket (head inside the beam, nyloc under the plate) | 2 | 2 | 2 |
| Module → beam M4 × 25 flat head (through the ridge and both beam walls, nyloc under the beam) | 2 | 2 | 2 |

**Bold** x = through a rib end (M4 × 12 button head inside the open miter, no countersink in the
L). The center bolt pair (x = L/2) is one column across the driver gap: the driver sits between its
two standoffs (front standoff ends 0.8 mm in front of the driver, back standoff 2.2 mm behind the
J2 plug). The rear center flat head is under the module tray. No bolt is in a strip lane: the
edge bolts are 0.25 in outside the front/back strips, the rib bolts are in the gaps between
strips 1–2, 2–3 and 3–4.

---

## 5. Control module (3D printed)

![control module](images/topbox_assembly.png)

![center section](images/rib_center.png)

| Item | Value |
|---|---|
| Size | **126 mm** long (4.96 in), from the inner edge of the front L top leg (3/4 in in) to the back face (5.25 in). Heights: **1.78 in** at the front edge, **2.0 in** at the ridge (1/8 in over the beam), **1.75 in** at the back face |
| Shape | "Roof": low **20° face** (from vertical), rounded front edge (R 5 mm), straight slope up (~8°) to a flat ridge over the beam, long straight slope down (~5°) to a low vertical back face, flush with the back L |
| Parts | **Shell** (one print, open at the bottom: face, roof, back face, end walls) and **tray** (rear floor insert). The shell drops over the beam: each end wall has a notch for the beam. The space under the beam stays open |
| Front part | No floor: the plate is the floor. The face foot is flush with the L top at the top-leg edge; a lip goes down to the plate |
| Tray | 2 mm floor on the plate, steps up onto the back L top leg (the step locates it), bushing down into the cable hole. Brain posts, fuse cradle. The shell holds it down: no screws |
| Fixing | **2 × M4 × 25 flat heads** through the ridge and both beam walls at x = ±55 mm, **M4 nyloc under the beam** (reach in through the end-wall notch, 8 mm in) |
| Material | **PETG or ASA** (not PLA). 0.2 mm layers, 4 walls, 30 % infill |
| Print | `topbox_shell.stl`: standing on one end wall (the roof profile prints without stair steps); tree supports for the upper end wall, the panel posts and the cable groove. `topbox_tray.stl`: floor down, support under the step onto the leg. `topbox_caps.stl`: 4 caps (PETG) + 2 light pipes (clear PETG) |
| Front face | 4 × 6.4 mm button holes (9 mm pitch) and 2 × 6 × 3 mm LED windows, **centered on the flat face** (row 10.7 mm up the 21.4 mm face) and on the module length; engraved legends PWR / MODE / + / − / STATUS / NET |
| Panel PCB | Rev D, 106 × 14 mm, parallel to the face, PCB face 16.4 mm behind the outer face, on 2 printed 5 mm posts (M3 × 8 self-tapping). Caps (6 mm, 8 mm flange) on the 13 mm plungers, 1 mm proud. Light pipes from 0.3 mm above the LEDs to flush. J1 (XH 8, vertical, on the back): plug + bend ≤ 14 mm, its lowest corner 0.6 mm over the plate |
| Brain | 64 × 58 mm, **parts down**, on 4 tray posts (M3 heat-set inserts), PCB at 38.2–39.8 mm, screw heads 0.8 mm under the roof at the back, antenna edge to the back. Bus cable on **J4** (J3 is the same bus, unused: it is over the leg, no room for a plug) |
| Fuse | Inline ATM holder (16 AWG, ≤ 46 × 20 × 14 mm), along y in a cradle on the tray, left of the brain |
| 12 V input | **XT60E-M** in the back face at x = −45 mm, center 29.2 mm (0.9 mm over the tray floor): 16.4 × 8.8 mm cut-out, 2 × M2.5 at 20.5 mm (check against your part). A 5.5 × 2.1 mm barrel jack (5 A) also fits this face, but the 48 in hood draws up to 3.4 A on a 5 A fuse, more with denser strips (§2): the XT60 keeps the margin |
| Cables | Driver (2 × 16 AWG + bus XH 6) up through the **3/8 in hole in the back L top leg and plate** (x = −18 mm, y = 140 mm), in the tray bushing. Panel cable (brain J5 → panel J1, 8 × 28 AWG flat) over the beam in a 12 × 1.6 mm **groove under the ridge** |

Why the cables go over the beam: under the beam there is ~17 mm of air (plate top 0.707 in to beam
bottom 1.375 in), so a cable fits there. But the panel and the brain both hang in the shell; a cable
under the beam would lock the shell to the hood (it could not come off without unplugging inside).
Over the beam, in the ridge groove, the shell lifts off with everything in it.

Why the heights: the front edge (1.78 in) is the lowest that keeps the button row in the middle of
the face: the panel J1 plug behind it points down-back and must clear the plate. The back face
(1.75 in) is set by the brain, not the XT60 (an XT60 alone needs ~1.45 in): the brain antenna must
stay ~15 mm over the back L leg. A 1.5 in back face would put it 8–10 mm over the metal (poor WiFi).

Layout (from above, front at the bottom):

```
 back  ┌──────────────────────────────────────────────┐  back face 1.75 in (XT60), over the back L leg
       │  XT60  (hole)    ┌──────── BRAIN ──────────┐ │  antenna end (roof above)
       │     [fuse]       │ J4 bus        parts down │ │
       │     [    ]       │ J5 panel                 │ │  tray (rear floor)
       │     [    ]       └──────┬───────────────────┘ │
 ridge═╪═[M4]════════════════════╪════════════════[M4]╪═  2.0 in, 1/8 in over the beam, cable groove
       │                         │ panel cable         │  no floor in front
 front └─[STATUS]──[PWR][MODE][+][−]──[NET]──────────┘  20° face from the L top-leg edge, 1.78 in
```

### Antenna

| Direction | What is there |
|---|---|
| Up | 2.4 mm roof (plastic), ~3 mm above the PCB |
| Down | Tray floor, then the back L top leg **15 mm** below the antenna |
| Front | The beam, 54 mm away |
| Back | The back face (plastic), then open air behind the tank |
| Sides | Plastic walls; the nearest rib is ≥ 0.3 in (18 in hood) to 8 in (48 in) beyond the module ends |

Better than the minimal hood (antenna 8 mm under a metal ceiling with an RF window), a little less
than the earlier tall module (21 mm). Check the RSSI in the app (better than −70 dBm is good).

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
| 1/2 in square tube (you have it) | $0 | $0 | $0 |
| **Subtotal** | **$70** | **$74** | **$141** |

### 6.2 Per-hood hardware

| Item | Qty | Cost |
|---|---|---|
| M4 × 12 hex F-F standoffs, aluminum or brass (pack of 25) | 14–18 | $9 |
| Stainless M4: flat heads × 10 and × 25, button heads × 10, × 12 and × 25, socket heads × 30, nylocs, washers; M4 nylon washers | 1 assortment | $15 |
| M4 spacers 1/8 in (nylon or aluminum) + 1 mm nylon washers | 6 | $6 |
| Stainless M5 eye bolts, ≥ 40 mm thread + M5 nylocs | 2 | $8 |
| Amass XT60E-M panel connector + XT60 female pigtail (16 AWG) | 1 | $8 |
| Inline ATM fuse holder (16 AWG) + fuses | 1 | $6 |
| Heat-set inserts: M3 × 4 (+ spares) | 1 kit | $10 |
| M3 kit: pan heads (brain, panel), M3 × 4 pan heads + 0.5 mm nylon washers (driver); M3 tap; M2.5 × 8 + nuts (XT60) | 1 | $10 |
| Silicone thermal pad 0.5 mm, 100 × 100 mm | 1 | $8 |
| PETG/ASA (~150 g) + clear PETG (pipes) | 1 | $4 |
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
| Drill; bits 2.5, 4.3, 5.3, 6.0 mm, 3/8 in; 90° countersink (M4 flat heads); M3 tap | Bench vise with soft jaws |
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
   top-leg edge holes so the M4 flat heads sit flush (not the 4 under the rib ends). Ribs: drill
   the two edge-bolt holes in the bottom wall only. Tap the 4 driver holes in the plate M3.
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
4. Edge bolts not under a rib: M4 × 10 flat heads down through the top legs and the plate; thread
   an M4 × 12 standoff on each from below, snug. VHB reaches full strength in 72 h; the bolts hold
   it now. The rib-end bolts go in with the ribs (§8.4). Drill the 3/8 in cable hole through the
   back top leg and the plate together now (deburr, cut the VHB there).

### 8.3 Strips and driver (from below, window off)
1. Stick the strips (front → back WHITE, RGB, RGBW front, RGBW back) at the centers in §2, runs per
   §2, feed end at the center gap. Lanes, tape and fixing: [`docs/LED_STRIPS.md`](../../docs/LED_STRIPS.md)
   (bare aluminum lanes, no VHB under the strips).
2. Driver rev B (108 × 46 mm): trim THT leads flush; cut the 0.5 mm thermal pad to the pad area
   (board x 14–86 mm, y 8–38 mm; keep it off the XH pins, they stand ~1.9 mm proud). Front edge
   (J3) toward the front, 15 mm from the front face (between the two center standoffs). 4 × M3 × 4
   pan heads from below through the board and a 0.5 mm nylon washer into the tapped plate holes
   (the tip must not pass the plate top). Nothing shows on the plate top.
3. Feeds: 20 AWG solder holes on both long edges, one group of five (+12V, R, G, B, W) per strip
   A–D (front → back). Right half of the hood ← J8–J11 (right edge), left half ← J4–J7 (left edge),
   line to line. The two halves are in parallel. White strip: +12 V and W only.
4. 12 V: 2 × 16 AWG soldered into J1 (+12V, GND) at the back. Bus: XH 6 plug into J2 (side entry,
   opens to the back); the plug + cable bend needs ~13 mm behind the board.
5. The 8 wires run along the driver's back edge (in front of the back center standoff) to the
   3/8 in cable hole (x = L/2 − 18 mm, y = 140 mm, through the back top leg) and up, ~8 in long.
6. Black vinyl on the window top face under the driver (L/2 ± 1 in, y 13–127 mm).

### 8.4 Ribs, beam, eye bolts
1. Middle ribs on the L top legs at L/3 and 2L/3: M4 × 30 button heads through the rib, a 4.3 mm
   spacer stack (1/8 in spacer + 1 mm washer) and the plate, nyloc below. Snug only: do not crush
   the tube.
2. End ribs on the end caps, flush with the end face: hold them with the cap bolts (§8.6).
3. Rib-end edge bolts (all 4 ribs, both ends): M4 × 12 button head dropped into the open miter,
   down through the rib bottom wall, the top leg and the plate into an M4 × 12 standoff below. A
   2.5 mm hex key goes straight down through the miter.
4. Beam on the ribs: at each end an M4 × 30 socket head down through the beam (3/8 in access hole),
   the end rib, the tab and the plate, nyloc below. At the middle ribs the **M5 eye bolts** go
   through the beam, rib, a spacer stack and the plate, nyloc below. Plug the beam ends.

### 8.5 Control module
1. Print the shell, the tray and the caps (§5). Press 4 × M3 heat-set inserts into the tray brain
   posts. The panel posts take M3 × 8 self-tapping screws.
2. Shell: caps into the face holes from inside, light pipes into the LED windows, panel PCB onto
   its two posts. Every cap must click with a light press; shim the posts if not. Plug an 8-wire
   XH cable (28 AWG, ~8 in) into J1. XT60E-M into the back face (2 × M2.5 + nuts); solder 16 AWG
   leads (~6 in): + and −.
3. Tray: set it on the plate behind the beam, its step on the back top leg, the bushing into the
   cable hole; pull the driver wires up through it. Fuse holder into its cradle (a dab of silicone
   or a zip-tie).
4. Brain: flash it first (OTA after). Mount it parts down on the 4 posts (M3 × 6 pan heads). Bus
   XH 6 → **J4**.
5. Hold the shell behind the tray and wire: XT60 + → fuse in, fuse out → driver 12 V +, XT60 − →
   driver 0 V (16 AWG). Panel cable → brain J5; lay it in the ridge groove.
6. Lower the shell over the beam and the tray: face foot against the front top-leg edge, back face
   on the back leg. 2 × M4 × 25 flat heads down through the ridge and the beam, nylocs under the
   beam (reach in through the end-wall notches).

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
exposed between the L top legs (4.5 in wide, minus the module footprint 126 × 114 mm). Black top:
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
| Cable | Bushing in the back top leg, under the module; the 12 V cable enters the module through the XT60 (keep a drip loop, face it away from the water) |
| Buttons, LEDs | Printed caps and pipes in the sloped face, above the beam line: splash-resistant only |

Splash-resistant, not waterproof: do not hose or submerge.

---

## 11. Hanging or rim mount

| Method | How |
|---|---|
| **Hanging** | Two cables to the M5 eye bolts at the middle ribs (L/3, 2L/3). Load path: eye bolt → beam + rib → plate → VHB + bolts → side L. Hang 4–8 in above the water |
| **Rim** | The window rests on the tank frame; put clear bumper feet under the window at the four corners (the screw heads stand 2.2 mm proud) |

Module front toward you (buttons on its face), XT60 at the back.

---

## 12. Safety

* **No mains in the hood.** The supply stays outside, dry, above the spill line. **GFCI** outlet.
* **Inline fuse** in the control module per §2. Never bypass or upsize it beyond 1.25 × the load. The
  driver's 15 A SMD fuse is only a backup.
* Drip loops on the AC cord and the 12 V cable. Polarity check with a meter before power-on (the
  XT60 is keyed; check the pigtail anyway).
* Unplug before you remove the window. The plate top reaches ~40 °C at full power (~45 °C bare).

---

## 13. Checklist

- [ ] Side L at L − 1/4 in, caps 6.0 in notched 3/4 × 3/4 in, ribs 6.0 in with 45° miters, beam L
- [ ] All holes per the cut sheet; edge holes countersunk (not under the ribs); driver holes tapped M3; plate top black, VHB bands bare
- [ ] VHB on the top legs and tabs, plate pressed; edge flat heads + standoffs on; cable hole through the back leg + plate
- [ ] Strips at 0.844 / 2.281 / 3.719 / 5.156 in, runs per §2, fixed per `docs/LED_STRIPS.md`
- [ ] Driver on the pad, 4 × M3 × 4 from below, tips below the plate top; feeds line to line, halves in parallel
- [ ] 8 wires up through the cable hole; vinyl patch on the window
- [ ] Middle ribs with spacers, rib-end edge bolts in, end ribs flush, beam bolts and eye bolts in, beam ends plugged
- [ ] Module printed in PETG/ASA, inserts in, panel caps click, LEDs visible through the pipes
- [ ] Module shell bolted through the beam (2 × M4 + nylocs), fuse 5 / 2 / 2 A (48 / 24 / 18 in), XT60 polarity checked
- [ ] Brain flashed before mounting, parts down, antenna edge to the back
- [ ] Window on, all bottom screws snug
- [ ] App: strip types, order, LED counts; `powerBudgetW` per §9; RSSI checked
- [ ] 30 min at full load: plate top warm (< 45 °C), no hot smell

---

## 14. CAD files

| File | Content |
|---|---|
| `../cad/hood_rib.scad` | Hood model: `L_in` (18/24/48), `gap_in`, `min_end_in`, `plate_black`, `show_elec`, `show_box`, `view`; driver rev B `DRV_LX/LY/H/Y0/HOLES/PLUG`. Includes `topbox.scad` |
| `../cad/topbox.scad` | Control module: `TB_*` (shell, tray, profile: `TB_ZT` ridge, `TB_ZR` back height, `TB_SLOPE` face angle, `TB_R`/`TB_RR`/`TB_RB` rounds; front height follows from the panel), `PN_*` (panel rev D positions), `BR_*` (brain), `XT_*` / `FU` (power parts), `tb_view` |
| `../cad/render.py` | `python3 enclosure/cad/render.py rib` regenerates every image here, the STLs and the cut sheets (`rib-section`, `rib-center`, `rib-box`, `rib-stl`, `rib-cutsheet`, … for single views) |
| `../cad/out/cutsheet_rib{48,24,18}.svg/.dxf` | 1:1 cut sheets (mm) |
| `../cad/out/topbox_{shell,tray,caps}.stl` | Control module parts, print orientation |

Hood views: `assembled`, `exploded`, `section`, `center`, `endcap`, `top`, `bottom`, `elec`,
`cutsheet`, `cutparts`, `cuttext`, `cutdxf`. Box views (`tb_view`): `assembly`, `see`, `exploded`,
`inside`, `shell`, `tray`, `caps`, `print`. Every run prints `ECHO: "DIMS ..."` (heights, gaps, runs,
rib and bolt positions, direct-light %) and `ECHO: "MODULE ..."`. Example:

```sh
cd enclosure/cad
openscad -o out/cutsheet_rib36.svg -D 'L_in=36' -D 'view="cutsheet"' hood_rib.scad
openscad -o out/topbox_shell.stl -D 'tb_view="shell"' topbox.scad
```

Needs OpenSCAD 2021.01+, ImageMagick (`magick`) and `rsvg-convert`. PNG export needs an X display
(`render.py` uses `:0` when `DISPLAY` is unset).
