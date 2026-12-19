# Front panel (rev B)

4 buttons and 2 LEDs in one slim row, 88 × 22 mm, mounted behind a wall of the light hood (location: see the enclosure guide). Bare 2-layer PCB, hand-soldered. Cable 1:1 to brain J5.

Rev B: smaller board (was 84 × 30 mm), 13 mm plungers to reach through a 1/4 in wall, flat-top 2 × 5 mm rectangular LEDs instead of round 3 mm LEDs.

![top](../images/panel-3d-top.png)

| Ref | Part | Side |
|---|---|---|
| SW1–SW4 | 6 × 6 mm THT tactile switch, 13 mm plunger (POWER, MODE, UP, DOWN), x = 12 / 25 / 38 / 51 mm | Front |
| D1, D2 | 2 × 5 × 7 mm rectangular flat-top LED, green (STATUS) and blue (NET), x = 63 / 72 mm | Front |
| R1, R2 | 1 kΩ 1206 | Back |
| C1 | 100 nF 1206 | Back |
| J1 | JST XH 8-pin vertical header (B8B-XH-A), at (40, 17) mm | Back |
| H1, H2 | M3 mounting holes at (3.6, 7) and (84.4, 7) mm | |

The button/LED row is 7 mm below the top long edge.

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
