"""
AquaLight CONTROL (rev A): the brain (rev A.1) and the front panel (rev H) on one board, for the "flat" hood.

- ESP32-C3-WROOM-02U-N4: Wi-Fi + BLE through a U.FL connector and an external antenna, native USB
  (flash + console over USB-C). Same GPIO map as the brain: no firmware change.
- I2C bus master (2.2 k pull-ups) + BUS_OE_N (pull-up = all outputs off until the firmware is ready).
  One bus port (J4, JST XH 6 side entry) to the driver module.
- PCF8563 RTC with a CR1220 backup cell: keeps the schedule clock through power cuts without Wi-Fi.
- Power: 12 V from the bus (the driver module feeds +12V_BUS), polyfuse, AP63205 buck to 5 V, USB VBUS OR'd in,
  AMS1117 to 3.3 V.
- Front panel on the board: 4 SMD tact switches (POWER, MODE, UP, DOWN) and 2 0603 LEDs (STATUS green, NET blue).
  No panel connector.

Run:  python3 control_design.py   (writes ../control/*.kicad_sch)
"""
import os
from schgen import Design, Part
from parts import (R, C, LED, SS34, TP, FLAG, HOLE, conn, BUS, C0805, C1206, XH_RA, TS1187)

HDR_RA = "Connector_PinHeader_2.54mm:PinHeader_1x{n:02d}_P2.54mm_Horizontal"   # 2.5 mm tall, pins to the left edge

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "control")

d = Design("AquaLight Control", "A", "2026-12-23", "AquaLight aquarium lighting", project="aqualight-control")

# =====================================================================================
pw = d.sheet("Power", "power.kicad_sch", "12 V in (from the bus), 5 V buck, USB OR, 3.3 V LDO", paper="A3")
pw.block("12 V input from the bus (reverse-protection diode), polyfuse", [
    SS34("D2", "+12V_BUS", "VIN"),
    Part("F1", "Device:Polyfuse", "1.1A", "Fuse:Fuse_1812_4532Metric", {"1": "VIN", "2": "VIN_F"},
         mpn="mSMD110-16V (any 1812 PPTC, 1.1 A hold, >= 16 V)", Buy="LCSC C69691",
         desc="Hand-solder (no basic PPTC at JLC)"),
    C("C1", "10uF 50V", "VIN_F", "GND", C1206),
    FLAG("#FLG02", "+12V_BUS"), FLAG("#FLG03", "VIN_F"), FLAG("#FLG04", "GND"),
])
pw.block("5 V buck (2 A)", [
    Part("U1", "Regulator_Switching:AP63205WU", "AP63205WU", "",
         {"IN": "VIN_F", "EN": "VIN_F", "GND": "GND", "SW": "BUCK_SW", "BST": "BUCK_BST", "FB": "+5V_BUCK"},
         mpn="AP63205WU-7", mfr="Diodes Inc", Buy="LCSC C2071056",
         desc="Hand-solder (TSOT-23-6, 0.95 mm pitch; no basic buck at JLC)"),
    C("C2", "10uF 50V", "VIN_F", "GND", C1206), C("C3", "100nF", "BUCK_BST", "BUCK_SW"),
    Part("L1", "Device:L", "4.7uH", "Inductor_SMD:L_Sunlord_SWPA4030S", {"1": "BUCK_SW", "2": "+5V_BUCK"},
         mpn="SWPA4030S4R7MT (4x4 mm, 4.7 uH, >= 2 A)", mfr="Sunlord", Buy="LCSC C57269",
         desc="Hand-solder (no basic power inductor at JLC)"),
    C("C4", "22uF", "+5V_BUCK", "GND", C0805), C("C5", "22uF", "+5V_BUCK", "GND", C0805),
])
pw.block("5 V OR (buck or USB) + 3.3 V LDO", [
    SS34("D3", "+5V_BUCK", "+5V"), SS34("D4", "VBUS", "+5V", desc="USB powers the logic for flashing"),
    Part("U2", "Regulator_Linear:AMS1117-3.3", "AMS1117-3.3", "Package_TO_SOT_SMD:SOT-223-3_TabPin2",
         {"VI": "+5V", "VO": "+3V3", "GND": "GND"}, mpn="AMS1117-3.3", LCSC="C6186"),
    C("C6", "10uF", "+5V", "GND", C0805), C("C7", "22uF", "+3V3", "GND", C0805), C("C8", "100nF", "+3V3", "GND"),
    R("R1", "1k", "+3V3", "LED_PWR"), LED("D5", "LED_PWR", "GND"),
    FLAG("#FLG05", "+5V"),
])
pw.block("Test points + mounting", [
    TP("TP1", "VIN_F"), TP("TP2", "+5V"), TP("TP3", "+3V3"), TP("TP4", "GND"),
    *[HOLE(f"H{i}") for i in range(1, 5)],
])

