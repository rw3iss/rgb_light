# Front panel (rev H)

4 buttons and 2 LEDs, 50 × 22 mm, mounted behind the sloped face of the control module on top of the hood
(location: see the enclosure guide, [`../../enclosure/rib/README.md`](../../enclosure/rib/README.md) §5). Bare 2-layer PCB,
hand-soldered. Cable 1:1 to brain J5.

Rev H (spread face): two staggered button pairs, POWER (high, outer) + MODE (low, inner) on the left, DOWN (low, inner) +
UP (high, outer) on the right; 10.7 mm apart across in a pair, 2.2 mm step, inner buttons 15 mm apart. The STATUS / NET
LEDs sit between the buttons of each pair, above them. Mounting holes at the top corners; J1 on the back **above** the
buttons. Same circuit and J1 pinout as rev D–G (no firmware change). Rev G had the LEDs in the lower corners and the pairs
12 mm apart; rev F was 62 × 23 mm with one even row; rev E 59 × 23 mm with the LEDs stacked at the left; rev D 106 × 14 mm.

Rev C: 14 mm tall (was 88 × 22 mm in rev B) for a 1 in hood wall. Rev B: 13 mm plungers, flat-top 2 × 5 mm rectangular LEDs.

![top](../images/panel-3d-top.png)

All positions in mm from the left edge (x) and the top long edge (y), seen from the front. Base line (enclosure
reference) y = 14.6. Layout drawing: [`../../enclosure/rib/images/panel_layout_mock.png`](../../enclosure/rib/images/panel_layout_mock.png).

| Ref | Part | Position (x, y) | Side |
|---|---|---|---|
| SW1–SW4 | 6 × 6 mm THT tactile switch, 13 mm tall Ø3.5 mm round plunger, turned 90° | SW1 POWER (6.8, 14.5), SW2 MODE (17.5, 16.7), SW4 DOWN (32.5, 16.7), SW3 UP (43.2, 14.5) | Front |
| D1, D2 | 2 × 5 × 7 mm rectangular flat-top LED (5 mm wide, 2 mm tall face), green (STATUS) and blue (NET) | (13.5, 10.5) and (36.5, 10.5): between the buttons of each pair, 4.1 mm above the base line (the module's face windows and light pipes are 0.375 mm further out and 0.5 mm lower, at ±11.875 from the center; the windows stay on the LED face) | Front |
| R1, R2 | 1 kΩ 1206 | (9.5, 7.4) and (40.5, 7.4), outside each LED | Back |
| C1 | 100 nF 1206 | (41.3, 3.4) | Back |
| J1 | JST XH 8-pin vertical header (B8B-XH-A), pin row center | (25, 4.5), body x ≈ 13.8–36.2 | Back |
| H1, H2 | M3 mounting holes, Ø3.2 mm | (3, 3) and (47, 3) | |

Silk: STATUS / NET above the LEDs (front); "AQUALIGHT / PANEL rev H / TO BRAIN J5" between the inner switches (back).
ERC 0, DRC 0 (`erc-report.txt`, `drc-report.txt`).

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
LED brightness is a setting (app: tank page → Hardware → Panel LEDs; `DeviceConfig.panelLeds`): always on (default),
on only for a few seconds after a button press, dimmed at night, or off. See `docs/PROTOCOL.md` "Panel LEDs".

The app always wins when you use it: any change sent from the app or a published schedule overrides the panel
(the latest action wins).

## Order

Upload `fab/aqualight-panel-gerbers.zip` (2 layers, 1.6 mm, any color). No assembly. Parts list:
`fab/aqualight-panel-hand-solder.csv`.
