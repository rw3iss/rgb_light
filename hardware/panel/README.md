# Front panel (rev D)

4 buttons and 2 LEDs in one slim row, 106 × 14 mm, mounted behind the sloped front face of the control box on top of the hood
(location: see the enclosure guide). Bare 2-layer PCB, hand-soldered. Cable 1:1 to brain J5.

Rev D: symmetric about the center line (x = 53 mm). One LED at each end, the 4 buttons (POWER, MODE, UP, DOWN) on a 9 mm pitch
in the middle, mounting holes at both ends. The switches are turned 90° so the legs fit the 14 mm height and the 9 mm pitch.
J1 stays on the back, in the gap between SW4 and D2 (the XH body must not cover THT legs, so it cannot sit under the buttons).
Same circuit and J1 pinout as rev C (no firmware change). Rev C had the buttons at x = 12–51 mm and both LEDs at x = 63 / 72 mm.

Rev C: 14 mm tall (was 88 × 22 mm in rev B) for a 1 in hood wall. Rev B: 13 mm plungers, flat-top 2 × 5 mm rectangular LEDs.

![top](../images/panel-3d-top.png)

All positions in mm from the left edge (x) and the top long edge (y), seen from the front. Row center line y = 7.

| Ref | Part | Position (x, y) | Side |
|---|---|---|---|
| SW1–SW4 | 6 × 6 mm THT tactile switch, 13 mm tall Ø3.5 mm round plunger (POWER, MODE, UP, DOWN), turned 90° | x = 39.5 / 48.5 / 57.5 / 66.5, y = 7 (9 mm pitch) | Front |
| D1, D2 | 2 × 5 × 7 mm rectangular flat-top LED (5 mm wide, 2 mm tall face), green (STATUS) and blue (NET), cathodes face inward | (10, 7) and (96, 7) | Front |
| R1, R2 | 1 kΩ 1206, behind D1 / D2 | (10, 11.8) and (96, 11.8) | Back |
| C1 | 100 nF 1206 | (24.2, 7) | Back |
| J1 | JST XH 8-pin vertical header (B8B-XH-A), pin row center | (81.8, 7.5), body x ≈ 70.6–93.0 | Back |
| H1, H2 | M3 mounting holes, Ø3.2 mm | (3, 7) and (103, 7) | |

Webs (front-face holes): LED body edge to the M3 hole edge 2.9 mm (2.0 mm to a 5 mm OD standoff); switch body to switch body 3 mm.
Silk on the back: "AQUALIGHT PANEL rev D - TO BRAIN J5".

Pull-ups and debounce capacitors are on the brain. Use a 1:1 JST XH 8 cable (≤ 1 m).
The enclosure guide ([`../../enclosure/README.md`](../../enclosure/README.md)) shows the button holes and seals.

## Controls

| Button | Short press | Long press (1.5 s) |
|---|---|---|
| POWER | lights on / off (fade) | all off + mode off |
| MODE | Schedule → Scene 1 … Scene N → Schedule | effects on / off |
| UP / DOWN | master brightness ±10 % (hold = ±2 % steps) | — |
| MODE + UP / DOWN | effects level ±10 % | |
| UP + DOWN (3 s) | identify (strips blink) | |

STATUS LED: on = running, slow blink = clock not set, fast blink = thermal limit or no driver module.
NET LED: on = Wi-Fi connected, blink = setup access point, off = no Wi-Fi.

The app always wins when you use it: any change sent from the app or a published schedule overrides the panel
(the latest action wins).

## Order

Upload `fab/aqualight-panel-gerbers.zip` (2 layers, 1.6 mm, any color). No assembly. Parts list:
`fab/aqualight-panel-hand-solder.csv`.
