"""
AquaLight DRIVER module rev F: rev E + a 15 V input and a firmware-set strip voltage.

Same board outline, holes, strip sockets, bus connectors and 16 PWM channels as rev E (driver_design.py, kept as
the 12 V design). New in rev F:
- J1 takes 9-20 V (15 V nominal; a 12 V adapter also works). F1 15 A, TVS SMBJ24A.
- TPS55289 4-switch buck-boost (I2C 0x75 / 0x74) makes the strip rail +VLED, 12.0-13.5 V set by the firmware,
  output current limit through a 10 mOhm sense resistor (ISP/ISN) and the IOUT_LIMIT register. Output is OFF at
  power-up (MODE register OE = 0) until the firmware turns it on.
- 2 x INA226: INA_IN (input current / voltage, 0x4C / 0x4D) and INA_OUT (strip current / voltage, 0x44 / 0x45).
- HT7533-1 makes 3.3 V from the protected input (replaces the AMS1117 + SS14); the bus feed D4 also comes from it.
- Address jumper: only module index 0 and 1 (JP1). JP2 (index 2-3) is not supported on rev F (the TPS55289 has
  only two I2C addresses and the INA226 address pins see only GND / 3V3 from the jumpers).

Run:  python3 driver15_design.py   (writes ../driver15/*.kicad_sch and the TPS55289 symbol library)
"""
import os

import kicadlib as K
from schgen import Design, Part
from sexpr import parse, find_all
from footprints import build as build_footprints
from parts import (R0402, R, C, LED, NFET, SS14, TP, FLAG, HOLE, conn, BUS, C0402, C0805, C1206, SMB, XH_RA, WIRE16_2, PH_RA5,
                   FUSE2410, CP63)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "driver15")
SYMLIB = "AquaLight15"
R2512 = "Resistor_SMD:R_2512_6332Metric"
RYQ21 = "AquaLight:TI_RYQ0021A_VQFN-HR-21_3x5mm_P0.5mm"
L1004 = "AquaLight:L_TMPC1004H_11x10mm"
MSOP10 = "Package_SO:MSOP-10_3x3mm_P0.5mm"

# ---------------------------------------------------------------- TPS55289 symbol (KiCad has none)
# (number, name, type, side, slot): left / right pins at y = 12.7 - 2.54 * slot, bottom pins at x = -5.08 + 5.08 * slot
TPS_PINS = [("7", "VIN", "passive", "L", 0), ("1", "EN/UVLO", "input", "L", 1), ("2", "MODE", "input", "L", 2),
            ("3", "SCL", "input", "L", 3), ("4", "SDA", "bidirectional", "L", 4), ("5", "DITH/SYNC", "input", "L", 5),
            ("6", "FSW", "passive", "L", 6), ("21", "EXTVCC", "input", "L", 7), ("18", "VCC", "passive", "L", 8),
            ("8", "SW1", "passive", "R", 0), ("20", "BOOT1", "passive", "R", 1), ("10", "SW2", "passive", "R", 2),
            ("19", "BOOT2", "passive", "R", 3), ("11", "VOUT", "passive", "R", 4), ("12", "ISP", "passive", "R", 5),
            ("13", "ISN", "passive", "R", 6), ("14", "FB/INT", "open_collector", "R", 7), ("15", "COMP", "passive", "R", 8),
            ("9", "PGND", "passive", "B", 0), ("17", "AGND", "passive", "B", 1), ("16", "CDC", "passive", "B", 2)]


def _f(size=1.27):
    return f"(effects (font (size {size} {size})))"


