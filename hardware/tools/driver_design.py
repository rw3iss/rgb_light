"""
AquaLight DRIVER module (rev A): 16 low-side PWM channels for 4 LED strips (R, G, B, W each).

PCA9685 (I2C 0x40-0x43, 12-bit, ~1.5 kHz) drives 16 AO3400A MOSFETs. LM75B (0x48-0x4B) watches
the MOSFET area for thermal derating. 12 V in through a replaceable mini blade fuse; TVS crowbar.
The bus connectors (IN/OUT, daisy chain) carry I2C, /OE and a diode-fed +12V_BUS for the brain.

Run:  python3 driver_design.py   (writes ../driver/*.kicad_sch)
"""
import os
from schgen import Design, Part
from parts import (R, C, LED, NFET, SS14, TP, FLAG, HOLE, conn, BUS, C0805, C1206, SMB, TB35, TB508_2)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "driver")

d = Design("AquaLight Driver Module", "A", "2026-12-18", "AquaLight aquarium lighting", project="aqualight-driver")

# =====================================================================================
pw = d.sheet("Power", "power.kicad_sch", "12 V input, fuse, TVS, 3.3 V logic supply, bus 12 V feed", paper="A4")
pw.block("12 V input (external 12 V supply, up to 10 A)", [
    conn("J1", "12V IN", ["+12V_IN", "GND"], TB508_2, lib="Connector:Screw_Terminal_01x02",
         desc="12 V supply: 1 = +12 V, 2 = GND. 5.08 mm screw terminal, 16 AWG. Hand-solder."),
    Part("F1", "Device:Fuse", "10A ATM", "Fuse:Fuseholder_Blade_Mini_Keystone_3568", {"1": "+12V_IN", "2": "+12V"},
         mpn="Keystone 3568 + ATM mini blade fuse", desc="Mini blade fuse holder. Fuse = 1.25 x max load (10 A for 4 x 48 in). Hand-solder."),
    Part("D1", "Device:D_TVS", "SMBJ15A", SMB, {"1": "+12V", "2": "GND"}, mpn="SMBJ15A", LCSC="C19077569",
         desc="Clamps spikes; on reverse polarity it conducts and blows F1."),
    Part("C1", "Device:C_Polarized", "470uF 25V", "Capacitor_THT:CP_Radial_D10.0mm_P5.00mm", {"1": "+12V", "2": "GND"},
         desc="Bulk cap for the PWM edges, low-ESR 105 C. Hand-solder."),
    C("C2", "10uF 50V", "+12V", "GND", C1206), C("C3", "10uF 50V", "+12V", "GND", C1206),
    FLAG("#FLG01", "+12V"), FLAG("#FLG02", "GND"), FLAG("#FLG03", "+12V_IN"),
])
pw.block("3.3 V logic (PCA9685 + LM75B, ~15 mA)", [
    SS14("D2", "+12V", "+12V_LOGIC", desc="Reverse protection for the logic supply"),
    Part("U2", "Regulator_Linear:AMS1117-3.3", "AMS1117-3.3", "Package_TO_SOT_SMD:SOT-223-3_TabPin2",
         {"VI": "+12V_LOGIC", "VO": "+3V3", "GND": "GND"}, mpn="AMS1117-3.3", LCSC="C6186"),
    C("C4", "10uF 50V", "+12V_LOGIC", "GND", C1206), C("C5", "22uF", "+3V3", "GND", C0805),
    R("R1", "1k", "+3V3", "LED_PWR"), LED("D3", "LED_PWR", "GND"),
    FLAG("#FLG04", "+12V_LOGIC"),
])
pw.block("Bus 12 V feed (powers the brain, diode-OR'd with other modules)", [
    SS14("D4", "+12V", "+12V_BUS"),
    FLAG("#FLG05", "+12V_BUS"),
])
pw.block("Test points + mounting", [
    TP("TP1", "+12V"), TP("TP2", "+3V3"), TP("TP3", "GND"), TP("TP4", "I2C_SDA"), TP("TP5", "I2C_SCL"),
    *[HOLE(f"H{i}") for i in range(1, 5)],
])

