// =====================================================================
//  AquaLight LED hood (rev 2): parametric OpenSCAD model
//  Units: millimeters internally; user inputs are in inches.
//
//  Construction: 1/2 in plywood box (front, back, 2 ends, top), 1 x 1 in
//  aluminum L-angles on the 4 end corners, 1/2 in square aluminum tube along
//  the top center, a flat aluminum LED plate just above a removable acrylic
//  window, and the control boards hung under the top panel above the plate.
//
//  Views (-D 'view="..."'):
//    assembled  exploded  section  end  panel  top  rear  bottom  elec
//    cap        (button cap, export STL)
//    cutsheet   (2D, dimensioned, export SVG)   cutparts / cuttext (SVG layers)
//    cutdxf     (2D outlines only, export DXF)
//
//  Example:  openscad -o hood48.png -D 'L_in=48' -D 'view="assembled"' hood.scad
// =====================================================================

/* ---------------- user parameters ---------------- */
L_in          = 48;     // overall length: 18, 24 or 48 (any 14..60 works)
gap_in        = 2.5;    // LED-free center gap over the tank brace (2..3 in), split hoods only
split_over_in = 36;     // hoods longer than this get two strip runs + a center gap
W_in          = 6.0;    // overall front-to-back width (max 6.0)
top_u_in      = 1.875;  // underside of the top panel above the bottom (sets the height)
view          = "assembled";
show_hooks    = true;
show_elec     = true;

/* ---------------- stock / design constants ---------------- */
IN     = 25.4;
L      = L_in * IN;
W      = W_in * IN;
T      = 0.5 * IN;          // plywood (1/2 in Baltic birch; real 12 mm)
TA     = 0.125 * IN;        // L-angle wall (1 x 1 x 1/8 in)
LA     = 1.0 * IN;          // L-angle leg
TUBE   = 0.5 * IN;          // square tube
TUBE_T = IN / 16;           // tube wall
CH     = 0.375 * IN;        // 45 deg chamfer on the top panel long edges
WIN_T  = 0.093 * IN;        // extruded acrylic window
GASK   = IN / 32;           // 1/16 in foam tape, compressed
Z_WOOD = TA;                // wood bottom plane = top of the bottom L flange
WIN_Z1 = Z_WOOD - GASK;     // window top
WIN_Z0 = WIN_Z1 - WIN_T;    // window bottom (flush with the L-angle bottom)
STRIP_T = 2.0;              // strip PCB + LED height
LED_GAP = 0.25 * IN;        // LED top to window
PLATE_T = 0.063 * IN;       // 5052 aluminum LED plate
LED_Z   = WIN_Z1 + LED_GAP;           // LED emitting face
PLATE_Z0 = LED_Z + STRIP_T;           // plate underside
PLATE_Z1 = PLATE_Z0 + PLATE_T;        // plate top
TOP_U  = top_u_in * IN;     // top panel underside
TOP_Z  = TOP_U + T;         // top panel top
HOOD_H = TOP_Z + TA;        // top of the top L flange
ALL_H  = HOOD_H + TUBE;     // over the tube
WALL_H = TOP_U - Z_WOOD;    // front / back / end panel height
LEDG   = 0.5 * IN;          // ledger strip 1/2 x 1/2 in
CLEAT_W = 0.625 * IN;       // end cleat (under the window ends)
CLEAT_H = 0.5 * IN;
X_IN    = TA + T;           // inner face of the left end panel
CLEAT_X1 = X_IN + CLEAT_W;
WIRE_GAP = 3 / 16 * IN;     // slot between cleat and plate end for strip leads
SPLIT  = L_in > split_over_in;
GAP    = SPLIT ? gap_in * IN : 0;
BAND_Z0 = LA;                         // visible band between the L legs on the ends
BAND_Z1 = HOOD_H - LA;
ROW_Z   = (BAND_Z0 + BAND_Z1) / 2;    // control panel row height

/* ---------------- LED plate, strips, beam clearance ---------------- */
PX0 = CLEAT_X1 + WIRE_GAP;
PLATES = SPLIT ? [[PX0, L / 2 - T / 2 - IN / 16], [L / 2 + T / 2 + IN / 16, L - PX0]] : [[PX0, L - PX0]];
PY0 = T + IN / 32;
PY1 = W - T - IN / 32;
CUT = 3 * IN;                          // common cut length (3 LEDs at 1/in, 6 at 2/in)
function runlen(a) = floor(a / CUT + 1e-6) * CUT;
RUN = SPLIT ? runlen(L / 2 - GAP / 2 - PX0 - IN / 32) : runlen(L - 2 * PX0 - IN / 16);
RUNS = SPLIT ? [[L / 2 - GAP / 2 - RUN, L / 2 - GAP / 2], [L / 2 + GAP / 2, L / 2 + GAP / 2 + RUN]]
             : [[L / 2 - RUN / 2, L / 2 + RUN / 2]];
EMIT    = 2.5;                                   // half-width of a 5050 emitter
REQ_IN  = (LED_Z - Z_WOOD) * tan(60) + EMIT;     // strip center to wall for an unclipped 120 deg beam
INSET   = ceil(REQ_IN / (IN / 16)) * (IN / 16);
PITCH   = (W - 2 * T - 2 * INSET) / 3;
// name, color, strip width (mm), LEDs per inch
STRIPS = [["WHITE",      [1.00, 0.95, 0.80], 8,  1],
          ["RGB",        [1.00, 0.35, 0.35], 10, 1],
          ["RGBW front", [0.55, 0.75, 1.00], 10, 1],     // all strips 1 LED/in (RGBW = RGB + W side by side)
          ["RGBW back",  [0.65, 1.00, 0.65], 10, 1]];
function sy(i) = T + INSET + i * PITCH;

/* ---------------- electronics (control end = right end, x = L) ---------------- */
SO_H   = 6;                                  // M3 x 6 mm standoffs under the top panel
BOARD_Z1 = TOP_U - SO_H;                     // board back face (up)
BOARD_Z0 = BOARD_Z1 - 1.6;
BR_X1 = L - 1.75 * IN;  BR_X0 = BR_X1 - 64;  // brain 64 x 58 mm, antenna on the rear 64 mm edge
BR_Y1 = W - T - 0.15 * IN;  BR_Y0 = BR_Y1 - 58;
// driver rev B 108 x 46 mm along the hood; board (bx 0..108 front->back short edge, by 0..46 right->left long edge)
// is turned so its J1/J2 end (bx ~100) is at the LEFT, toward the power bay; strip holes J4-J7 (by 42) on the front edge
DR_X1 = BR_X0 - 0.35 * IN;  DR_X0 = DR_X1 - 108;
DR_Y1 = W - T - 1.0 * IN;   DR_Y0 = DR_Y1 - 46;
function drp(b) = [DR_X0 + 108 - b[0], DR_Y0 + 46 - b[1]];   // board (bx, by) -> hood (x, y)
DR_PLUG = 13;                                                 // J2 side-entry plug + cable exit beyond the left end
BR_HOLES = [[3.6, 3.6], [64 - 3.6, 3.6], [3.6, 58 - 3.6], [64 - 3.6, 58 - 3.6]];
DR_HOLES = [[6.7, 3], [6.7, 43], [104.5, 3], [104.5, 43]];   // board (bx, by), driver rev C
DR_HP = [for (h = DR_HOLES) drp(h)];
// panel PCB rev D 106 x 14 mm, behind the right end band; PCB x -> +y, PCB y (down from top edge) -> -z
PNL_W   = 106;  PNL_H = 14;                  // PCB size (row 7 mm below the top edge)
PNL_Y0  = W / 2 - PNL_W / 2;
PCB_FX  = L - TA - 0.5 - 13;                 // component face (plunger tips touch the membrane)
PNL_BTN = [39.5, 48.5, 57.5, 66.5];          // panel rev D (9 mm pitch, symmetric about x = 53 except J1)
PNL_LED = [10, 96];
PNL_HOLE = [3.0, PNL_W - 3.0];
SO_HOLE = 7 / 32 * IN;                       // wood hole for the 5 mm OD round panel standoffs (>= 1 mm web to the 3/8 in switch holes)
PNL_J1  = 81.8;                              // JST XH 8 vertical (back side), body x 70.6-93.0
PNL_PLUG = 15;                               // J1 + mated plug + cable bend behind the PCB
PNL_BTN_NAME = ["PWR", "MODE", "+", "\u2212"];
PNL_LED_NAME = ["STATUS", "NET"];
function pz(ly) = ROW_Z + 7 - ly;            // PCB local y -> z
// rear power bay (recessed 12 V input + switch)
BAY_X0 = L - 12 * IN;   BAY_X1 = L - 9.25 * IN;
BAY_Z0 = 0.7 * IN;      BAY_Z1 = 1.7 * IN;
SUB_X0 = BAY_X0 - 0.4 * IN;  SUB_X1 = BAY_X1 + 0.4 * IN;
SUB_Z0 = PLATE_Z1 + 1;       SUB_Z1 = TOP_U - 1;
BAY_ZC = (BAY_Z0 + BAY_Z1) / 2;
GX_X = BAY_X0 + 0.8 * IN;    SW_X = BAY_X1 - 0.8 * IN;
// vents: rear slots above the ledger, top slot under the tube
VENT_L = 3 * IN;  VENT_Z0 = PLATE_Z1 + LEDG + 0.06 * IN;  VENT_Z1 = VENT_Z0 + 0.375 * IN;
VENTS = [for (c = [4 * IN : 4 * IN : L - 3.9 * IN])
           if (!(c + VENT_L / 2 > BAY_X0 - 0.5 * IN && c - VENT_L / 2 < BAY_X1 + 0.5 * IN)
               && !(SPLIT && abs(c - L / 2) < VENT_L / 2 + 0.5 * IN)) c];