def tps55289_symbol():
    name = "TPS55289RYQ"
    pins = []
    for num, nm, typ, side, slot in TPS_PINS:
        if side == "L":
            at = f"-15.24 {12.7 - 2.54 * slot:.2f} 0"
        elif side == "R":
            at = f"15.24 {12.7 - 2.54 * slot:.2f} 180"
        else:
            at = f"{-5.08 + 5.08 * slot:.2f} -12.7 90"
        pins.append(f'\t\t\t(pin {typ} line (at {at}) (length 2.54) (name "{nm}" {_f()}) (number "{num}" {_f()}))')
    props = [("Reference", "U", "-12.7 17.78 0", False), ("Value", name, "0 17.78 0", False),
             ("Footprint", RYQ21, "0 -20.32 0", True),
             ("Datasheet", "https://www.ti.com/lit/ds/symlink/tps55289.pdf", "0 -22.86 0", True),
             ("Description", "30-V 8-A 4-switch buck-boost converter, I2C, output current limit, VQFN-HR-21 3x5 mm",
              "0 0 0", True)]
    P = [f'\t\t(property "{k}" "{v}" (at {at}) {"(hide yes) " if hide else ""}{_f()})' for k, v, at, hide in props]
    return "\n".join([f'\t(symbol "{name}"', "\t\t(exclude_from_sim no) (in_bom yes) (on_board yes)", *P,
                      f'\t\t(symbol "{name}_0_1"',
                      "\t\t\t(rectangle (start -12.7 15.24) (end 12.7 -10.16) (stroke (width 0.254) (type default)) "
                      "(fill (type background)))", "\t\t)",
                      f'\t\t(symbol "{name}_1_1"', *pins, "\t\t)", "\t)"])


def write_symlib():
    """Project symbol library next to the schematic (+ sym-lib-table) and register it with kicadlib."""
    os.makedirs(OUT, exist_ok=True)
    txt = f'(kicad_symbol_lib\n\t(version 20251024)\n\t(generator "aqualight-driver15")\n{tps55289_symbol()}\n)\n'
    open(os.path.join(OUT, SYMLIB + ".kicad_sym"), "w").write(txt)
    open(os.path.join(OUT, "sym-lib-table"), "w").write(
        f'(sym_lib_table\n  (version 7)\n  (lib (name "{SYMLIB}")(type "KiCad")(uri "${{KIPRJMOD}}/{SYMLIB}.kicad_sym")'
        '(options "")(descr "TPS55289 symbol (tools/driver15_design.py)"))\n)\n')
    open(os.path.join(OUT, "fp-lib-table"), "w").write(
        '(fp_lib_table\n  (version 7)\n  (lib (name "AquaLight")(type "KiCad")(uri "${KIPRJMOD}/../lib/AquaLight.pretty")'
        '(options "")(descr "AquaLight project footprints (tools/footprints.py)"))\n)\n')
    K._libs[SYMLIB] = {c[1]: c for c in find_all(parse(txt), "symbol")}


build_footprints()
write_symlib()
d = Design("AquaLight Driver Module (15 V)", "F", "2026-12-25", "AquaLight aquarium lighting", project="aqualight-driver15")

