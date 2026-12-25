"""Common part constructors + JLCPCB/LCSC numbers for the AquaLight boards.

LCSC numbers were checked against the JLCPCB parts API (tools/jlc.py) on 2026-12-19.
"basic" parts have no loading fee; "extended" parts cost ~$3 per unique part per order.
"""
from schgen import Part

R0603 = "Resistor_SMD:R_0603_1608Metric"
R1206 = "Resistor_SMD:R_1206_3216Metric"
R0402 = "Resistor_SMD:R_0402_1005Metric"
C0603 = "Capacitor_SMD:C_0603_1608Metric"
C0402 = "Capacitor_SMD:C_0402_1005Metric"
C0805 = "Capacitor_SMD:C_0805_2012Metric"
C1206 = "Capacitor_SMD:C_1206_3216Metric"
LED0603 = "LED_SMD:LED_0603_1608Metric"
SMA = "Diode_SMD:D_SMA"
SMB = "Diode_SMD:D_SMB"
SOT23 = "Package_TO_SOT_SMD:SOT-23"
XH = "Connector_JST:JST_XH_B{n}B-XH-A_1x{n:02d}_P2.50mm_Vertical"
XH_RA = "Connector_JST:JST_XH_S{n}B-XH-A_1x{n:02d}_P2.50mm_Horizontal"   # side entry, 6.1 mm tall
WIRE20_5 = "AquaLight:WirePads_1x05_P3.5mm_D1.2mm"    # 5 x 20 AWG solder holes (tools/footprints.py)
WIRE16_2 = "AquaLight:WirePads_1x02_P6.0mm_D1.9mm"    # 2 x 16 AWG solder holes
PH_RA5 = "Connector_JST:JST_PH_S5B-PH-K_1x05_P2.00mm_Horizontal"   # JST PH 5-pin side entry, 4.8 mm tall
FUSE2410 = "Fuse:Fuse_Littelfuse-NANO2-451_453"      # 2410 (6.1 x 2.6 mm) SMD fuse
CP63 = "Capacitor_SMD:CP_Elec_6.3x5.4"
TB35 = "TerminalBlock_Phoenix:TerminalBlock_Phoenix_PT-1,5-{n}-3.5-H_1x{n:02d}_P3.50mm_Horizontal"
TB508_2 = "TerminalBlock_Phoenix:TerminalBlock_Phoenix_MKDS-1,5-2-5.08_1x02_P5.08mm_Horizontal"
HDR = "Connector_PinHeader_2.54mm:PinHeader_1x{n:02d}_P2.54mm_Vertical"
TS1187 = "Button_Switch_SMD:SW_Push_1P1T_XKB_TS-1187A"

LCSC_R = {"0R": "C21189", "100R": "C22775", "330R": "C23138", "1k": "C21190", "2.2k": "C4190",
          "4.7k": "C23162", "5.1k": "C23186", "10k": "C25804", "100k": "C25803",
          "20k": "C4184", "49.9k": "C23184"}
LCSC_R0402 = {"100k": "C25741", "20k": "C25765"}
LCSC_C = {("100nF", C0603): "C14663", ("1uF", C0603): "C15849", ("4.7uF", C0603): "C19666",
          ("10uF", C0805): "C15850", ("22uF", C0805): "C45783", ("10uF 50V", C1206): "C13585", ("22pF", C0603): "C1653",
          ("22nF", C0603): "C21122", ("100pF", C0603): "C14858", ("22uF 25V", C1206): "C12891",
          ("100nF", C0402): "C1525", ("100pF", C0402): "C1546"}


def R(ref, val, a, b, fp=R0603, **k):
    if fp == R0603:
        k.setdefault("LCSC", LCSC_R[val])
    elif fp == R0402 and val in LCSC_R0402:
        k.setdefault("LCSC", LCSC_R0402[val])
    return Part(ref, "Device:R", val, fp, {"1": a, "2": b}, **k)


def C(ref, val, a, b, fp=C0603, **k):
    lc = LCSC_C.get((val, fp))
    if lc:
        k.setdefault("LCSC", lc)
    return Part(ref, "Device:C", val, fp, {"1": a, "2": b}, **k)


def LED(ref, anode, cathode, color="RED", fp=LED0603, **k):
    if fp == LED0603:
        k.setdefault("LCSC", "C2286")
        k.setdefault("mpn", "KT-0603R")
    return Part(ref, "Device:LED", color, fp, {"A": anode, "K": cathode}, **k)


def NFET(ref, gate, drain, source="GND", **k):
    return Part(ref, "Transistor_FET:AO3400A", "AO3400A", SOT23, {"G": gate, "D": drain, "S": source},
                mpn="AO3400A", mfr="Alpha & Omega", LCSC="C20917", **k)


def SS14(ref, a, k_, **kw):
    return Part(ref, "Diode:SS14", "SS14", SMA, {"A": a, "K": k_}, mpn="SS14", LCSC="C2480", **kw)


def SS34(ref, a, k_, **kw):
    return Part(ref, "Diode:SS34", "SS34", SMA, {"A": a, "K": k_}, mpn="SS34", LCSC="C8678", **kw)


def TP(ref, net):
    return Part(ref, "Connector:TestPoint", net, "TestPoint:TestPoint_Pad_D1.5mm", {"1": net})


def FLAG(ref, net):
    return Part(ref, "power:PWR_FLAG", "PWR_FLAG", "", {"1": net})


def HOLE(ref):
    return Part(ref, "Mechanical:MountingHole", "M3", "MountingHole:MountingHole_3.2mm_M3", {})


def conn(ref, value, nets, fp, lib=None, **k):
    n = len(nets)
    lib = lib or f"Connector_Generic:Conn_01x{n:02d}"
    return Part(ref, lib, value, fp, {str(i + 1): net for i, net in enumerate(nets)}, **k)


def BUS(ref, value="BUS", fp=XH.format(n=6), kind="JST XH 6-pin", **k):
    """Brain <-> driver bus, JST XH 6-pin: +12V_BUS, GND, SDA, SCL, OE_N, GND."""
    return conn(ref, value, ["+12V_BUS", "GND", "I2C_SDA", "I2C_SCL", "BUS_OE_N", "GND"], fp, **k,
                desc=f"Bus: 1 +12V_BUS, 2 GND, 3 SDA, 4 SCL, 5 OE_N, 6 GND. {kind}, wired 1:1. Hand-solder.")
