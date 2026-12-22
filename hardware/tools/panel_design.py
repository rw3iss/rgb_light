"""
AquaLight front PANEL (rev A): 4 buttons + 2 LEDs for the top of the light hood.
Compact 50 x 22 mm board (rev H): 4 buttons in two spread staggered pairs (POWER + MODE, DOWN + UP), STATUS / NET LEDs between the buttons of each pair, J1 above the buttons on the back; sits behind the sloped face of the control module. Bare 2-layer board, hand-soldered: buttons and LEDs on the front, JST XH 8 + resistors on the back.
Cable 1:1 to brain J5. Pull-ups / debounce caps are on the brain.

Run:  python3 panel_design.py   (writes ../panel/*.kicad_sch)
"""
import os
from schgen import Design, Part
from parts import R1206, XH, conn, FLAG, HOLE

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "panel")
SW6 = "Button_Switch_THT:SW_PUSH_6mm_H13mm"
LED3 = "LED_THT:LED_Rectangular_W5.0mm_H2.0mm"

d = Design("AquaLight Front Panel", "H", "2026-12-21", "AquaLight aquarium lighting", project="aqualight-panel")
s = d.sheet("Panel", "panel.kicad_sch", "4 buttons, 2 LEDs, cable to the brain (J5)", paper="A4")
s.block("Connector to the brain J5 (JST XH 8, pin 1 to pin 1)", [
    conn("J1", "TO BRAIN J5", ["+3V3", "GND", "BTN1", "BTN2", "BTN3", "BTN4", "LED_STATUS", "LED_NET"], XH.format(n=8),
         desc="Back side. 1 3V3, 2 GND, 3 POWER, 4 MODE, 5 UP, 6 DOWN, 7 LED status, 8 LED net."),
    FLAG("#FLG01", "+3V3"), FLAG("#FLG02", "GND"),
])
s.block("Buttons (6 mm tactile, 13 mm tall plunger, switch to GND)", [
    Part(f"SW{i + 1}", "Switch:SW_Push", name, SW6, {"1": f"BTN{i + 1}", "2": "GND"}, mpn="6x6 mm THT tact, H 13 mm",
         desc=f"{name}. Front side.") for i, name in enumerate(["POWER", "MODE", "UP", "DOWN"])
])
s.block("LEDs (2 x 5 mm rectangular, flat top), driven high by the brain GPIOs", [
    Part("R1", "Device:R", "1k", R1206, {"1": "LED_STATUS", "2": "LED1_A"}, desc="Back side."),
    Part("D1", "Device:LED", "STATUS (green)", LED3, {"A": "LED1_A", "K": "GND"}, desc="Front side.", mpn="2x5x7 mm rectangular LED, green"),
    Part("R2", "Device:R", "1k", R1206, {"1": "LED_NET", "2": "LED2_A"}, desc="Back side."),
    Part("D2", "Device:LED", "NET (blue)", LED3, {"A": "LED2_A", "K": "GND"}, desc="Front side.", mpn="2x5x7 mm rectangular LED, blue"),
    Part("C1", "Device:C", "100nF", "Capacitor_SMD:C_1206_3216Metric", {"1": "+3V3", "2": "GND"}, desc="Back side."),
    HOLE("H1"), HOLE("H2"),
])
d.write(OUT)
print("schematic ->", os.path.abspath(OUT))