# =====================================================================================
pw = d.sheet("Power", "power.kicad_sch", "9-20 V input, fuse, TVS, input monitor, 3.3 V logic, bus feed", paper="A3")
NT = "NetTie:NetTie-2_SMD_Pad0.5mm"
pw.block("Input 9-20 V (15 V nominal, 12 V also works)", [
    conn("J1", "VIN 15V", ["+VIN_IN", "GND"], WIRE16_2, Buy="16 AWG wire pair",
         desc="9-20 V supply: 1 = +V, 2 = GND. Solder holes for 16 AWG, no connector (flat). "
              "The user-replaceable ATM fuse (1.25 x load) is inline, in the top box."),
    Part("F1", "Device:Fuse", "15A", FUSE2410, {"1": "+VIN_IN", "2": "+VIN_F"},
         mpn="0451015.MRL (Littelfuse NANO2 451, 15 A fast, 2410)", mfr="Littelfuse", LCSC="C44480",
         desc="Backup fuse, soldered. The inline ATM fuse in the top box is the one that blows. JLC (extended part)."),
    Part("D1", "Device:D_TVS", "SMBJ24A", SMB, {"1": "+VIN_F", "2": "GND"}, mpn="SMBJ24A", LCSC="C123819",
         desc="24 V standoff (20 V max input), 26.7 V min breakdown, 38.9 V clamp at 15.5 A. "
              "On reverse polarity it conducts and blows the fuse."),
    R("RS1", "5m", "+VIN_F", "+VIN", R2512, mpn="RLM25FEER005 (5 mOhm 1 % 2 W 2512)", LCSC="C185817",
      desc="INA_IN shunt: regulator input current. 9.5 A -> 47.5 mV (INA226 range 81.92 mV = 16 A), 0.45 W."),
    Part("NT1", "Device:NetTie_2", "NetTie", NT, {"1": "+VIN_F", "2": "INA_IN_P"},
         desc="Kelvin tap on the RS1 +VIN_F pad"),
    Part("NT2", "Device:NetTie_2", "NetTie", NT, {"1": "+VIN", "2": "INA_IN_N"},
         desc="Kelvin tap on the RS1 +VIN pad"),
    FLAG("#FLG01", "+VIN"), FLAG("#FLG02", "GND"), FLAG("#FLG03", "+VIN_IN"), FLAG("#FLG06", "+VIN_F"),
], note="No input bulk electrolytic on rev F (no room): the TVS clamps hot-plug spikes. "
        "For a supply cable longer than 2 m, add 100 uF / 35 V across the J1 wires.")
pw.block("Input monitor INA_IN (I2C 0x4C + A0: A1 = SCL, A0 = ADDR0)", [
    Part("U5", "Sensor_Energy:INA226", "INA226 IN", MSOP10, {
        "1": "I2C_SCL", "2": "ADDR0", "3": "NC", "4": "I2C_SDA", "5": "I2C_SCL", "6": "+3V3", "7": "GND",
        "8": "INA_IN_N", "9": "INA_IN_N", "10": "INA_IN_P"},
        mpn="INA226AIDGSR", mfr="TI", LCSC="C49851",
        desc="Regulator input current (RS1) and input voltage (VBUS). 0x4C (module 0) / 0x4D (module 1)."),
    C("C27", "100nF", "+3V3", "GND"),
])
pw.block("3.3 V logic (PCA9685, LM75B, 2 x INA226, ~10 mA) from the protected input", [
    Part("U2", "Regulator_Linear:HT75xx-1-SOT89", "HT7533-1", "Package_TO_SOT_SMD:SOT-89-3",
         {"VIN": "+VIN_F", "VOUT": "+3V3", "GND": "GND"}, mpn="HT7533-1", mfr="Holtek", LCSC="C14289",
         desc="30 V LDO, 100 mA. ~0.15 W at 20 V in."),
    C("C4", "10uF 50V", "+VIN_F", "GND", C1206), C("C5", "22uF", "+3V3", "GND", C0805),
    R("R1", "1k", "+3V3", "LED_PWR"), LED("D3", "LED_PWR", "GND"),
])
pw.block("Bus feed (powers the brain, diode-OR'd with other modules; up to 20 V)", [
    SS14("D4", "+VIN_F", "+12V_BUS"),
    FLAG("#FLG05", "+12V_BUS"),
])
pw.block("Strip rail +VLED bulk (both edge bands)", [
    *[Part(ref, "Device:C_Polarized", "100uF 35V", CP63, {"1": "+VLED", "2": "GND"},
           mpn="VT100UF35V34RV0158 (6.3 x 5.4 mm)", LCSC="C2887272",
           desc="Bulk, 4 x 100 uF = 400 uF, 5.4 mm tall. JLC (extended part).")
      for ref in ("C1", "C9", "C10", "C11")],
    C("C2", "10uF 50V", "+VLED", "GND", C1206), C("C3", "10uF 50V", "+VLED", "GND", C1206),
    FLAG("#FLG07", "+VLED"),
])
pw.block("Test points + mounting", [
    TP("TP1", "+VLED"), TP("TP2", "+3V3"), TP("TP3", "GND"), TP("TP4", "I2C_SDA"), TP("TP5", "I2C_SCL"),
    TP("TP6", "+VIN"),
    *[HOLE(f"H{i}") for i in range(1, 5)],
])