SLOT_W = 0.375 * IN;
SLOTS = SPLIT ? [[3.5 * IN, L / 2 - 1 * IN], [L / 2 + 1 * IN, L - 9.5 * IN]] : [[3.5 * IN, L - 9.5 * IN]];
EYES  = SPLIT ? [2.5 * IN, L / 2, L - 2.5 * IN] : [2.5 * IN, L - 2.5 * IN];
TUBE_SCREWS = [0.375 * IN, 0.875 * IN, L - 0.875 * IN, L - 0.375 * IN];
// window
WX0 = LA + IN / 32;  WX1 = L - LA - IN / 32;
WIN_SCREWS = let(n = ceil((WX1 - WX0 - 1.5 * IN) / (6 * IN)))
             [for (i = [0 : n]) WX0 + 0.75 * IN + i * (WX1 - WX0 - 1.5 * IN) / n];
// ledgers (front: 1 piece or 2 at the brace; back: also broken at the power bay)
LG_X0 = CLEAT_X1;  LG_X1 = L - CLEAT_X1;
BRK = SPLIT ? [[L / 2 - T / 2, L / 2 + T / 2]] : [];
function segs(a, b, cuts) = len(cuts) == 0 ? [[a, b]]
  : concat([[a, cuts[0][0]]], segs(cuts[0][1], b, [for (i = [1 : 1 : len(cuts) - 1]) cuts[i]]));
LEDGER_F = segs(LG_X0, LG_X1, BRK);
LEDGER_B = segs(LG_X0, LG_X1, concat(BRK, [[SUB_X0 - 0.15 * IN, SUB_X1 + 0.15 * IN]]));
PLATE_SCREW_DX = 5 * IN;
function plate_screws(p) = let(n = max(1, round((p[1] - p[0] - 1 * IN) / PLATE_SCREW_DX)))
  [for (i = [0 : n]) p[0] + 0.5 * IN + i * (p[1] - p[0] - 1 * IN) / n];

/* ---------------- colors ---------------- */
C_WOOD   = [0.34, 0.21, 0.13];        // dark walnut / ebony stain
C_WOOD2  = [0.42, 0.28, 0.18];        // hidden inner parts (same stain, lighter for contrast)
C_AL     = [0.80, 0.81, 0.83];        // bare brushed aluminum
C_BAR    = [0.68, 0.69, 0.72];        // face bar (same metal, shaded to show the band)
C_PLATE  = [0.14, 0.14, 0.15];        // LED plate top, painted black
C_PLATEW = [0.93, 0.93, 0.92];        // LED plate underside, white
C_WIN    = view == "bottom" ? [0.75, 0.90, 1.0, 0.10] : [0.70, 0.88, 1.00, 0.30];
C_GASK   = [0.08, 0.08, 0.08];
C_MESH   = [0.30, 0.30, 0.32];
C_STEEL  = [0.70, 0.71, 0.74];
C_TEXT   = [0.10, 0.10, 0.12];
C_RED    = [0.85, 0.15, 0.10];
C_BEAM   = [1.00, 0.85, 0.20, 0.22];

/* =====================================================================
   3D parts
   ===================================================================== */
module front_panel() { translate([TA, 0, Z_WOOD]) cube([L - 2 * TA, T, WALL_H]); }

module back_panel() {
  difference() {
    translate([TA, W - T, Z_WOOD]) cube([L - 2 * TA, T, WALL_H]);
    for (c = VENTS) translate([c, W - T - 1, (VENT_Z0 + VENT_Z1) / 2]) rotate([-90, 0, 0])
      linear_extrude(T + 2) slot2d(VENT_L, VENT_Z1 - VENT_Z0);
    translate([BAY_X0, W - T - 1, BAY_Z0]) cube([BAY_X1 - BAY_X0, T + 2, BAY_Z1 - BAY_Z0]);
  }
}

