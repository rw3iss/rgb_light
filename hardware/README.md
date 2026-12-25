# AquaLight hardware (rev A)

Four boards, all KiCad 10, generated from Python scripts in [`tools/`](tools/).

| Board | Folder | Size | What | Build |
|---|---|---|---|---|
| **Driver module** | [`driver/`](driver/README.md) | 128.4 × 46 mm (rev E, flat: 6.1 mm max; JST PH strip sockets on the strip lanes) | 16 PWM channels = 4 strips × R, G, B, W. PCA9685 + 16 × AO3400A + LM75B. Mounts component side down under the LED plate; JST PH strip sockets on both long edges (left / right hood half, in parallel); 12 V in on 16 AWG holes, 15 A SMD backup fuse (10 A ATM fuse inline in the top box) | JLCPCB SMT (all SMD) + hand-solder PH / XH sockets, wires |
| **Driver module rev F** (15 V) | [`driver15/`](driver15/README.md) | 128.4 × 46 mm, same outline / holes / sockets as rev E | Rev E + 9–20 V input (15 V nominal, 12 V works) and a TPS55289 buck-boost that makes the strip rail 12.0–13.5 V under firmware control; INA226 input and strip monitors; HT7533 3.3 V. Module index 0–1 only. Rev E stays the 12 V design | JLCPCB SMT (all SMD) + hand-solder PH / XH sockets, wires |
| **Brain** | [`brain/`](brain/README.md) | 64 × 58 mm | ESP32-C3 (Wi-Fi + BLE), RTC with coin cell, bus master for up to 4 driver modules, panel connector | JLCPCB SMT + hand-solder connectors |
| **Control** (rev A, flat hood) | [`control/`](control/README.md) | 56 × 76 mm | Brain + front panel on one board for the "flat" hood: ESP32-C3-WROOM-02U (U.FL, external antenna), RTC, one side-entry bus port (J4), 4 SMD buttons + STATUS / NET LEDs at the front edge under light pipes. All parts on top, mounted F side up. **Not ordered** (needs the owner's approval) | JLCPCB SMT (all SMD) + hand-solder J4 |
| **Front panel** | [`panel/`](panel/README.md) | 50 × 22 mm (rev H) | 4 buttons in two spread staggered pairs (POWER + MODE, DOWN + UP), STATUS / NET LED between the buttons of each pair; J1 on the back above the buttons; behind the rib-hood control module face. Rev D (106 × 14 mm, git `29228b5`) fits the older wood / minimal hoods | Bare PCB, all hand-soldered |

![driver](images/driver-3d-iso.png)

| Brain | Panel |
|---|---|
| ![brain](images/brain-3d-iso.png) | ![panel](images/panel-3d-iso.png) |

| Control (flat hood: brain + panel on one board) |
|---|
| ![control](images/control-3d-iso.png) |

## System wiring

```
 12 V PSU ──► DC jack ─► switch ─► inline 10 A ATM fuse (top box) ─► DRIVER J1 (12V IN, F1 15 A backup)
                                                              │
     strips (front → back)                                    │  STRIP A  +12V R G B W  ── White   (uses + and W)
     White, RGB, RGBW front, RGBW back                        │  STRIP B  +12V R G B W  ── RGB     (uses + R G B)
     (left half → J4–J7, right half → J8–J11, in parallel)    │  STRIP C  +12V R G B W  ── RGBW front
                                                              │  STRIP D  +12V R G B W  ── RGBW back
                                                              │
   DRIVER J2 (BUS IN) ◄── JST XH 6, 1:1 ──► BRAIN J3/J4 (BUS) │  +12V_BUS powers the brain (no second supply)
   DRIVER J3 (BUS OUT) ──► next driver module (0x41..0x43)    │
   BRAIN J5 (PANEL) ◄── JST XH 8, 1:1 ──► PANEL J1
   BRAIN USB-C: flashing / serial console (also powers the logic, not the LEDs)
```

Flat hood: the **control** board replaces brain + panel. DRIVER J2 (BUS IN) ◄── JST XH 6, 1:1 ──► CONTROL J4 (BUS);
there is no panel cable (the buttons and LEDs are on the control board).

All four strip groups are identical and universal (5 holes: +12 V, R, G, B, W). Any strip type goes on any
group; the firmware's strip config says which channels a strip uses. A white-only strip uses **+12 V and W**
(2 wires in the same group, no adapter). Each group exists on both long edges of the driver (J4–J7 left hood
half, J8–J11 right hood half), wired in parallel. The mounting order in the hood (front → back) is a separate
`position` setting in the app, so a strip can be moved without rewiring.

Pin maps, I2C addresses and the bus pinout: [`../docs/PINMAP.md`](../docs/PINMAP.md).
Loads, limits and how to scale up or down: [`../docs/LOADS_AND_SCALING.md`](../docs/LOADS_AND_SCALING.md).

## Design results

| Board | ERC | DRC | Routing |
|---|---|---|---|
| Driver | 0 errors, 0 warnings | 0 errors, 0 warnings, 0 unconnected, schematic parity OK | Freerouting 2.6 (logic, bus) + hand-routed channel tracks, +12 V fences + power pours |
| Driver rev F | 0 / 0 | 0 / 0 / 0 | Same as rev E + hand-placed regulator copper (zones), net-tie Kelvin taps |
| Brain | 0 / 0 | 0 / 0 / 0 | Freerouting 2.6, GND pours both sides, antenna keep-out |
| Panel | 0 / 0 | 0 / 0 / 0 | Freerouting 2.6 |
| Control | 0 / 0 | 0 / 0 / 0 | Freerouting 2.6, GND pours both sides |

Reports: `*/erc-report.txt`, `*/drc-report.txt`. Rules: JLCPCB 2-layer standard (0.15 mm min track/space,
0.3 mm min drill; the ESP32 module's 0.2 mm thermal vias are opened to 0.3 mm).

## Cost estimate (2026-12, JLCPCB, 2 assembled boards each, before shipping)

| Item | Approx. |
|---|---|
| Driver rev E: 5 PCBs + economic SMT for 2 (2 fee parts: PCA9685, LM75B); 5 assembled ≈ $47 | $30–40 |
| Brain: 5 PCBs + economic SMT for 2 (2 fee parts: ESP32-C3 module, USB-C; buck, inductor, polyfuse, CR1220 holder hand-soldered) | $30–40 |
| Panel: 5 bare PCBs | $5–8 |
| Control (flat hood, replaces brain + panel): 5 PCBs + economic SMT for 2 (2 fee parts: ESP32-C3-WROOM-02U, USB-C); 5 assembled ≈ $45. Not ordered | $30–40 |
| Hand-solder parts per set (driver SMD fuse + 4 bulk caps, inline ATM fuse holder + fuse, XH connectors, buttons, LEDs, CR1220 + holder, brain buck + inductor + polyfuse) | $10–14 |
| 12 V supply, one per hood (all 4 strips): 48 in hood = 3.4 A / 40 W (1 LED / in strips) → 12 V 5 A (Mean Well GST60A12 or LRS-75-12); 18–24 in hood = 1.0–1.7 A → 12 V 3 A brick | $15–30 |

Parts cost per assembled board is low (driver ≈ $7, brain ≈ $7); setup and extended-part fees dominate at
quantity 2. Ordering more boards spreads those fees.

## Ordering (JLCPCB) — summary

Flat hood order (driver rev E + CONTROL rev A, 5 assembled each), settings, preview checks, costs and the LCSC hand-solder cart: [ORDER.md](ORDER.md), [lcsc-cart-5sets.csv](lcsc-cart-5sets.csv). ORDER.md also has the **driver rev F (15 V) option** (replaces rev E in the cart).

Per board folder (`driver/`, `brain/`, `control/`): upload `fab/<board>-gerbers.zip` (2 layers, 1.6 mm, 1 oz,
HASL lead-free, any color) → enable **PCB Assembly**, Economic, **top side** → upload
`fab/<board>-bom-jlcpcb.csv` and `fab/<board>-cpl-jlcpcb.csv` → check every part matched and
**check rotations in the placement preview** (transistors, regulators, ICs, USB-C, ESP32) → order.
The CPL files are fitted part by part to JLC's own footprints (`tools/jlc_fit.py` fetches the EasyEDA footprint for each
LCSC code and matches pads by pin name or number; result per part in `<board>/cpl-check.txt`). The KiBot rotation table
in `pcblib.py` is only a fallback when the lookup fails. `python3 tools/jlc_rotcheck.py` (KiCad Python) prints the fit
next to the table. The preview is the final check.
Silkscreen: `tidy_silk()` moves references off pads and other silkscreen (DRC silk checks are on and at 0); references
with no free space are hidden and shown in `fab/<board>-assembly-top.pdf`.
Then hand-solder the parts in `fab/<board>-hand-solder.csv`. The panel is a bare PCB (gerbers only).
The bottom silkscreen (top silkscreen on the control board) has `JLCJLCJLCJLC` where JLCPCB may print its order number.

**Do not order until you have reviewed the boards in KiCad.** Ordering costs money. The control board is not ordered yet: it needs the owner's approval.

## Regenerating

```
cd hardware/tools
python3 driver_design.py && ./export_sch.sh driver aqualight-driver     # schematic, ERC, PDF, netlist, BOM
/usr/bin/python3 build_driver.py --fab                                    # place, pour, autoroute, finish, DRC, fab, renders
python3 driver15_design.py && ./export_sch.sh driver15 aqualight-driver15   # driver rev F (15 V)
/usr/bin/python3 build_driver15.py --fab
python3 brain_design.py  && ./export_sch.sh brain aqualight-brain
/usr/bin/python3 build_brain.py --fab
python3 panel_design.py  && ./export_sch.sh panel aqualight-panel
/usr/bin/python3 build_panel.py --fab
python3 control_design.py && ./export_sch.sh control aqualight-control
/usr/bin/python3 build_control.py --fab
```

- `build_*.py` flags: `--no-route` (placement + DSN only), `--finish-only` (re-import `tools/routing/*.ses`
  into a freshly built board), `--fab` (gerbers, drill, JLCPCB BOM/CPL, hand-solder list, renders into `images/`).
- Freerouting 2.6 runs from `~/.local/bin/freerouting-2.6.0.jar` with Java 25 (`pcblib.py`: `FREEROUTING`, `JAVA`).
- Autoroute results differ between runs; the `.dsn`/`.ses` used for the committed boards are in `tools/routing/`.
- **The KiCad files are the source of truth after generation.** Re-running the scripts overwrites manual edits.
- Part lookups: `python3 tools/jlc.py "keyword"` queries the JLCPCB parts library (LCSC code, basic/extended/preferred, stock).
- Part policy: basic or JLC "preferred" parts first (no loading fee). Fee parts only when no basic part is suitable and
  the pitch is too fine to hand-solder (≤ 0.65 mm, modules, USB-C). Flat-hood boards (driver rev E, CONTROL): JLC also
  fits the SMD fee parts (≈ $3 each per board design per order); only through-hole parts (they would need Standard
  assembly) go in the hand-solder list: leave the `LCSC` field empty and set `Buy` (e.g. `Buy="LCSC C157923"`).

### Script notes (KiCad 10 pcbnew API)

- `pcblib.load()` calls `GetDrawings()` right after `LoadBoard`.
- The SES import runs in a child Python process; after `ImportSpecctraSES`, a second `LoadBoard` in the same
  process returned untyped footprint proxies.
- Collect pad lists **before** any `board.Remove()`; afterwards SWIG also hands back untyped proxies.
- Local net names come back as `/Sheet/NET`; `Board.net("NET")` resolves short names.