# =====================================================================================
rg = d.sheet("Regulator", "regulator.kicad_sch", "TPS55289 buck-boost strip rail +VLED 12.0-13.5 V, output monitor",
             paper="A3")
rg.block("TPS55289 buck-boost (I2C 0x75 with ADDR0 low, 0x74 with ADDR0 high), 400 kHz", [
    Part("U4", f"{SYMLIB}:TPS55289RYQ", "TPS55289", RYQ21, {
        "7": "+VIN", "1": "REG_EN", "2": "ADDR0", "3": "I2C_SCL", "4": "I2C_SDA", "5": "GND", "6": "REG_FSW",
        "21": "REG_EN", "18": "REG_VCC", "8": "SW1", "20": "REG_BOOT1", "10": "SW2", "19": "REG_BOOT2",
        "11": "VREG", "12": "REG_ISP", "13": "REG_ISN", "14": "NC", "15": "REG_COMP", "9": "GND", "17": "GND",
        "16": "NC"},
        mpn="TPS55289RYQR", mfr="TI", LCSC="C5942077",
        desc="4-switch buck-boost, 3-30 V in, 0.8-22 V out, 8 A switch. Output off at power-up (MODE.OE = 0). "
             "Internal feedback: VOUT = VREF / 0.0752 (VOUT_FS INTFB = 10). DITH/SYNC = GND: no dither. "
             "EXTVCC = EN (> 1.2 V when enabled): internal LDO. FB/INT unused (read STATUS 0x07 instead)."),
    Part("L1", "Device:L", "4.7uH", L1004, {"1": "SW1", "2": "SW2"},
         mpn="TMPC1004H-4R7MG-D (4.7 uH, Isat 17 A, Irms 10 A, 15 mOhm, 11 x 10 x 4.0 mm)", mfr="Tai-Tech",
         LCSC="C155155", desc="Shielded molded power inductor. L > 1.2 / fsw = 3 uH (datasheet 8.2.2.7)."),
    R("R42", "49.9k", "REG_FSW", "GND", LCSC="C23184", desc="fsw = 1000 / (0.05 x 49.9k + 35) = 395 kHz"),
    R("R44", "100k", "+VIN", "REG_EN", R0402, desc="EN/UVLO divider: on above 1.23 V x 6 = 7.4 V input"),
    R("R45", "20k", "REG_EN", "GND", R0402),
    C("C22", "100nF", "REG_BOOT1", "SW1", C0402), C("C23", "100nF", "REG_BOOT2", "SW2", C0402),
    C("C24", "4.7uF", "REG_VCC", "GND"),
    R("R43", "10k", "REG_COMP", "REG_RC", desc="Compensation (datasheet eq. 24-26): fc ~ 5 kHz at 9 V in"),
    C("C25", "22nF", "REG_RC", "GND"), C("C26", "100pF", "REG_COMP", "GND", C0402),
], note="Strip voltage: firmware writes VOUT_FS = 0x02 (INTFB 0.0752), REF for 12.0-13.5 V, IOUT_LIMIT, then MODE.OE = 1.")
rg.block("Input / output ceramics (next to the IC)", [
    *[C(f"C{n}", "10uF 50V", "+VIN", "GND", C1206) for n in (13, 14)], C("C16", "100nF", "+VIN", "GND"),
    *[C(f"C{n}", "22uF 25V", "VREG", "GND", C1206) for n in (17, 18, 19)],
    FLAG("#FLG08", "VREG"),
])
rg.block("Output current sense + monitor INA_OUT (I2C 0x44 + A0: A1 = VS, A0 = ADDR0)", [
    R("RS2", "5m", "VREG", "+VLED", R2512, mpn="RLM25FEER005 (5 mOhm 1 % 2 W 2512)", LCSC="C185817",
      desc="Shared by the TPS55289 limit (ISP / ISN) and INA_OUT, Kelvin sense. IOUT_LIMIT 30 mV = 6 A, max 63.5 mV = 12.7 A."),
    Part("NT3", "Device:NetTie_2", "NetTie", NT, {"1": "VREG", "2": "REG_ISP"}, desc="Kelvin tap on the RS2 VREG pad"),
    Part("NT4", "Device:NetTie_2", "NetTie", NT, {"1": "+VLED", "2": "REG_ISN"}, desc="Kelvin tap on the RS2 +VLED pad"),
    Part("U6", "Sensor_Energy:INA226", "INA226 OUT", MSOP10, {
        "1": "+3V3", "2": "ADDR0", "3": "NC", "4": "I2C_SDA", "5": "I2C_SCL", "6": "+3V3", "7": "GND",
        "8": "REG_ISN", "9": "REG_ISN", "10": "REG_ISP"},
        mpn="INA226AIDGSR", mfr="TI", LCSC="C49851",
        desc="Strip current (RS2) and strip voltage (VBUS = +VLED at the RS2 pad). 0x44 (module 0) / 0x45 (module 1)."),
    C("C28", "100nF", "+3V3", "GND"),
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
lg.block("Address jumpers: rev F supports module 0 (open) and 1 (JP1) only", [
    Part("JP1", "Jumper:SolderJumper_2_Open", "A0", "Jumper:SolderJumper-2_P1.3mm_Open_RoundedPad1.0x1.5mm",
         {"A": "+3V3", "B": "ADDR0"}), R("R3", "10k", "ADDR0", "GND"),
    Part("JP2", "Jumper:SolderJumper_2_Open", "A1", "Jumper:SolderJumper-2_P1.3mm_Open_RoundedPad1.0x1.5mm",
         {"A": "+3V3", "B": "ADDR1"}), R("R4", "10k", "ADDR1", "GND"),
    R("R5", "4.7k", "+3V3", "I2C_SDA", dnp=True), R("R6", "4.7k", "+3V3", "I2C_SCL", dnp=True),
], note="Module 0: open (PCA 0x40, INA_OUT 0x44, LM75 0x48, INA_IN 0x4C, TPS 0x75). "
        "Module 1: JP1 (0x41, 0x45, 0x49, 0x4D, 0x74). Do not bridge JP2 on rev F.")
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
    nets = ["+VLED"] + [f"OUT{4 * k + c}" for c in range(4)]
    for j, side in ((4 + k, "LEFT"), (8 + k, "RIGHT")):
        pn = nets if side == "LEFT" else nets[::-1]
        order = "1 = +VLED, 2 = R, 3 = G, 4 = B, 5 = W" if side == "LEFT" else "1 = W, 2 = B, 3 = G, 4 = R, 5 = +VLED"
        parts.append(conn(f"J{j}", f"STRIP {strip} {side[0]}", pn, PH_RA5, lib="Connector_Generic:Conn_01x05",
                          mpn="S5B-PH-K-S(LF)(SN)", mfr="JST", Buy="LCSC C157923",
                          desc=f"Strip {strip}, {side.lower()} hood half: JST PH 5-pin side entry. {order}. "
                               "Parallel to the other edge. Hand-solder."))
    out.block(f"Strip {strip}: channels {4 * k}-{4 * k + 3} (R, G, B, W)", parts)
out.notes.append((15.24, 0, "AO3400A: 30 V, 48 mOhm at Vgs 2.5 V. Rated here 2 A continuous per channel (~0.15 W), 3 A peak.\n"
                  "J4-J7 (left half) and J8-J11 (right half) are in parallel. +VLED = 12.0-13.5 V from the TPS55289.\n"
                  "White-only strips use pin 1 + pin 5 (W).", 1.5))

d.write(OUT)
print("schematic ->", os.path.abspath(OUT))
