# Brain pin map and bus (rev A)

MCU: **ESP32-C3-WROOM-02-N4** (RISC-V 160 MHz, 4 MB flash, Wi-Fi 4 + BLE 5, native USB-Serial/JTAG).
The control board (flat hood, `hardware/control/`) uses the **ESP32-C3-WROOM-02U-N4** (U.FL, external antenna) with the
same GPIO map; its buttons and LEDs are on the board (no panel cable).

| GPIO | Net | Notes |
|---|---|---|
| 2 | I2C_SDA | 2.2 kΩ pull-up to 3V3 (also keeps the GPIO2 strap high) |
| 8 | I2C_SCL | 2.2 kΩ pull-up to 3V3 (also keeps the GPIO8 strap high) |
| 7 | BUS_OE_N | PCA9685 /OE on every driver module. 10 kΩ pull-up: outputs **off** until firmware drives it low |
| 0 | BTN1 (POWER) | Active low, 10 kΩ pull-up + 100 nF |
| 1 | BTN2 (MODE) | Active low, 10 kΩ pull-up + 100 nF |
| 3 | BTN3 (UP) | Active low, 10 kΩ pull-up + 100 nF |
| 4 | BTN4 (DOWN) | Active low, 10 kΩ pull-up + 100 nF |
| 5 | LED_STATUS | Active high, 1 kΩ (on brain + panel); control board: 100 Ω, green LED |
| 6 | LED_NET | Active high, 1 kΩ (on brain + panel); control board: 100 Ω, blue LED |
| 10 | RTC_INT_N | PCF8563 /INT (open drain, 10 kΩ pull-up) |
| 9 | BOOT | Boot button (strap). After boot: extra user button (hold 5 s = Wi-Fi setup AP) |
| 18 / 19 | USB D− / D+ | USB-C, flashing + serial console |
| 20 / 21 | U0RXD / U0TXD | 4-pin debug header |

## I2C devices

| Address | Device | Where |
|---|---|---|
| 0x40–0x43 | PCA9685 16-ch 12-bit PWM | Driver module 0–3 (solder jumpers JP1/JP2 = A0/A1) |
| 0x48–0x4B | LM75B temperature sensor | Driver module 0–3 (same jumpers) |
| 0x51 | PCF8563 RTC | Brain / control board (CR1220 backup cell) |
| 0x70 | PCA9685 ALL CALL | Not used — firmware disables ALLCALL in MODE1 |

### Driver rev F (15 V input, `hardware/driver15/`)

Rev F supports module index i = 0 (JP1 open) and 1 (JP1 bridged) only; do not bridge JP2.

| Address | Device | Pins |
|---|---|---|
| 0x40 + i | PCA9685 | as rev E |
| 0x44 + i | INA226 INA_OUT (strip current, RS2 5 mΩ; VBUS = +VLED) | A1 = VS, A0 = ADDR0 |
| 0x48 + i | LM75B | as rev E |
| 0x4C + i | INA226 INA_IN (regulator input current, RS1 5 mΩ; VBUS = +VIN) | A1 = SCL, A0 = ADDR0 |
| 0x75 − i | TPS55289 buck-boost (strip rail +VLED 12.0–13.5 V) | MODE = ADDR0: low = 0x75, high = 0x74 |

Register settings: [`hardware/driver15/README.md`](../hardware/driver15/README.md).

## Bus cable (brain ⇄ driver modules)

JST XH 6-pin, daisy-chained (each driver module has IN and OUT, wired 1:1):

| Pin | Signal |
|---|---|
| 1 | +12V_BUS (driver modules feed this through a Schottky diode; the brain may run from it). Rev F drivers put their input voltage here (up to 20 V); the CONTROL board takes up to 24 V |
| 2 | GND |
| 3 | SDA |
| 4 | SCL |
| 5 | BUS_OE_N |
| 6 | GND |

## Front panel cable (brain J5 ⇄ panel)

JST XH 8-pin: 1 +3V3, 2 GND, 3 BTN1, 4 BTN2, 5 BTN3, 6 BTN4, 7 LED_STATUS, 8 LED_NET.
The control board has no panel cable: SW3–SW6 and D7 / D8 are on the board.

## Driver module strip connectors

4 strip groups (A–D), one JST PH 5-pin side-entry socket (S5B-PH-K-S) per group on both long edges of the driver
(rev D; rev E puts each pair on its strip lane): J4–J7 (left hood half) and J8–J11 (right hood half), the two sets in parallel. Left sockets: pin 1 = +12 V
(common anode), pins 2–5 = R, G, B, W. Right sockets are turned 180° on the board: pin 1 = W, 2 = B, 3 = G, 4 = R,
5 = +12 V (same physical order on both edges). R, G, B, W = low-side MOSFET outputs = PCA9685 outputs 4k+0 … 4k+3.
Rev B/C had 20 AWG solder holes at 3.5 mm pitch. Rev A had 4 × 5-pin 3.5 mm screw terminals J4–J7,
same pinout. PCA9685 setup: MODE1 = AI | SLEEP off,
ALLCALL off; MODE2 = OUTDRV (totem pole), OUTNE = 00 (outputs low when /OE high); prescale for `pwmHz`.
