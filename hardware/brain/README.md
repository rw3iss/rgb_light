# Brain (rev A)

ESP32-C3 controller: Wi-Fi + BLE, schedule clock, I2C master for up to 4 driver modules, front-panel input.

![top](../images/brain-3d-top.png)

**Why ESP32-C3 instead of an STM32:** the job needs Wi-Fi + BLE, NTP, a web API and flash storage for
schedules. An STM32 would need a separate radio module and a second firmware. The ESP32-C3 module has all of it,
native USB (no USB-UART chip), 4 MB flash, and costs ~$3.

| Block | Parts | Notes |
|---|---|---|
| 12 V input | J1 3.5 mm 2-pin terminal **or** the bus +12V_BUS (from any driver module), D1/D2 SS34 OR, F1 1.1 A polyfuse | Normally powered from the bus: one supply for the whole hood. |
| 5 V | U1 AP63205WU buck (2 A) + L1 4.7 µH | |
| USB | J2 USB-C (5.1 k CC pull-downs), VBUS OR'd by D4 | USB runs the logic for flashing; it does not power the LEDs. |
| 3.3 V | U2 AMS1117-3.3 | ESP32 peaks ~350 mA. |
| MCU | U3 ESP32-C3-WROOM-02-N4, RESET (SW1) + BOOT (SW2) | PCB antenna on the top edge, copper keep-out under it. |
| RTC | U4 PCF8563T (0x51), Y1 32.768 kHz, D6 BAT54C OR, BT1 CR1220 holder | Keeps time through power cuts with no Wi-Fi. |
| Bus | J3, J4 (JST XH 6, parallel), 2.2 k I2C pull-ups, BUS_OE_N 10 k pull-up | OE pull-up keeps every strip off until the firmware is ready. |
| Panel | J5 (JST XH 8): 3V3, GND, BTN1–4, LED_STATUS, LED_NET; 10 k + 100 nF per button | On-board LEDs D7 (status) and D8 (net) mirror the panel LEDs. |
| Debug | J6 1×4 header: GND, TX, RX, 3V3 (optional) | Console normally runs over USB. |

GPIO map: [`../../docs/PINMAP.md`](../../docs/PINMAP.md).

## Order at JLCPCB

1. `fab/aqualight-brain-gerbers.zip`: 2 layers, 1.6 mm, 1 oz, HASL lead-free.
2. PCB Assembly: Economic, top side, qty 2. BOM `fab/aqualight-brain-bom-jlcpcb.csv`, CPL `fab/aqualight-brain-cpl-jlcpcb.csv`.
3. 24 BOM lines, 51 SMD parts. Extended parts: ESP32-C3-WROOM-02-N4 (C2934560), PCF8563T (C7440), AP63205WU (C2071056),
   inductor (C57269), USB-C (C165948), polyfuse (C69691), BAT54C (C37704), crystal (C97604), CR1220 holder (C238097).
4. Check rotations of U1–U4, J2, D1–D6, BT1 in the placement preview. Make sure the ESP32 antenna faces the board edge.
5. Hand-solder: J1 (3.5 mm 2-pin terminal, optional), J3/J4 (JST XH 6), J5 (JST XH 8), J6 (1×4 pin header, optional).
6. Fit a CR1220 cell.

## Files

`aqualight-brain.*` (KiCad source of truth), `aqualight-brain.pdf`, `aqualight-brain-bom.csv`, `erc-report.txt`, `drc-report.txt`, `fab/`.