# =====================================================================================
mcu = d.sheet("MCU", "mcu.kicad_sch", "ESP32-C3 module (U.FL antenna), USB-C, reset / boot, UART", paper="A4")
mcu.block("ESP32-C3-WROOM-02U-N4", [
    Part("U3", "RF_Module:ESP32-C3-WROOM-02U", "ESP32-C3-WROOM-02U-N4", "", {
        "3V3": "+3V3", "GND": "GND", "EN": "ESP_EN",
        "IO0": "BTN1", "IO1": "BTN2", "IO2": "I2C_SDA", "IO3": "BTN3", "IO4": "BTN4", "IO5": "LED_STATUS",
        "IO6": "LED_NET", "IO7": "BUS_OE_N", "IO8": "I2C_SCL", "IO9": "BOOT", "IO10": "RTC_INT_N",
        "IO18": "USB_DN", "IO19": "USB_DP", "IO20/RXD": "U0RXD", "IO21/TXD": "U0TXD"},
        mpn="ESP32-C3-WROOM-02U-N4", mfr="Espressif", LCSC="C2926676",
        desc="Wi-Fi + BLE 5, 4 MB flash, U.FL connector for an external 2.4 GHz antenna"),
    C("C9", "22uF", "+3V3", "GND", C0805), C("C10", "100nF", "+3V3", "GND"),
], note="External antenna on the U.FL connector (cable to the back of the enclosure).\nStraps: IO2 + IO8 high via the I2C pull-ups, IO9 = BOOT (pull-up + button).")
mcu.block("Reset + boot", [
    R("R2", "10k", "+3V3", "ESP_EN"), C("C11", "1uF", "ESP_EN", "GND"),
    Part("SW1", "Switch:SW_Push", "RESET", TS1187, {"1": "ESP_EN", "2": "GND"}, mpn="TS-1187A-B-A-B", LCSC="C318884"),
    R("R3", "10k", "+3V3", "BOOT"),
    Part("SW2", "Switch:SW_Push", "BOOT", TS1187, {"1": "BOOT", "2": "GND"}, mpn="TS-1187A-B-A-B", LCSC="C318884"),
])
mcu.block("USB-C (power + native USB serial/JTAG)", [
    Part("J2", "Connector:USB_C_Receptacle_USB2.0_16P", "USB-C", "Connector_USB:USB_C_Receptacle_HRO_TYPE-C-31-M-12",
         {"VBUS": "VBUS", "GND": "GND", "SHIELD": "GND", "CC1": "USB_CC1", "CC2": "USB_CC2",
          "D+": "USB_DP", "D-": "USB_DN", "SBU1": "NC", "SBU2": "NC"},
         mpn="TYPE-C-31-M-12", mfr="HRO", LCSC="C165948"),
    R("R4", "5.1k", "USB_CC1", "GND"), R("R5", "5.1k", "USB_CC2", "GND"),
    C("C12", "4.7uF", "VBUS", "GND"), FLAG("#FLG06", "VBUS"),
])
mcu.block("UART0 header (optional console)", [
    conn("J6", "UART", ["GND", "U0TXD", "U0RXD", "+3V3"], HDR_RA.format(n=4), lib="Connector:Conn_01x04_Pin",
         dnp=True, desc="1 GND, 2 TX, 3 RX, 4 3V3. Not fitted: optional right-angle header, hand-solder."),
])