module end_panel(right) {
  x0 = right ? L - TA - T : TA;
  difference() {
    translate([x0, T, Z_WOOD]) cube([T, W - 2 * T, WALL_H]);
    if (right) {
      hull() for (b = [PNL_BTN[0], PNL_BTN[3]]) translate([x0 - 1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 0.375 * IN, h = T + 2, $fn = 32);   // one slot: 3/8 in holes at 9 mm pitch would overlap
      for (b = PNL_LED) translate([x0 - 1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 0.25 * IN, h = T + 2, $fn = 32);
      for (b = PNL_HOLE) translate([x0 - 1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = SO_HOLE, h = T + 2, $fn = 32);
    }
  }
}

module top_profile() {
  polygon([[0, TOP_U], [W, TOP_U], [W, TOP_Z - CH], [W - CH, TOP_Z], [CH, TOP_Z], [0, TOP_Z - CH]]);
}
module top_panel() {
  difference() {
    translate([TA, 0, 0]) rotate([90, 0, 90]) linear_extrude(L - 2 * TA) top_profile();
    for (s = SLOTS) translate([s[0], W / 2 - SLOT_W / 2, TOP_U - 1]) cube([s[1] - s[0], SLOT_W, T + 2]);
    if (show_hooks) for (e = EYES) translate([e, W / 2, TOP_Z - 0.375 * IN]) cylinder(d = 0.75 * IN, h = T, $fn = 40);
  }
}

EPS = 0.08;
module bottom_L(right) {
  translate([right ? L : 0, 0, 0]) mirror([right ? 1 : 0, 0, 0]) translate([-EPS, 0, -EPS])
  difference() {
    rotate([90, 0, 0]) translate([0, 0, -W]) linear_extrude(W) polygon([[0, 0], [LA, 0], [LA, TA], [TA, TA], [TA, LA], [0, LA]]);
    for (y = [0.25 * IN, 2 * IN, W - 2 * IN, W - 0.25 * IN]) translate([X_IN / 2 + TA / 2, y, -1]) cylinder(d = 3.8, h = TA + 2, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([-1, y, 0.55 * IN]) rotate([0, 90, 0]) cylinder(d = 3.8, h = TA + 2, $fn = 16);
  }
}

module top_L(right) {
  translate([right ? L : 0, 0, 0]) mirror([right ? 1 : 0, 0, 0]) translate([-EPS, 0, EPS])
  difference() {
    translate([0, CH, 0]) rotate([90, 0, 0]) translate([0, 0, -(W - 2 * CH)]) linear_extrude(W - 2 * CH)
      polygon([[0, HOOD_H], [LA, HOOD_H], [LA, TOP_Z], [TA, TOP_Z], [TA, HOOD_H - LA], [0, HOOD_H - LA]]);
    for (x = [TUBE_SCREWS[0], TUBE_SCREWS[1]]) translate([x, W / 2, TOP_Z - 1]) cylinder(d = 4.8, h = TA + 2, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([0.6 * IN, y, TOP_Z - 1]) cylinder(d = 3.8, h = TA + 2, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([-1, y, HOOD_H - LA + 0.3 * IN]) rotate([0, 90, 0]) cylinder(d = 3.8, h = TA + 2, $fn = 16);
  }
}

module tube() {
  difference() {
    translate([0, W / 2 - TUBE / 2, HOOD_H + EPS]) cube([L, TUBE, TUBE]);
    translate([-1, W / 2 - TUBE / 2 + TUBE_T, HOOD_H + TUBE_T]) cube([L + 2, TUBE - 2 * TUBE_T, TUBE - 2 * TUBE_T]);
    for (x = TUBE_SCREWS) translate([x, W / 2, HOOD_H - 1]) {
      cylinder(d = 4.8, h = TUBE, $fn = 16);
      translate([0, 0, TUBE - TUBE_T - 0.5]) cylinder(d = 0.375 * IN, h = TUBE_T + 2, $fn = 24);
    }
    if (show_hooks) for (e = EYES) translate([e, W / 2, HOOD_H - 1]) cylinder(d = 6.6, h = TUBE + 2, $fn = 16);
  }
}

module face_bar(right) {
  x0 = right ? L - TA + EPS : -EPS;
  difference() {
    translate([x0, 0, BAND_Z0]) cube([TA, W, BAND_Z1 - BAND_Z0]);
    if (right) {
      for (b = PNL_BTN) translate([x0 - 1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 0.25 * IN, h = TA + 2, $fn = 32);
      for (b = PNL_LED) translate([x0 - 1, PNL_Y0 + b - 3, ROW_Z - 1.5]) cube([TA + 2, 6, 3]);
      for (b = PNL_HOLE) translate([x0 - 1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 3.4, h = TA + 2, $fn = 16);
    }
  }
}

module cleats() {
  for (r = [false, true]) translate([r ? L - CLEAT_X1 : X_IN, T, Z_WOOD]) cube([CLEAT_W, W - 2 * T, CLEAT_H]);
}
module ledgers() {
  for (s = LEDGER_F) translate([s[0], T, PLATE_Z1]) cube([s[1] - s[0], LEDG, LEDG]);
  for (s = LEDGER_B) translate([s[0], W - T - LEDG, PLATE_Z1]) cube([s[1] - s[0], LEDG, LEDG]);
}
module brace() {
  if (SPLIT) difference() {
    translate([L / 2 - T / 2, T, PLATE_Z1]) cube([T, W - 2 * T, TOP_U - PLATE_Z1]);
    for (y = [W / 2 - 1.2 * IN, W / 2 + 1.2 * IN]) translate([L / 2 - T, y, (PLATE_Z1 + TOP_U) / 2]) rotate([0, 90, 0]) cylinder(d = 0.75 * IN, h = 2 * T, $fn = 32);
  }
}

module plate(p) {
  difference() {
    union() {
      color(C_PLATEW) translate([p[0], PY0, PLATE_Z0]) cube([p[1] - p[0], PY1 - PY0, 0.3]);
      color(C_PLATE) translate([p[0], PY0, PLATE_Z0 + 0.3]) cube([p[1] - p[0], PY1 - PY0, PLATE_T - 0.3]);
    }
    for (x = plate_screws(p), y = [T + LEDG / 2, W - T - LEDG / 2]) translate([x, y, PLATE_Z0 - 1]) cylinder(d = 3.8, h = PLATE_T + 2, $fn = 16);
  }
}
module plates() { for (p = PLATES) plate(p); }

module window() {
  color(C_WIN) difference() {
    translate([WX0, 0, WIN_Z0]) cube([WX1 - WX0, W, WIN_T]);
    for (x = WIN_SCREWS, y = [T / 2, W - T / 2]) translate([x, y, WIN_Z0 - 1]) cylinder(d = 4.8, h = WIN_T + 2, $fn = 16);
  }
  color(C_GASK) {   // foam gasket on the window top, under the wood edges and cleats
    for (y = [0.06 * IN, W - 0.06 * IN - 0.375 * IN]) translate([WX0, y, WIN_Z1]) cube([WX1 - WX0, 0.375 * IN, GASK]);
    for (x = [WX0, WX1 - 0.2 * IN]) translate([x, T, WIN_Z1]) cube([0.2 * IN, W - 2 * T, GASK]);
  }
  color(C_STEEL) for (x = WIN_SCREWS, y = [T / 2, W - T / 2]) translate([x, y, WIN_Z0 - 1.5]) cylinder(d = 7, h = 1.5, $fn = 20);
}

module strips() {
  for (r = RUNS, i = [0 : 3]) {
    st = STRIPS[i];
    color([0.96, 0.96, 0.94]) translate([r[0], sy(i) - st[2] / 2, LED_Z + 1.2]) cube([r[1] - r[0], st[2], STRIP_T - 1.2]);
    n = round((r[1] - r[0]) / IN * st[3]);
    color(st[1]) for (k = [0 : n - 1]) translate([r[0] + (k + 0.5) * (r[1] - r[0]) / n - 2.5, sy(i) - 2.5, LED_Z]) cube([5, 5, 1.2]);
  }
  if (SPLIT) for (i = [0 : 3])   // gap jumpers, under the plate
    color([0.85, 0.2, 0.2]) wire([RUNS[0][1] - 2, sy(i) + 2, LED_Z + 1], [RUNS[1][0] + 2, sy(i) + 2, LED_Z + 1], 1.6);
}

module wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) wire(pts[i], pts[i + 1], d); }

module mesh() {
  color(C_MESH) {
    for (c = VENTS) translate([c - VENT_L / 2 - 4, W - T - 0.6, VENT_Z0 - 4]) cube([VENT_L + 8, 0.5, VENT_Z1 - VENT_Z0 + 8]);
    for (s = SLOTS) translate([s[0] - 4, W / 2 - SLOT_W / 2 - 4, TOP_U - 0.6]) cube([s[1] - s[0] + 8, SLOT_W + 8, 0.5]);
  }
}

module eye(x) {
  color(C_STEEL) translate([x, W / 2, 0]) {
    translate([0, 0, TOP_Z - 0.3 * IN]) cylinder(d = 6.35, h = HOOD_H + TUBE - TOP_Z + 0.3 * IN + 2, $fn = 16);
    translate([0, 0, TOP_Z - 0.3 * IN]) cylinder(d = 11, h = 5.5, $fn = 6);
    translate([0, 0, ALL_H + 2]) cylinder(d = 14, h = 1.5, $fn = 24);
    translate([0, 0, ALL_H + 13]) rotate([90, 0, 0]) rotate_extrude($fn = 32) translate([8, 0]) circle(d = 4, $fn = 12);
  }
}

// stainless screw heads (flush flat-heads on the aluminum, pan-heads on the tube)
module screwheads() {
  color(C_STEEL) for (r = [false, true]) translate([r ? L : 0, 0, 0]) mirror([r ? 1 : 0, 0, 0]) {
    for (y = [1 * IN, W - 1 * IN]) {
      translate([-EPS - 0.2, y, 0.55 * IN]) rotate([0, 90, 0]) cylinder(d = 6.5, h = 0.4, $fn = 24);
      translate([-EPS - 0.2, y, HOOD_H - LA + 0.3 * IN]) rotate([0, 90, 0]) cylinder(d = 6.5, h = 0.4, $fn = 24);
      translate([0.6 * IN, y, HOOD_H + EPS - 0.2]) cylinder(d = 6.5, h = 0.4, $fn = 24);
    }
    for (y = [0.25 * IN, 2 * IN, W - 2 * IN, W - 0.25 * IN]) translate([X_IN / 2 + TA / 2, y, -EPS - 0.2]) cylinder(d = 6.5, h = 0.4, $fn = 24);
    for (x = [TUBE_SCREWS[0], TUBE_SCREWS[1]]) translate([x, W / 2, HOOD_H + EPS + TUBE_T]) cylinder(d = 8, h = 2.5, $fn = 24);
  }
  color(C_STEEL) for (h = PNL_HOLE) translate([L + EPS - 0.2, PNL_Y0 + h, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 5.7, h = 1.65, $fn = 24);   // M3 button heads
}

module felt() { color([0.35, 0.33, 0.30]) for (x = [0, L - LA]) translate([x + 0.1 * IN, 0.25 * IN, -1.6]) cube([LA - 0.2 * IN, W - 0.5 * IN, 1.6]); }

/* ---------------- electronics ---------------- */
module standoff_down(x, y) { color([0.85, 0.85, 0.80]) translate([x, y, BOARD_Z1]) cylinder(d = 5.5, h = SO_H, $fn = 6); }

module drbox(b0, b1, h, c) { a = drp(b0); b = drp(b1); color(c) translate([min(a[0], b[0]), min(a[1], b[1]), BOARD_Z0 - h]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), h]); }
module driver() {   // rev B, upside down (parts face the plate), tallest part 6.1 mm
  color([0.08, 0.38, 0.16]) translate([DR_X0, DR_Y0, BOARD_Z0]) cube([108, 46, 1.6]);
  CR = [0.95, 0.95, 0.92];  BK = [0.12, 0.12, 0.14];
  drbox([94.25, 8], [107.75, 25.5], 6.1, CR);                                   // J2 BUS IN (side entry, opens to the left end)
  drbox([107.75, 8], [107.75 + DR_PLUG, 25.5], 5.5, [0.90, 0.90, 0.85]);        // mated plug + cable exit
  drbox([0.25, 13.25], [13.75, 30.75], 6.1, CR);                                // J3 BUS OUT (unused)
  for (by = [14, 22, 30, 38]) { p = drp([90, by]); color(BK) translate([p[0], p[1], BOARD_Z0 - 5.7]) cylinder(d = 6.3, h = 5.7, $fn = 24); }   // 4 x 100 uF
  for (k = [0 : 3], j = [0, 1]) drbox([16 + 18.5 * k, 15 + j * 10], [21 + 18.5 * k, 18 + j * 10], 1.2, BK);   // MOSFETs
  color([0.85, 0.72, 0.30]) for (k = [0 : 3], i = [0 : 4], by = [4, 42]) { p = drp([13 + 18.5 * k + 3.5 * i, by]); translate([p[0], p[1], BOARD_Z0 - 0.15]) cylinder(d = 2.3, h = 0.15, $fn = 16); }
  color([0.85, 0.72, 0.30]) for (by = [29.5, 35.5]) { p = drp([102, by]); translate([p[0], p[1], BOARD_Z0 - 0.15]) cylinder(d = 3.2, h = 0.15, $fn = 16); }   // J1 12 V holes
  for (p = DR_HP) standoff_down(p[0], p[1]);
}

module brain() {
  translate([BR_X0, BR_Y0, 0]) {
    color([0.10, 0.20, 0.50]) translate([0, 0, BOARD_Z0]) cube([64, 58, 1.6]);
    color([0.75, 0.75, 0.78]) translate([12, 58 - 16.5, BOARD_Z0 - 3.2]) cube([18, 12, 3.2]); // ESP32-C3 module can
    color([0.10, 0.10, 0.12]) translate([12, 58 - 4.5, BOARD_Z0 - 0.8]) cube([18, 4.5, 0.8]); // antenna (keep-out)
    color([0.70, 0.70, 0.72]) translate([64 - 8, 20, BOARD_Z0 - 3.3]) cube([8, 9, 3.3]);   // USB-C
    color([0.95, 0.95, 0.92]) {
      translate([4, 3, BOARD_Z0 - 9.5]) cube([16, 6, 9.5]);    // XH 6 bus
      translate([26, 3, BOARD_Z0 - 9.5]) cube([21, 6, 9.5]);   // XH 8 panel
    }
  }
  for (h = BR_HOLES) standoff_down(BR_X0 + h[0], BR_Y0 + h[1]);
}

module panel_pcb() {
  // board, switches (bodies on the front face), LEDs, JST on the back, standoffs to the face bar
  color([0.22, 0.30, 0.14]) translate([PCB_FX - 1.6, PNL_Y0, pz(PNL_H)]) cube([1.6, PNL_W, PNL_H]);
  for (b = PNL_BTN) {
    color([0.80, 0.80, 0.80]) translate([PCB_FX, PNL_Y0 + b - 3, ROW_Z - 3]) cube([3.5, 6, 6]);
    color([0.12, 0.12, 0.12]) translate([PCB_FX + 3.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 3.5, h = L - TA - 0.5 - PCB_FX - 3.5, $fn = 16);
    color([0.12, 0.12, 0.12]) translate([L - TA - 0.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 6, h = TA + 1.3, $fn = 32); // cap
  }
  for (k = [0 : 1]) color(k == 0 ? [0.2, 1.0, 0.35] : [0.25, 0.55, 1.0]) translate([PCB_FX, PNL_Y0 + PNL_LED[k] - 2.5, ROW_Z - 1]) cube([0.8, 5, 2]);
  color([0.95, 0.95, 0.92]) translate([PCB_FX - 1.6 - PNL_PLUG, PNL_Y0 + PNL_J1 - 11.2, ROW_Z - 3]) cube([PNL_PLUG, 22.4, 6]);   // J1 + plug + bend
  color([0.85, 0.85, 0.80]) for (h = PNL_HOLE) translate([PCB_FX, PNL_Y0 + h, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 5, h = L - TA - 0.5 - PCB_FX, $fn = 24);
  color([0.88, 0.92, 0.95, 0.6]) translate([L - TA - 0.5, PNL_Y0 - 4, ROW_Z - 6]) cube([0.5, PNL_W + 8, 12]);   // silicone membrane
}

module power_bay() {
  color(C_AL) difference() {
    translate([SUB_X0, W - T - PLATE_T, SUB_Z0]) cube([SUB_X1 - SUB_X0, PLATE_T, SUB_Z1 - SUB_Z0]);
    translate([GX_X, W - T - 5, BAY_ZC]) rotate([-90, 0, 0]) cylinder(d = 16, h = 10, $fn = 32);
    translate([SW_X, W - T - 5, BAY_ZC]) rotate([-90, 0, 0]) cylinder(d = 20, h = 10, $fn = 32);
  }
  // GX16 socket (front in the recess, body inside)
  color([0.72, 0.72, 0.75]) translate([GX_X, W - T, BAY_ZC]) rotate([-90, 0, 0]) {
    cylinder(d = 19, h = 2.5, $fn = 32);
    cylinder(d = 16, h = 10, $fn = 32);
    translate([0, 0, -PLATE_T - 14]) cylinder(d = 14, h = 14, $fn = 32);
  }
  // round sealed rocker switch
  color([0.12, 0.12, 0.12]) translate([SW_X, W - T, BAY_ZC]) rotate([-90, 0, 0]) {
    cylinder(d = 23.5, h = 3, $fn = 40);
    translate([0, 0, -PLATE_T - 22]) cylinder(d = 19.5, h = 22, $fn = 32);
  }
  color([0.85, 0.15, 0.12]) translate([SW_X - 6, W - T + 3, BAY_ZC - 4]) cube([12, 1.2, 8]);
}

module cabling() {
  // strip leads: up past the right plate end to the driver strip holes (J4-J7, front edge)
  r = RUNS[len(RUNS) - 1];
  for (i = [0 : 3]) let(h = drp([13 + 18.5 * i + 7, 42])) color([0.30, 0.30, 0.32])
    wpath([[r[1] - 2, sy(i), LED_Z + 1], [L - CLEAT_X1 - WIRE_GAP / 2, sy(i), LED_Z + 1],
           [L - CLEAT_X1 - WIRE_GAP / 2, sy(i), PLATE_Z1 + 4], [h[0], sy(i), PLATE_Z1 + 4],
           [h[0], h[1] - 3, BOARD_Z0 - 3]], 3.5);
  // 12 V: GX16 -> rocker -> driver J1
  color([0.85, 0.10, 0.10]) wpath([[GX_X, W - T - PLATE_T - 14, BAY_ZC + 3], [SW_X, W - T - PLATE_T - 22, BAY_ZC + 3],
                                   [drp([102, 29.5])[0], drp([102, 29.5])[1], BOARD_Z0 - 3]], 2.6);
  color([0.10, 0.10, 0.10]) wpath([[GX_X, W - T - PLATE_T - 14, BAY_ZC - 3], [drp([102, 35.5])[0], drp([102, 35.5])[1], BOARD_Z0 - 3]], 2.6);
  // bus cable driver <-> brain, panel cable brain <-> panel
  color([0.95, 0.80, 0.20]) wpath([[DR_X0 - DR_PLUG, drp([0, 16.75])[1], BOARD_Z0 - 3], [DR_X0 - DR_PLUG - 4, drp([0, 16.75])[1], BOARD_Z0 - 9],
                                   [DR_X0 - DR_PLUG - 4, DR_Y0 - 4, BOARD_Z0 - 9], [BR_X0 + 12, DR_Y0 - 4, BOARD_Z0 - 9], [BR_X0 + 12, BR_Y0 + 6, BOARD_Z0 - 9]], 2.2);
  color([0.60, 0.40, 0.90]) wpath([[BR_X0 + 36, BR_Y0 + 6, BOARD_Z0 - 9], [BR_X1 + 8, W / 2, ROW_Z + 2],
                                   [PCB_FX - 11, PNL_Y0 + PNL_J1, ROW_Z]], 2.2);
}

module electronics() { driver(); brain(); panel_pcb(); power_bay(); cabling(); }

/* =====================================================================
   Assembly with explode / section support
   ===================================================================== */
EXP = view == "exploded";
SEC = view == "section";
SEC_X = (DR_X0 + DR_X1) / 2 - 12;
// keep only a 2 mm slice at SEC_X (difference keeps the child colors in preview)
module clipx() { difference() { children(); translate([-10, -400, -400]) cube([SEC_X - 1 + 10, W + 800, ALL_H + 800]);
                                 translate([SEC_X + 1, -400, -400]) cube([L + 10, W + 800, ALL_H + 800]); } }
module slab() { translate([SEC_X - 1, -400, -400]) cube([2, W + 800, ALL_H + 800]); }
// sc = single color used for multi-color parts in the section view
module P(c, ex = [0, 0, 0], cut = true, sc = [0.5, 0.5, 0.5]) {
  translate(EXP ? ex : [0, 0, 0])
    if (SEC && cut) color(c == undef ? sc : c) render() intersection() { children(); slab(); }
    else if (c == undef) children();
    else color(c) children();
}

HIDE_TOP = view == "elec";
module assembly(win = true, top = true) {
  P(C_WOOD, [0, -90, 0]) front_panel();
  P(C_WOOD, [0, 90, 0]) back_panel();
  P(C_WOOD, [-50, 0, 0]) end_panel(false);
  P(C_WOOD, [50, 0, 0]) end_panel(true);
  if (top && !HIDE_TOP) P(C_WOOD, [0, 0, 150]) top_panel();
  P(C_WOOD2, [0, 0, -25]) cleats();
  P(C_WOOD2, [0, 0, 40]) ledgers();
  P(C_WOOD2, [0, 0, 80]) brace();
  P(undef, [0, 0, -55], sc = C_PLATE) plates();
  if (SEC) for (i = [0 : 3]) {
    color([0.96, 0.96, 0.94]) translate([SEC_X - 1, sy(i) - STRIPS[i][2] / 2, LED_Z + 1.2]) cube([2, STRIPS[i][2], STRIP_T - 1.2]);
    color(STRIPS[i][1]) translate([SEC_X - 1, sy(i) - 2.5, LED_Z]) cube([2, 5, 1.2]);
  } else P(undef, [0, 0, -85]) strips();
  if (win) P(undef, [0, 0, -140], sc = [0.55, 0.75, 0.95]) window();
  P(C_AL, [-110, 0, -50]) bottom_L(false);
  P(C_AL, [110, 0, -50]) bottom_L(true);
  if (!HIDE_TOP) {
    P(C_AL, [-110, 0, 200]) top_L(false);
    P(C_AL, [110, 0, 200]) top_L(true);
    P(C_AL, [0, 0, 260]) tube();
  }
  P(C_BAR, [-150, 0, 0]) face_bar(false);
  P(C_BAR, [150, 0, 0]) face_bar(true);
  if (!EXP && !SEC) screwheads();
  if (!HIDE_TOP) P(undef, [0, 0, 0], sc = C_MESH) mesh();
  if (!SEC) P(undef, [0, 0, -170], false) felt();
  if (show_elec) { if (SEC) P(undef, sc = [0.08, 0.38, 0.16]) driver(); else P(undef, [0, 0, 110], false) electronics(); }
  if (show_hooks && !HIDE_TOP) P(undef, [0, 0, 330], sc = C_STEEL) for (e = EYES) eye(e);
}

/* =====================================================================
   Labels
   ===================================================================== */
FONT = "Liberation Sans:style=Bold";
module ltx(p, s, t, h = "left") { color(C_TEXT) translate(p) rotate([90, 0, 90]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module lty(p, s, t, h = "center") { color(C_TEXT) translate(p) rotate([90, 0, 180]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltz(p, s, t, h = "center", c = C_TEXT) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltb(p, s, t, h = "center") { color(C_TEXT) translate(p) mirror([0, 1, 0]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ln(a, b, d = 0.6) { color(C_RED) hull() { translate(a) cube(d, center = true); translate(b) cube(d, center = true); } }
function f3(v) = round(v * 1000) / 1000;
function fin(mm) = str(f3(mm / IN), " in (", round(mm * 10) / 10, " mm)");

// beam cones (120 deg) in the section plane, drawn down to the water side
module beams() {
  d = LED_Z - WIN_Z0 + 0.9 * IN;
  for (i = [0 : 3]) color(C_BEAM) translate([SEC_X + 2, 0, 0]) rotate([90, 0, 90]) linear_extrude(0.3)
    polygon([[sy(i) - EMIT, LED_Z], [sy(i) + EMIT, LED_Z], [sy(i) + EMIT + d * tan(60), LED_Z - d], [sy(i) - EMIT - d * tan(60), LED_Z - d]]);
  // clearance rays from the outer strips past the wood corner
  for (s = [[sy(0) - EMIT, -1], [sy(3) + EMIT, 1]]) {
    p = [SEC_X + 3, s[0], LED_Z];
    ln(p, [SEC_X + 3, s[0] + s[1] * d * tan(60), LED_Z - d], 0.5);
  }
}

module section_labels() {
  X = SEC_X + 4;
  s = 3.0;
  ltx([X, W / 2 + 30, ALL_H + 30], 5.5, str("CROSS-SECTION  ", L_in, " in hood (through the driver, seen from the right end)"), "center");
  // left callouts (text right-aligned at y = L0)
  L0 = -16;
  co = [[[W / 2 - TUBE / 2, HOOD_H + TUBE / 2], ALL_H + 12, "1/2 in square aluminum tube over the exhaust slot"],
        [[CH / 2, TOP_Z - 2], ALL_H, "1/2 in plywood top, 3/8 in 45 deg chamfers"],
        [[T / 2, TOP_U - 10], TOP_U - 2, "1/2 in plywood front"],
        [[T + LEDG / 2, PLATE_Z1 + LEDG / 2], TOP_U - 14, "1/2 x 1/2 in ledger (plate screws into it)"],
        [[sy(0) - 9, PLATE_Z1 - 0.8], PLATE_Z1 + 6, "0.063 in aluminum LED plate (top black, bottom white)"],
        [[sy(0) - 3, LED_Z + 1], LED_Z - 2, "strip LED face"],
        [[T / 2, WIN_Z1 + GASK / 2], WIN_Z1 - 10, "1/16 in foam gasket + #6 screws every ~6 in"],
        [[0.9 * IN, (WIN_Z0 + WIN_Z1) / 2], WIN_Z0 - 22, "0.093 in clear acrylic window (removable)"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.45); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  // right callouts (text at y = R0)
  R0 = W + 16;
  cr = [[[W / 2 + TUBE / 2 + 2, TOP_Z + 1], ALL_H + 12, "exhaust slot under the tube (LED zones only)"],
        [[DR_Y0 + 15, BOARD_Z0 + 1], ALL_H, str("driver on M3 x ", SO_H, " mm standoffs")],
        [[(DR_Y0 + DR_Y1) / 2 + 10, BOARD_Z0 - 0.5], TOP_U - 2, "driver rev B: parts down, <= 6.1 mm"],
        [[W - T / 2, (VENT_Z0 + VENT_Z1) / 2], TOP_U - 14, "1/2 in plywood back (inlet vents, see rear view)"],
        [[W - 1.3 * IN, (PLATE_Z1 + TOP_U) / 2], PLATE_Z1 + 6, str("upper chamber ", f3((TOP_U - PLATE_Z1) / IN), " in")],
        [[W - INSET + 4, LED_Z - 4], LED_Z - 8, str("air gap ", f3((LED_Z - WIN_Z1) / IN), " in LED to window")],
        [[W - LA / 2, 0.5], WIN_Z0 - 22, "bottom plane: L-angle = window bottom"]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.45); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  // strip names and spacing
  for (i = [0 : 3]) ltx([X, sy(i), LED_Z - 0.5 * IN], 2.3, STRIPS[i][0], "center");
  for (i = [0 : 2]) {
    ln([X, sy(i), -26], [X, sy(i + 1), -26], 0.4);
    for (yy = [sy(i), sy(i + 1)]) ln([X, yy, -23], [X, yy, -29], 0.4);
    ltx([X, (sy(i) + sy(i + 1)) / 2, -31.5], 2.4, str(f3(PITCH / IN), " in"), "center");
  }
  ln([X, T, -38], [X, sy(0), -38], 0.4);
  ltx([X, T - 2, -42], 2.4, str(f3(INSET / IN), " in strip to wall (min ", f3(REQ_IN / IN), ")"), "left");
  ltx([X, W / 2, -50], 3.0, "yellow = 120 deg beam of each strip; red = outer edge rays: they clear the wood corner", "center");
  ltx([X, W / 2, -57], 3.0, str("heights: window top ", f3(WIN_Z1 / IN), " / LED ", f3(LED_Z / IN), " / plate top ", f3(PLATE_Z1 / IN),
      " / top underside ", f3(TOP_U / IN), " / L-angle top ", f3(HOOD_H / IN), " / tube top ", f3(ALL_H / IN), " in"), "center");
  ltx([X, W / 2, -65], 3.6, str("overall ", f3(W / IN), " in (", round(W), " mm) wide  x  ", f3(HOOD_H / IN), " in (", round(HOOD_H),
      " mm) tall, ", f3(ALL_H / IN), " in (", round(ALL_H), " mm) over the tube"), "center");
}

module end_labels() {
  X = L + 3;
  s = 3.2;
  ltx([X, W / 2, ALL_H + 30], 5.5, str("RIGHT END (control end), ", L_in, " in hood"), "center");
  co = [[[W / 2, HOOD_H + TUBE / 2], ALL_H + 16, "1/2 in square tube, full length", true],
        [[W - CH - 10, HOOD_H - 8], HOOD_H + 2, "top L-angle 1 x 1 x 1/8 in (wraps top corners)", false],
        [[W - 12, ROW_Z], ROW_Z, "1/8 x 1/2 in aluminum face bar", false],
        [[W - 10, LA / 2], LA / 2, "bottom L-angle (rests on the rim lip)", false],
        [[W / 2, -1], -12, "felt pad 1/16 in", true],
        [[PNL_Y0 + 25, ROW_Z + 3], HOOD_H - 4, "buttons + LED windows (panel PCB behind)", true]];
  for (c = co) {
    e = c[3] ? -14 : W + 14;
    ln([X, c[0][0], c[0][1]], [X, e, c[1]]);
    ltx([X, e + (c[3] ? -2 : 2), c[1]], s, c[2], c[3] ? "right" : "left");
  }
  ltx([X, W / 2, -26], 4, str(f3(W / IN), " in wide  x  ", f3(HOOD_H / IN), " in (", f3(ALL_H / IN), " in over the tube)"), "center");
}

module panel_labels() {
  X = L + 1;
  // vinyl legend on the top L-angle leg, just above the band
  for (i = [0 : 3]) ltx([X, PNL_Y0 + PNL_BTN[i], BAND_Z1 + 3.6], i < 2 ? 2.0 : 3.4, PNL_BTN_NAME[i], "center");
  for (i = [0 : 1]) ltx([X, PNL_Y0 + PNL_LED[i], BAND_Z1 + 3.6], 1.7, PNL_LED_NAME[i], "center");
  ltx([X + 2, W / 2, ALL_H + 30], 3.6, "CONTROL PANEL (right end) - legend: black vinyl on the top L-angle", "center");
  ltx([X + 2, W / 2, -8], 2.4, "caps: 6 mm round, 0.8 mm proud; LED windows 3 x 6 mm; M3 button-head screws at the ends", "center");
  ltx([X + 2, W / 2, -13], 2.4, "0.5 mm clear silicone membrane behind the bar seals all 8 holes", "center");
}

module top_labels() {
  z = ALL_H + 22;
  ltz([L / 2, W + 34, z], 22, str("TOP VIEW - ", L_in, " in hood (front edge at the bottom, control end at the right)"));
  for (e = EYES) ltz([e, W + 12, z], 13, "eye bolt");
  for (s = SLOTS) ltz([(s[0] + s[1]) / 2, -16, z], 13, "3/8 in exhaust slot under the tube");
  ltz([L - 0.5 * IN, -16, z], 13, "top L", "center");
  ltz([0.5 * IN, -16, z], 13, "top L", "center");
  ltz([L - 5.5 * IN, -16, z], 13, "electronics below");
  ltz([L / 2, -40, z], 15, str("tube 1/2 in square x ", f3(L / IN), " in, screwed to both top L-angles; chamfered top edges 3/8 in"));
}

module rear_labels() {
  y = W + 30;
  lty([(GX_X + SW_X) / 2, y, -14], 3.4, "recessed power bay: 12 V IN (GX16, locking) + sealed rocker");
  lty([GX_X, y, BAY_Z1 + 10], 3, "12 V IN");
  lty([SW_X, y, BAY_Z1 + 10], 3, "ON / OFF");
  lty([BAY_X0 - 5.5 * IN, y, VENT_Z1 + 10], 3, "inlet vent slots 3/8 x 3 in (fiberglass mesh inside)");
  lty([L - 0.5 * IN, y, -14], 3, "right / control end");
}

module bottom_labels() {
  z = WIN_Z0 - 10;
  ltb([L / 2, W + 40, z], 16, str("BOTTOM VIEW - ", L_in, " in hood, window clear", SPLIT ? str(", ", gap_in, " in center gap") : ""));
  for (r = RUNS) ltb([(r[0] + r[1]) / 2, -26, z], 14, str("LED run ", f3((r[1] - r[0]) / IN), " in"));
  if (SPLIT) ltb([L / 2, -60, z], 12, "gap: jumpers wire both halves in parallel");
  ltb([LA / 2, W / 2, z], 9, "L");
  ltb([L - LA / 2, W / 2, z], 9, "L");
}

module elec_labels() {
  z = TOP_U + 4;
  WH = [0.95, 0.95, 0.95];
  ltz([(DR_X0 + DR_X1) / 2, DR_Y0 + 25, z], 5, "DRIVER rev B 108 x 46", c = WH);
  ltz([(BR_X0 + BR_X1) / 2, BR_Y0 + 29, z], 5, "BRAIN 64 x 58", c = WH);
  ltz([(BR_X0 + BR_X1) / 2, W + 6, z], 3.4, "antenna edge at the wood back; plate 27 mm below");
  ltz([(GX_X + SW_X) / 2, W + 6, z], 3.4, "power bay: GX16 + rocker");
  ltz([L - 1.6 * IN, 5, z], 3.4, "panel PCB at the end", "center");
  ltz([DR_X0 - 2.6 * IN, sy(1) + 4, z], 3.6, "LED plate (black top)", c = WH);
  ltz([DR_X0 - 2.6 * IN, sy(1) - 4, z], 3.0, "strip leads come up past the right plate end", c = WH);
  ltz([(DR_X0 - 3.6 * IN + L) / 2, -10, z], 5, "ELECTRONICS ON TOP OF THE LED PLATE (top panel, tube and top L-angles removed)");
  ltz([(DR_X0 - 3.6 * IN + L) / 2, -19, z], 3.8, "boards hang upside down from the top panel on M3 x 6 mm standoffs; parts face the plate");
}

/* =====================================================================
   Cut sheet (2D)
   ===================================================================== */
TXT = 0.32 * IN;
module t2(p, t, s = TXT, h = "left", v = "baseline") { translate(p) text(t, size = s, font = FONT, halign = h, valign = v); }
module slot2d(len, w) { hull() { translate([-len / 2 + w / 2, 0]) circle(d = w, $fn = 24); translate([len / 2 - w / 2, 0]) circle(d = w, $fn = 24); } }
module dimh(x0, x1, y, lab) {
  translate([x0, y - 0.4]) square([x1 - x0, 0.8]);
  for (x = [x0, x1]) translate([x - 0.4, y - 4]) square([0.8, 8]);
  t2([(x0 + x1) / 2, y + 2.5], lab, TXT * 0.8, "center");
}
module dimv(y0, y1, x, lab) {
  translate([x - 0.4, y0]) square([0.8, y1 - y0]);
  for (y = [y0, y1]) translate([x - 4, y - 0.4]) square([8, 0.8]);
  translate([x - 3, (y0 + y1) / 2]) rotate(90) text(lab, size = TXT * 0.8, font = FONT, halign = "center", valign = "bottom");
}
ANNOT = view == "cutsheet" || view == "cuttext";
module sheet_part(p, w, h, title, note = "", dims = true) {
  translate(p) {
    if (view != "cuttext") children();
    if (ANNOT) {
      if (dims) { dimh(0, w, h + 7, fin(w)); dimv(0, h, -7, fin(h)); }
      t2([0, h + 7 + TXT * 1.5], title, TXT * 1.05);
      if (note != "") t2([w + 8, h / 2], note, TXT * 0.8, "left", "center");
    }
  }
}

// 2D part outlines. Origins: lower-left of the part as drawn.
module front_2d() { square([L - 2 * TA, WALL_H]); }
module back_2d() {   // inside face, control end at the right
  difference() {
    square([L - 2 * TA, WALL_H]);
    for (c = VENTS) translate([c - TA, (VENT_Z0 + VENT_Z1) / 2 - Z_WOOD]) slot2d(VENT_L, VENT_Z1 - VENT_Z0);
    translate([BAY_X0 - TA, BAY_Z0 - Z_WOOD]) square([BAY_X1 - BAY_X0, BAY_Z1 - BAY_Z0]);
  }
}
module end_2d(right) {   // outside face; front edge at the left
  difference() {
    square([W - 2 * T, WALL_H]);
    if (right) {
      hull() for (b = [PNL_BTN[0], PNL_BTN[3]]) translate([PNL_Y0 + b - T, ROW_Z - Z_WOOD]) circle(d = 0.375 * IN, $fn = 32);
      for (b = PNL_LED) translate([PNL_Y0 + b - T, ROW_Z - Z_WOOD]) circle(d = 0.25 * IN, $fn = 32);
      for (b = PNL_HOLE) translate([PNL_Y0 + b - T, ROW_Z - Z_WOOD]) circle(d = SO_HOLE, $fn = 32);
    }
  }
}
module top_2d() {   // seen from above, front edge at the bottom
  difference() {
    square([L - 2 * TA, W]);
    for (s = SLOTS) translate([s[0] - TA, W / 2 - SLOT_W / 2]) square([s[1] - s[0], SLOT_W]);
    for (e = EYES) translate([e - TA, W / 2]) circle(d = 0.75 * IN, $fn = 40);
    for (p = DR_HP) translate([p[0] - TA, p[1]]) circle(d = 4.0, $fn = 16);
    for (h = BR_HOLES) translate([BR_X0 + h[0] - TA, BR_Y0 + h[1]]) circle(d = 4.0, $fn = 16);
    for (x = [0.6 * IN, L - 0.6 * IN], y = [1 * IN, W - 1 * IN]) translate([x - TA, y]) circle(d = 2.4, $fn = 12);
    for (x = TUBE_SCREWS) translate([x - TA, W / 2]) circle(d = 2.8, $fn = 12);
  }
}
module cleat_2d() { square([W - 2 * T, CLEAT_W]); }
module brace_2d() {
  difference() {
    square([W - 2 * T, TOP_U - PLATE_Z1]);
    for (y = [W / 2 - 1.2 * IN, W / 2 + 1.2 * IN]) translate([y - T, (TOP_U - PLATE_Z1) / 2]) circle(d = 0.75 * IN, $fn = 32);
  }
}
module window_2d() {
  difference() {
    square([WX1 - WX0, W]);
    for (x = WIN_SCREWS, y = [T / 2, W - T / 2]) translate([x - WX0, y]) circle(d = 4.8, $fn = 16);
  }
}
module plate_2d(p) {
  difference() {
    square([p[1] - p[0], PY1 - PY0]);
    for (x = plate_screws(p), y = [T + LEDG / 2, W - T - LEDG / 2]) translate([x - p[0], y - PY0]) circle(d = 3.8, $fn = 16);
  }
}
module bar_2d(right) {   // seen from outside, front edge at the left
  difference() {
    square([W, BAND_Z1 - BAND_Z0]);
    if (right) {
      for (b = PNL_BTN) translate([PNL_Y0 + b, ROW_Z - BAND_Z0]) circle(d = 0.25 * IN, $fn = 32);
      for (b = PNL_LED) translate([PNL_Y0 + b - 3, ROW_Z - BAND_Z0 - 1.5]) square([6, 3]);
      for (b = PNL_HOLE) translate([PNL_Y0 + b, ROW_Z - BAND_Z0]) circle(d = 3.4, $fn = 16);
    }
  }
}
module sub_2d() {   // seen from outside (rear)
  difference() {
    square([SUB_X1 - SUB_X0, SUB_Z1 - SUB_Z0]);
    translate([SUB_X1 - GX_X, BAY_ZC - SUB_Z0]) circle(d = 16, $fn = 40);
    translate([SUB_X1 - SW_X, BAY_ZC - SUB_Z0]) circle(d = 20, $fn = 40);
    for (x = [0.2 * IN, SUB_X1 - SUB_X0 - 0.2 * IN], z = [0.25 * IN, SUB_Z1 - SUB_Z0 - 0.25 * IN]) translate([x, z]) circle(d = 3.0, $fn = 12);
  }
}
// L-angles unfolded: lower strip = horizontal flange (seen from below), upper strip = vertical leg (seen from outside)
module bL_2d() {
  difference() {
    square([W, 2 * LA]);
    for (y = [0.25 * IN, 2 * IN, W - 2 * IN, W - 0.25 * IN]) translate([y, LA - (X_IN / 2 + TA / 2)]) circle(d = 3.8, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([y, LA + 0.55 * IN]) circle(d = 3.8, $fn = 16);
  }
  if (ANNOT) translate([0, LA - 0.2]) square([W, 0.4]);
}
module tL_2d() {
  difference() {
    square([W - 2 * CH, 2 * LA]);
    for (x = [TUBE_SCREWS[0], TUBE_SCREWS[1]]) translate([W / 2 - CH, LA - x]) circle(d = 4.8, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([y - CH, LA - 0.6 * IN]) circle(d = 3.8, $fn = 16);
    for (y = [1 * IN, W - 1 * IN]) translate([y - CH, LA + (LA - 0.3 * IN)]) circle(d = 3.8, $fn = 16);
  }
  if (ANNOT) translate([0, LA - 0.2]) square([W - 2 * CH, 0.4]);
}
module tube_2d() {
  difference() {
    square([L, TUBE]);
    for (x = TUBE_SCREWS) translate([x, TUBE / 2]) circle(d = 0.375 * IN, $fn = 24);
    for (e = EYES) translate([e, TUBE / 2]) circle(d = 6.6, $fn = 16);
  }
}

function cum(v, i) = i <= 0 ? 0 : cum(v, i - 1) + v[i - 1];
module cutsheet() {
  G = 1.7 * IN;
  hs = [WALL_H, WALL_H, W, W, PY1 - PY0, TUBE];
  Y = [for (i = [0 : len(hs)]) cum(hs, i) + i * G];
  sheet_part([0, Y[0]], L - 2 * TA, WALL_H, "A  Front - 1/2 in plywood, 1 pc", "plain; ease the outside edges") front_2d();
  sheet_part([0, Y[1]], L - 2 * TA, WALL_H, "B  Back - 1/2 in plywood, 1 pc (inside face, control end right)",
             str("vents 3/8 x 3 in; power bay ", f3((BAY_X1 - BAY_X0) / IN), " x ", f3((BAY_Z1 - BAY_Z0) / IN), " in")) back_2d();
  sheet_part([0, Y[2]], L - 2 * TA, W, "D  Top - 1/2 in plywood, 1 pc (from above, front edge down)",
             "chamfer 3/8 in x 45 deg on both long top edges; blind: eye counterbores 3/4 x 3/8 in deep, M3 insert pilots 4 mm") top_2d();
  sheet_part([0, Y[3]], WX1 - WX0, W, "H  Window - 0.093 in clear extruded acrylic, 1 pc", "3/16 in holes; keep the film on until installed") window_2d();
  for (k = [0 : len(PLATES) - 1]) {
    p = PLATES[k];
    sheet_part([k * (PLATES[0][1] - PLATES[0][0] + 2.2 * IN), Y[4]], p[1] - p[0], PY1 - PY0,
               str(len(PLATES) > 1 ? str("J", k + 1) : "J", "  LED plate - 0.063 in 5052 aluminum"), k == len(PLATES) - 1 ? "#6 holes into the ledgers" : "") plate_2d(p);
  }
  sheet_part([0, Y[5]], L, TUBE, "P  Tube - 1/2 in square aluminum, 1 pc (top view)",
             "3/8 in access holes top wall / 3/16 in bottom wall at the ends; 17/64 in through at the eye bolts") tube_2d();
  // row of small parts
  y7 = Y[6];
  sw = W + 1.5 * IN;
  sheet_part([0, y7], W - 2 * T, WALL_H, "C1  Left end - ply") end_2d(false);
  sheet_part([sw, y7], W - 2 * T, WALL_H, "C2  Right end - ply (outside face)") end_2d(true);
  sheet_part([2 * sw, y7], W - 2 * T, CLEAT_W, "E  End cleats x2 - ply") cleat_2d();
  if (SPLIT) sheet_part([3 * sw, y7], W - 2 * T, TOP_U - PLATE_Z1, "G  Center brace - ply") brace_2d();
  y8 = y7 + 2 * LA + G;
  sheet_part([0, y8], W, BAND_Z1 - BAND_Z0, "K1  Face bar L (blank)") bar_2d(false);
  sheet_part([sw, y8], W, BAND_Z1 - BAND_Z0, "K2  Face bar right (outside)") bar_2d(true);
  sheet_part([2 * sw, y8], SUB_X1 - SUB_X0, SUB_Z1 - SUB_Z0, "N  Bay plate - 0.063 Al") sub_2d();
  y9 = y8 + 2 * LA + G * 0.6;
  sheet_part([0, y9], W, 2 * LA, "L1  Bottom L x2 (unfolded)") bL_2d();
  sheet_part([sw + 0.5 * IN, y9], W - 2 * CH, 2 * LA, "L2  Top L x2 (unfolded)", "lower half = flange, upper half = leg") tL_2d();
  if (view == "cutparts" || view == "cuttext")   // identical page bounds for both layers
    for (p = [[-3 * IN, -1.5 * IN], [max(L, 4 * sw) + 30 * IN, y9 + 2 * LA + 4 * IN]]) translate(p) square(0.05);
  if (ANNOT) {
    t2([0, y9 + 2 * LA + 2.6 * IN], str("AquaLight hood ", L_in, " in - cut sheet (1:1, mm units). Overall ", f3(L / IN), " x ", f3(W / IN),
       " x ", f3(HOOD_H / IN), " in (", f3(ALL_H / IN), " in over the tube)."), TXT * 1.3);
    t2([0, y9 + 2 * LA + 1.5 * IN], str("Ledgers 1/2 x 1/2 in: front ", len(LEDGER_F), " pc, back ", len(LEDGER_B), " pc (see README). Strip runs ",
       len(RUNS), " x ", f3(RUN / IN), " in. Holes: #6 = 3.8 mm, #10 = 4.8 mm, M3 = 3.4 mm."), TXT);
  }
}

/* =====================================================================
   View dispatcher
   ===================================================================== */
if (view == "assembled" || view == "exploded") assembly();
else if (view == "section") { assembly(); beams(); section_labels(); }
else if (view == "end")     { assembly(); end_labels(); }
else if (view == "panel")   { assembly(); panel_labels(); }
else if (view == "top")     { assembly(); top_labels(); }
else if (view == "rear")    { assembly(); rear_labels(); }
else if (view == "bottom")  { assembly(); bottom_labels(); }
else if (view == "elec")    { assembly(); elec_labels(); }
else if (view == "cap")     { cylinder(d = 6, h = 3.2, $fn = 48); translate([0, 0, 3.2]) scale([1, 1, 0.27]) sphere(d = 6, $fn = 48); }
else if (view == "cutsheet" || view == "cutparts" || view == "cuttext") cutsheet();
else if (view == "cutdxf") cutsheet();

// numbers for render.py / README (printed on every run)
echo(str("DIMS L=", L_in, " W=", f3(W / IN), " HOOD_H=", f3(HOOD_H / IN), " ALL_H=", f3(ALL_H / IN), " LED_Z=", f3(LED_Z / IN),
         " WIN_Z1=", f3(WIN_Z1 / IN), " PLATE_Z1=", f3(PLATE_Z1 / IN), " INSET=", f3(INSET / IN), " REQ=", f3(REQ_IN / IN),
         " PITCH=", f3(PITCH / IN), " RUN=", f3(RUN / IN), " RUNS=", len(RUNS), " WIN=", f3((WX1 - WX0) / IN), "x", f3(W / IN),
         " PLATE=", f3((PLATES[0][1] - PLATES[0][0]) / IN), "x", f3((PY1 - PY0) / IN), " VENTS=", len(VENTS),
         " SLOTLEN=", f3((SLOTS[0][1] - SLOTS[0][0] + (SPLIT ? SLOTS[1][1] - SLOTS[1][0] : 0)) / IN),
         " LEDGER_F=", [for (s = LEDGER_F) f3((s[1] - s[0]) / IN)], " LEDGER_B=", [for (s = LEDGER_B) f3((s[1] - s[0]) / IN)],
         " WIN_SCREWS=", len(WIN_SCREWS) * 2, " BAND=", f3((BAND_Z1 - BAND_Z0) / IN), " ROW_Z=", f3(ROW_Z / IN)));
echo(str("DRIVER rev B x=", f3(DR_X0 / IN), "-", f3(DR_X1 / IN), " y=", round(DR_Y0), "-", round(DR_Y1), "mm PLUG_X0=", f3((DR_X0 - DR_PLUG) / IN),
         " PARTS_TO_PLATE=", round((BOARD_Z0 - 6.1 - PLATE_Z1) * 10) / 10, "mm HOLES=", [for (p = DR_HP) [f3(p[0] / IN), round(p[1] * 10) / 10]],
         " GAP_TO_BRAIN=", round((BR_X0 - DR_X1) * 10) / 10, " SUB_X=", [f3(SUB_X0 / IN), f3(SUB_X1 / IN)], " SLOT_W=", round(SLOT_W * 10) / 10,
         " SLOTS=", [for (sl = SLOTS) [f3(sl[0] / IN), f3(sl[1] / IN)]], " EYES=", [for (e = EYES) f3(e / IN)], " TUBE_SCREWS=", [for (x = TUBE_SCREWS) f3(x / IN)]));
echo(str("PANEL rev D BTN_Y=", [for (b = PNL_BTN) f3((PNL_Y0 + b) / IN)], " LED_Y=", [for (b = PNL_LED) f3((PNL_Y0 + b) / IN)], " M3_Y=", [for (b = PNL_HOLE) f3((PNL_Y0 + b) / IN)],
         " J1_PLUG_X=", [round(PCB_FX - 1.6 - PNL_PLUG - L), round(PCB_FX - 1.6 - L)], " J1_Y=", [round(PNL_Y0 + 70.6), round(PNL_Y0 + 93)], " J1_Z=", [round(ROW_Z - 3), round(ROW_Z + 3)],
         " BRAIN_X1=", round(BR_X1 - L), " BRAIN_Y=", [round(BR_Y0), round(BR_Y1)], " BOARD_Z0=", round(BOARD_Z0), " PLATE_Z1=", round(PLATE_Z1), " CLEAT_X=", [round(-CLEAT_X1), round(-X_IN)], " ROW_Z=", f3(ROW_Z / IN)));
