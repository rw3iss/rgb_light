# Front panel (rev E)

4 buttons and 2 LEDs, 59 × 23 mm, mounted behind the sloped face of the control module on top of the hood
(location: see the enclosure guide, [`../../enclosure/rib/README.md`](../../enclosure/rib/README.md) §5). Bare 2-layer PCB,
hand-soldered. Cable 1:1 to brain J5.

Rev E (narrow control module): the 2 LEDs are stacked in one column at the left (STATUS above NET), then the 4 buttons
(POWER, MODE, UP, DOWN) on a 9 mm pitch, mounting holes at both ends on the row line. The board is taller: J1 sits on the
back **above** the buttons, in a strip with no THT legs, so it adds no width (rev D needed 22 mm of width for J1).
Same circuit and J1 pinout as rev D (no firmware change). Rev D was 106 × 14 mm with one LED at each end.

Rev D: symmetric 106 × 14 mm. Rev C: 14 mm tall (was 88 × 22 mm in rev B) for a 1 in hood wall. Rev B: 13 mm plungers,
flat-top 2 × 5 mm rectangular LEDs.

![top](../images/panel-3d-top.png)

All positions in mm from the left edge (x) and the top long edge (y), seen from the front. Button row / hole line y = 16.

| Ref | Part | Position (x, y) | Side |
|---|---|---|---|
| SW1–SW4 | 6 × 6 mm THT tactile switch, 13 mm tall Ø3.5 mm round plunger (POWER, MODE, UP, DOWN), turned 90° | x = 21 / 30 / 39 / 48, y = 16 (9 mm pitch) | Front |
| D1, D2 | 2 × 5 × 7 mm rectangular flat-top LED (5 mm wide, 2 mm tall face), green (STATUS) and blue (NET) | (10, 13) and (10, 19) | Front |
| R1, R2 | 1 kΩ 1206, vertical, between the LED column and SW1 | (15, 13) and (15, 19) | Back |
| C1 | 100 nF 1206 | (48, 4.5) | Back |
| J1 | JST XH 8-pin vertical header (B8B-XH-A), pin row center | (29, 4.5), body x ≈ 17.8–40.2 | Back |
| H1, H2 | M3 mounting holes, Ø3.2 mm | (3, 16) and (56, 16) | |

Webs: LED body edge to a 5 mm standoff 2.0 mm; SW4 body to the H2 standoff 2.5 mm; switch body to switch body 3 mm.
Silk on the back: "AQUALIGHT PANEL rev E - TO BRAIN J5". ERC 0, DRC 0 (`erc-report.txt`, `drc-report.txt`).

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