# =====================================================================================
io = d.sheet("IO", "io.kicad_sch", "Driver bus, RTC, front panel (buttons + LEDs)", paper="A3")
io.block("Driver-module bus (one port, side entry)", [
    R("R6", "2.2k", "+3V3", "I2C_SDA"), R("R7", "2.2k", "+3V3", "I2C_SCL"),
    R("R8", "10k", "+3V3", "BUS_OE_N", desc="Outputs stay off until the firmware drives OE low"),
    BUS("J4", "BUS", fp=XH_RA.format(n=6), kind="JST XH 6-pin side entry, 6.1 mm tall", mpn="JST S6B-XH-A"),
], note="JST XH 6: 1 +12V_BUS, 2 GND, 3 SDA, 4 SCL, 5 OE_N, 6 GND. Up to 4 modules, ~2 m total cable at 100 kHz.")
io.block("RTC PCF8563 (0x51) + CR1220 backup", [
    Part("U4", "Timer_RTC:PCF8563T", "PCF8563T", "Package_SO:SOIC-8_3.9x4.9mm_P1.27mm", {
        "OSCI": "RTC_XI", "OSCO": "RTC_XO", "~{INT}": "RTC_INT_N", "VSS": "GND", "SDA": "I2C_SDA",
        "SCL": "I2C_SCL", "CLKO": "NC", "VDD": "RTC_VDD"}, mpn="PCF8563T/5,518", mfr="NXP", LCSC="C7440"),
    Part("Y1", "Device:Crystal", "32.768kHz", "Crystal:Crystal_SMD_3215-2Pin_3.2x1.5mm", {"1": "RTC_XI", "2": "RTC_XO"},
         mpn="Q13FC13500004 (12.5 pF)", LCSC="C32346"),
    C("C18", "22pF", "RTC_XI", "GND", desc="OSCI load: with the internal 25 pF on OSCO, gives the crystal's 12.5 pF"),
    Part("D6", "Diode:BAT54C", "BAT54C", "Package_TO_SOT_SMD:SOT-23", {"1": "+3V3", "2": "VBAT", "3": "RTC_VDD"},
         mpn="BAT54C,215", LCSC="C37704"),
    C("C13", "100nF", "RTC_VDD", "GND"), FLAG("#FLG07", "RTC_VDD"), R("R9", "10k", "+3V3", "RTC_INT_N"),
    Part("BT1", "Device:Battery_Cell", "CR1220", "Battery:BatteryHolder_Keystone_3000_1x12mm", {"+": "VBAT", "-": "GND"},
         mpn="Keystone 3000", Buy="LCSC C238097", desc="CR1220 holder (fit a CR1220 cell). Hand-solder."),
])
io.block("Front panel on the board: 4 buttons to GND, 2 LEDs (light pipes above them)", [
    *[Part(f"SW{3 + i}", "Switch:SW_Push", name, TS1187, {"1": f"BTN{i + 1}", "2": "GND"},
           mpn="TS-1187A-B-A-B", LCSC="C318884", desc=f"{name} button (BTN{i + 1})")
      for i, name in enumerate(["POWER", "MODE", "UP", "DOWN"])],
    *[R(f"R{10 + i}", "10k", "+3V3", f"BTN{i + 1}") for i in range(4)],
    *[C(f"C{14 + i}", "100nF", f"BTN{i + 1}", "GND") for i in range(4)],
    R("R14", "100R", "LED_STATUS", "LED_ST_A"),
    LED("D7", "LED_ST_A", "GND", color="GREEN", LCSC="", mpn="KT-0603G (0603 green)", Buy="LCSC C12624",
        desc="STATUS LED. Hand-solder (no basic green 0603 LED at JLC)."),
    R("R15", "100R", "LED_NET", "LED_NET_A"),
    LED("D8", "LED_NET_A", "GND", color="BLUE", LCSC="", mpn="KT-0603B (0603 blue)", Buy="LCSC C2288",
        desc="NET LED. Hand-solder (no basic blue 0603 LED at JLC)."),
], note="Button pull-ups + 100 nF debounce as on the brain. 100 R LED resistors: green / blue LEDs (Vf about 2.8 V)\nget about 4 mA from a 3.3 V GPIO.")

d.write(OUT)
print("schematic ->", os.path.abspath(OUT))