# =====================================================================================
lg = d.sheet("Logic", "logic.kicad_sch", "PCA9685 PWM controller, LM75B temperature, address jumpers, bus", paper="A4")
lg.block("PCA9685 16-channel 12-bit PWM (I2C 0x40 + A1A0)", [
    Part("U1", "Driver_LED:PCA9685PW", "PCA9685PW", "Package_SO:TSSOP-28_4.4x9.7mm_P0.65mm", {
        "A0": "ADDR0", "A1": "ADDR1", "A2": "GND", "A3": "GND", "A4": "GND", "A5": "GND",
        "VSS": "GND", "VDD": "+3V3", "EXTCLK": "GND", "SCL": "I2C_SCL", "SDA": "I2C_SDA", "~{OE}": "BUS_OE_N",
        **{f"LED{n}": f"PWM{n}" for n in range(16)}},
        mpn="PCA9685PW,118", mfr="NXP", LCSC="C2678753",
        desc="Totem-pole outputs drive the MOSFET gates at 3.3 V. OUTNE=00: outputs low while /OE is high."),
    C("C6", "100nF", "+3V3", "GND"), C("C7", "10uF", "+3V3", "GND", C0805),
    R("R2", "10k", "+3V3", "BUS_OE_N", desc="Outputs off while the brain is absent or booting"),
], note="I2C pull-ups are on the brain (2.2 k). Fit R5/R6 only for a long bus without a brain pull-up.")
lg.block("Address jumpers (module 0..3): bridge JP1 = A0, JP2 = A1", [
    Part("JP1", "Jumper:SolderJumper_2_Open", "A0", "Jumper:SolderJumper-2_P1.3mm_Open_RoundedPad1.0x1.5mm",
         {"A": "+3V3", "B": "ADDR0"}), R("R3", "10k", "ADDR0", "GND"),
    Part("JP2", "Jumper:SolderJumper_2_Open", "A1", "Jumper:SolderJumper-2_P1.3mm_Open_RoundedPad1.0x1.5mm",
         {"A": "+3V3", "B": "ADDR1"}), R("R4", "10k", "ADDR1", "GND"),
    R("R5", "4.7k", "+3V3", "I2C_SDA", dnp=True), R("R6", "4.7k", "+3V3", "I2C_SCL", dnp=True),
], note="Module 0: both open (0x40 / 0x48). Module 1: JP1. Module 2: JP2. Module 3: both.")
lg.block("LM75B temperature sensor (0x48 + A1A0), next to the MOSFETs", [
    Part("U3", "Sensor_Temperature:LM75B", "LM75BDP", "Package_SO:MSOP-8_3x3mm_P0.65mm", {
        "SDA": "I2C_SDA", "SCL": "I2C_SCL", "O.S.": "NC", "GND": "GND", "A2": "GND", "A1": "ADDR1",
        "A0": "ADDR0", "+Vs": "+3V3"}, mpn="LM75BDP(UMW)", mfr="UMW", LCSC="C2837470"),
    C("C8", "100nF", "+3V3", "GND"),
])
lg.block("Bus IN / OUT (daisy chain, pins wired 1:1)", [BUS("J2", "BUS IN"), BUS("J3", "BUS OUT")])

# =====================================================================================
out = d.sheet("Outputs", "outputs.kicad_sch", "16 low-side MOSFET channels, 4 strip connectors", paper="A3")
for k, strip in enumerate("ABCD"):
    parts = []
    for c in range(4):
        n = 4 * k + c
        parts += [R(f"R{10 + 2 * n}", "100R", f"PWM{n}", f"G{n}"), R(f"R{11 + 2 * n}", "100k", f"G{n}", "GND"),
                  NFET(f"Q{n + 1}", f"G{n}", f"OUT{n}")]
    parts.append(conn(f"J{4 + k}", f"STRIP {strip}", ["+12V"] + [f"OUT{4 * k + c}" for c in range(4)], TB35.format(n=5),
                      lib="Connector:Screw_Terminal_01x05",
                      desc=f"Strip {strip}: 1 = +12 V, 2 = R, 3 = G, 4 = B, 5 = W. 3.5 mm screw terminal. Hand-solder."))
    out.block(f"Strip {strip}: channels {4 * k}-{4 * k + 3} (R, G, B, W)", parts)
out.notes.append((15.24, 0, "AO3400A: 30 V, 48 mOhm at Vgs 2.5 V. Rated here 2 A continuous per channel (~0.15 W), 3 A peak.\n"
                  "Each strip connector carries up to 6 A on pin 1 (+12 V). White-only strips use pin 1 + pin 5 (W).", 1.5))

d.write(OUT)
print("schematic ->", os.path.abspath(OUT))
