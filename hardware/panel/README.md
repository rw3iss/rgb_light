# Front panel (rev A)

4 buttons and 2 LEDs for the top of the light hood. Bare 2-layer PCB, hand-soldered. Cable 1:1 to brain J5.

![top](../images/panel-3d-top.png)

| Ref | Part | Side |
|---|---|---|
| SW1–SW4 | 6 × 6 mm THT tactile switch, 9.5 mm tall (POWER, MODE, UP, DOWN) | Front |
| D1, D2 | 3 mm LED, green (STATUS) and blue (NET) | Front |
| R1, R2 | 1 kΩ 1206 | Back |
| C1 | 100 nF 1206 | Back |
| J1 | JST XH 8-pin vertical header (B8B-XH-A) | Back |
| H1, H2 | M3 mounting holes, 76 mm apart | |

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
