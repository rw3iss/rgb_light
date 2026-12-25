"""
AquaLight DRIVER module (rev E, flat): 16 low-side PWM channels for 4 LED strips (R, G, B, W each).

PCA9685 (I2C 0x40-0x43, 12-bit, ~1.5 kHz) drives 16 AO3400A MOSFETs. LM75B (0x48-0x4B) watches
the MOSFET area for thermal derating. 12 V in on 16 AWG solder holes through a 15 A SMD backup fuse
(the user-replaceable ATM fuse, 1.25 x load, is inline in the top box); TVS crowbar. Side-entry JST XH bus
connectors (IN/OUT, daisy chain) carry I2C, /OE and a diode-fed +12V_BUS for the brain.
Rev B is flat (tallest part 6.1 mm): it mounts component side down under the LED plate of the rib-frame hood.
Each strip has two parallel JST PH 5-pin side-entry sockets, one on each long edge (left / right hood half); rev E puts them on the strip lane centers.

Run:  python3 driver_design.py   (writes ../driver/*.kicad_sch)
"""
import os
from schgen import Design, Part
from footprints import build as build_footprints
from parts import (R, C, LED, NFET, SS14, TP, FLAG, HOLE, conn, BUS, C0805, C1206, SMB, XH_RA, WIRE20_5, WIRE16_2, PH_RA5,
                   FUSE2410, CP63)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "driver")

build_footprints()
d = Design("AquaLight Driver Module", "E", "2026-12-24", "AquaLight aquarium lighting", project="aqualight-driver")

# =====================================================================================
pw = d.sheet("Power", "power.kicad_sch", "12 V input, fuse, TVS, 3.3 V logic supply, bus 12 V feed", paper="A4")
pw.block("12 V input (external 12 V supply, up to 10 A)", [
    conn("J1", "12V IN", ["+12V_IN", "GND"], WIRE16_2, Buy="16 AWG wire pair",
         desc="12 V supply: 1 = +12 V, 2 = GND. Solder holes for 16 AWG, no connector (flat). "
              "The user-replaceable ATM fuse (1.25 x load, 5 A default hood) is inline, in the top box."),
    Part("F1", "Device:Fuse", "15A", FUSE2410, {"1": "+12V_IN", "2": "+12V"},
         mpn="0451015.MRL (Littelfuse NANO2 451, 15 A fast, 2410)", mfr="Littelfuse", Buy="LCSC C44480",
         desc="Backup fuse, soldered. Sized for the 10 A board limit; the inline ATM fuse in the top box is the one that blows. Hand-solder."),
    Part("D1", "Device:D_TVS", "SMBJ15A", SMB, {"1": "+12V", "2": "GND"}, mpn="SMBJ15A", LCSC="C19077569",
         desc="Clamps spikes; on reverse polarity it conducts and blows the fuse."),
    *[Part(ref, "Device:C_Polarized", "100uF 35V", CP63, {"1": "+12V", "2": "GND"},
           mpn="VT100UF35V34RV0158 (6.3 x 5.4 mm)", Buy="LCSC C2887272",
           desc="Bulk, 4 x 100 uF = 400 uF, 5.4 mm tall. Hand-solder (JLC extended part).")
      for ref in ("C1", "C9", "C10", "C11")],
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
lg.block("Bus IN / OUT (daisy chain, pins wired 1:1, side entry)",
         [BUS("J2", "BUS IN", XH_RA.format(n=6), "JST XH 6-pin side entry (S6B-XH-A)",
             mpn="S6B-XH-A(LF)(SN)", mfr="JST", Buy="LCSC C157919"),
          BUS("J3", "BUS OUT", XH_RA.format(n=6), "JST XH 6-pin side entry (S6B-XH-A)",
             mpn="S6B-XH-A(LF)(SN)", mfr="JST", Buy="LCSC C157919")])

# =====================================================================================
out = d.sheet("Outputs", "outputs.kicad_sch", "16 low-side MOSFET channels, 4 strip connectors", paper="A3")
for k, strip in enumerate("ABCD"):
    parts = []
    for c in range(4):
        n = 4 * k + c
        parts += [R(f"R{10 + 2 * n}", "100R", f"PWM{n}", f"G{n}"), R(f"R{11 + 2 * n}", "100k", f"G{n}", "GND"),
                  NFET(f"Q{n + 1}", f"G{n}", f"OUT{n}")]
    nets = ["+12V"] + [f"OUT{4 * k + c}" for c in range(4)]
    for j, side in ((4 + k, "LEFT"), (8 + k, "RIGHT")):
        # the right-edge socket is turned 180 deg on the board: its pin 1 is W (same physical order on both edges)
        pn = nets if side == "LEFT" else nets[::-1]
        order = "1 = +12 V, 2 = R, 3 = G, 4 = B, 5 = W" if side == "LEFT" else "1 = W, 2 = B, 3 = G, 4 = R, 5 = +12 V"
        parts.append(conn(f"J{j}", f"STRIP {strip} {side[0]}", pn, PH_RA5, lib="Connector_Generic:Conn_01x05",
                          mpn="S5B-PH-K-S(LF)(SN)", mfr="JST", Buy="LCSC C157923",
                          desc=f"Strip {strip}, {side.lower()} hood half: JST PH 5-pin side entry. {order}. "
                               "Parallel to the other edge. Hand-solder."))
    out.block(f"Strip {strip}: channels {4 * k}-{4 * k + 3} (R, G, B, W)", parts)
out.notes.append((15.24, 0, "AO3400A: 30 V, 48 mOhm at Vgs 2.5 V. Rated here 2 A continuous per channel (~0.15 W), 3 A peak.\n"
                  "J4-J7 (left half) and J8-J11 (right half) are in parallel: each strip half has its own +12 V and\n"
                  "channel wires. White-only strips use pin 1 + pin 5 (W).", 1.5))

d.write(OUT)
print("schematic ->", os.path.abspath(OUT))
