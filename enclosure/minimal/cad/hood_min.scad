// =====================================================================
//  AquaLight MINIMAL hood: parametric OpenSCAD model
//  Units: millimeters internally; user inputs are in inches.
//
//  Construction: four 1 x 1 x 1/8 in aluminum L-angles form the base
//  (vertical leg = wall, horizontal leg = bottom flange, pointing in).
//  A 1/4 in plywood top sits on the walls, held by short L-angle brackets
//  (cut from the same stock). Two 0.063 in aluminum plates (4 in wide) lie
//  on the plywood over long slots: the LED strips stick to their undersides
//  and the plates shed the heat to the room. A 1/2 in square tube runs on
//  top (stiffener + hook points). The acrylic window screws up against the
//  bottom flanges on a foam gasket. Electronics hang from the plywood in a
//  "bay" with no LEDs: the center (over the tank brace) on split hoods,
//  the control end on short hoods.
//
//  Views (-D 'view="..."'):
//    assembled exploded section end corner top bottom rear elec panel cap
//    cutsheet (2D, dimensioned SVG)  cutparts / cuttext (SVG layers)
//    cutdxf   (2D outlines only, DXF)
// =====================================================================

/* ---------------- user parameters ---------------- */
L_in          = 48;     // overall length: 18, 24 or 48
W_in          = 6.0;    // overall front-to-back width
split_over_in = 36;     // longer hoods: two strip runs with the bay in the center
bay_in        = 4.5;    // LED-free electronics bay (center on split hoods)
margin_in     = 0.75;   // strip start to the outer end face
pitch_in      = 0.625;  // strip center spacing (all four, centered)
plate_black   = true;   // plate top painted flat black (thermal, see README)
view          = "assembled";
show_elec     = true;
show_hooks    = true;

/* ---------------- stock / design constants ---------------- */
IN      = 25.4;
L       = L_in * IN;
W       = W_in * IN;
TA      = IN / 8;          // L-angle wall
LA      = IN;              // L-angle leg
BRV     = 0.75 * IN;       // bracket vertical leg, trimmed from 1 in
PLY_T   = 6.0;             // 1/4 in Baltic birch (6 mm)
PLATE_T = 1.6;             // 0.063 in 5052 / 6061 aluminum
TUBE    = IN / 2;
TUBE_T  = IN / 16;
STRIP_T = 2.0;
WIN_T   = 3.0;             // 1/8 in clear acrylic
GASK    = 0.8;             // 1/16 in foam tape, compressed

Z_PLY0  = LA;              // plywood rests on the wall tops
Z_PLY1  = Z_PLY0 + PLY_T;
Z_PL0   = Z_PLY1;          // plate underside
Z_PL1   = Z_PL0 + PLATE_T;
Z_TB1   = Z_PL1 + TUBE;
LED_Z   = Z_PL0 - STRIP_T; // LED emitting face
WIN_Z1  = -GASK;
WIN_Z0  = WIN_Z1 - WIN_T;
HOOD_H  = Z_PL1 - WIN_Z0;  // body height (window bottom to plate top)
ALL_H   = Z_TB1 - WIN_Z0;  // over the tube
H_CLIP  = LED_Z - TA;      // LED face above the flange tops

APT0 = LA;  APT1 = W - LA;                 // window aperture (flange inner edges)
PL_Y0 = 1.0 * IN;  PL_Y1 = W - 1.0 * IN;   // plates: 4.0 in wide
SL_Y0 = 1.25 * IN; SL_Y1 = W - 1.25 * IN;  // plywood slots: 3.5 in wide (1/4 in lap)
SO   = IN / 16;                            // slot overrun past each strip end
LAP  = IN / 4;

SPLIT = L_in > split_over_in;
M     = margin_in * IN;
CUT   = 3 * IN;                            // strip cut multiple (3 LEDs at 1/in, 6 at 2/in)
RUN   = floor((L - 2 * M - bay_in * IN) / (SPLIT ? 2 : 1) / CUT + 1e-6) * CUT;
RUNS  = SPLIT ? [[M, M + RUN], [L - M - RUN, L - M]] : [[M, M + RUN]];
BAY   = SPLIT ? [M + RUN, L - M - RUN] : [M + RUN, L - M];
BC    = (BAY[0] + BAY[1]) / 2;
SLOTS = [for (r = RUNS) [r[0] - SO, r[1] + SO]];
PLATES = SPLIT ? [[0, RUNS[0][1] + SO + LAP], [RUNS[1][0] - SO - LAP, L]] : [[0, RUNS[0][1] + SO + LAP]];

PITCH = pitch_in * IN;
function sy(i) = W / 2 + (i - 1.5) * PITCH;
EMIT  = 2.5;
STRIPS = [["WHITE",      [1.00, 0.95, 0.80], 10, 1],
          ["RGB",        [1.00, 0.35, 0.35], 10, 1],
          ["RGBW front", [0.55, 0.75, 1.00], 10, 2],
          ["RGBW back",  [0.65, 1.00, 0.65], 10, 2]];
// share of a long Lambertian strip's light that passes the aperture directly
function th(d) = atan(d / H_CLIP);
function direct(y) = (sin(th(y - APT0)) + sin(th(APT1 - y))) / 2;

/* ---------------- fasteners and holes ---------------- */
ZBW   = (LA - BRV + LA - TA) / 2;          // bracket-to-wall screw height
UBP   = 0.65 * IN;                         // bracket-to-plywood screw, from the outer face
BRK_F = SPLIT ? [2.5 * IN, L / 2 + 2.75 * IN, L - 2.5 * IN] : [2.5 * IN, BAY[0] - 0.75 * IN];
BRK_B = SPLIT ? [2.5 * IN, L / 2 - 2.75 * IN, L - 2.5 * IN] : [2.5 * IN, BAY[0] - 2.75 * IN];
BRK_E = [0.75 * IN, W - 0.75 * IN];
NBRK  = len(BRK_F) + len(BRK_B) + 4;
WS_U  = 0.4 * IN;                          // window screws from the outer face
WS_N  = ceil((L - 3 * IN) / (8 * IN));
WSX   = [for (i = [0 : WS_N]) 1.5 * IN + i * (L - 3 * IN) / WS_N];
NWS   = 2 * len(WSX) + 2;
TS    = [0.4 * IN, L - 0.4 * IN];          // tube screws (#8-32 through tube, plate, plywood)
HOOKS = [1.5 * IN, L - 1.5 * IN];          // 1/4 in cross holes through the tube = hook points
PZ    = (TA + LA) / 2;                     // centers of parts in the 1 in walls
POW   = SPLIT ? [BAY[1] + 0.6 * IN, BAY[1] + 1.6 * IN] : [BAY[0] - 1.6 * IN, BAY[0] - 0.6 * IN]; // GX16, rocker
VENTS = SPLIT ? [6 * IN, L - 6 * IN] : [L / 2 - 3 * IN];
function plate_screws(p) = let(outer = p[0] < 1 ? 0.4 * IN : L - 0.4 * IN,
                               bay = p[0] < 1 ? p[1] - LAP / 2 : p[0] + LAP / 2)
  [[outer, 1.75 * IN], [outer, W - 1.75 * IN], [bay, 1.2 * IN], [bay, W - 1.2 * IN]];

/* ---------------- electronics (bay) ---------------- */
SO_H  = 6;                                 // M3 x 6 mm F-F standoffs under the plywood
BRD_Z1 = Z_PLY0 - SO_H;  BRD_Z0 = BRD_Z1 - 1.6;
BR_X0 = BC - 32;  BR_Y0 = 32;              // brain 64 x 58, antenna on the FRONT 64 mm edge
DR_X0 = BC - 50;  DR_Y0 = 94;              // driver 100 x 50, terminals on the back edge
BR_HOLES = [[3.6, 3.6], [64 - 3.6, 3.6], [3.6, 58 - 3.6], [64 - 3.6, 58 - 3.6]];
DR_HOLES = [[3.5, 3.5], [100 - 3.5, 3.5], [3.5, 50 - 3.5], [100 - 3.5, 50 - 3.5]];
BOARD_HOLES = concat([for (h = BR_HOLES) [BR_X0 + h[0], BR_Y0 + h[1]]], [for (h = DR_HOLES) [DR_X0 + h[0], DR_Y0 + h[1]]]);
// panel PCB 88 x 22 mm behind the right end wall leg; component face toward the wall
PNL_Y0 = W / 2 - 44;
ROW_Z  = LA - 7;                           // PCB top edge under the plywood, row 7 mm below it
PCB_FX = L - TA - 0.5 - 13;                // component face (13 mm plungers reach the membrane)
PNL_BTN = [12, 25, 38, 51];
PNL_LED = [63, 72];
PNL_HOLE = [3.6, 84.4];
PNL_BTN_NAME = ["POWER", "MODE", "+", "\u2212"];
PNL_LED_NAME = ["STATUS", "NET"];

/* ---------------- colors ---------------- */
C_WOOD  = [0.30, 0.19, 0.12];
C_WOODU = [0.88, 0.87, 0.84];             // plywood underside, painted white
C_AL    = [0.80, 0.81, 0.83];
C_AL2   = [0.70, 0.71, 0.74];             // brackets (same metal, shaded)
C_PLATE = plate_black ? [0.13, 0.13, 0.14] : [0.84, 0.85, 0.87];
C_WIN   = view == "bottom" ? [0.75, 0.90, 1.0, 0.12] : [0.70, 0.88, 1.00, 0.30];
C_GASK  = [0.08, 0.08, 0.08];
C_STEEL = [0.66, 0.67, 0.70];
C_NYL   = [0.10, 0.10, 0.11];
C_TEXT  = [0.10, 0.10, 0.12];
C_RED   = [0.85, 0.15, 0.10];
C_BEAM  = [1.00, 0.85, 0.20, 0.30];

/* =====================================================================
   Placement helpers. Wall-local frame: s = along the wall, u = inward
   from the outer face, z = up. k: 0 front, 1 back, 2 left end, 3 right end
   ===================================================================== */
module wframe(k) {
  if (k == 0) children();
  else if (k == 1) translate([0, W, 0]) mirror([0, 1, 0]) children();
  else if (k == 2) multmatrix([[0, 1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]]) children();
  else translate([L, 0, 0]) multmatrix([[0, -1, 0, 0], [1, 0, 0, 0], [0, 0, 1, 0]]) children();
}
function wpos(k, s, u) = k == 0 ? [s, u] : k == 1 ? [s, W - u] : k == 2 ? [u, s] : [L - u, s];
function brk(k) = k == 0 ? BRK_F : k == 1 ? BRK_B : BRK_E;
module along(s0, s1) { translate([s0, 0, 0]) rotate([90, 0, 90]) linear_extrude(s1 - s0) children(); }
module hole_u(s, z, d, cs = 0) {           // through the leg (along u), countersunk on the outside
  translate([s, -1, z]) rotate([-90, 0, 0]) cylinder(d = d, h = TA + 2, $fn = 20);
  if (cs > 0) translate([s, -0.01, z]) rotate([-90, 0, 0]) cylinder(d1 = cs, d2 = d, h = (cs - d) / 2, $fn = 20);
}
module hole_z(s, u, d) { translate([s, u, -1]) cylinder(d = d, h = TA + 2, $fn = 20); }

/* =====================================================================
   3D parts
   ===================================================================== */
module Lprof() { polygon([[0, 0], [LA, 0], [LA, TA], [TA, TA], [TA, LA], [0, LA]]); }

module wall(k) {
  long = k < 2;
  wframe(k) difference() {
    if (long) along(0, L) Lprof();
    else union() {
      translate([TA, 0, 0]) cube([W - 2 * TA, TA, LA]);            // leg
      translate([LA, 0, 0]) cube([W - 2 * LA, LA, TA]);            // flange, notched 7/8 in at each end
    }
    for (s = brk(k)) hole_u(s, ZBW, 4.3, 8.6);                     // bracket screws, countersunk
    if (long) for (s = WSX) hole_z(s, WS_U, 3.6);                  // window screws, tapped 8-32
    else hole_z(W / 2, WS_U, 3.6);
    if (k == 1) {
      translate([POW[0], -1, PZ]) rotate([-90, 0, 0]) cylinder(d = 16, h = TA + 2, $fn = 40);
      translate([POW[1] - 10.5, -1, PZ - 7.5]) cube([21, TA + 2, 15]);
      for (v = VENTS) translate([v, -1, PZ]) rotate([-90, 0, 0]) cylinder(d = 12.5, h = TA + 2, $fn = 32);
    }
    if (k == 3) {
      for (b = PNL_BTN) hole_u(PNL_Y0 + b, ROW_Z, 0.25 * IN);
      for (b = PNL_LED) translate([PNL_Y0 + b - 3, -1, ROW_Z - 1.5]) cube([6, TA + 2, 3]);
      for (b = PNL_HOLE) hole_u(PNL_Y0 + b, ROW_Z, 3.4, 6.6);
    }
  }
}

module bracket(k, s) {
  wframe(k) difference() {
    translate([s - IN / 2, 0, 0]) rotate([90, 0, 90]) linear_extrude(IN)
      polygon([[TA, LA], [TA + LA, LA], [TA + LA, LA - TA], [2 * TA, LA - TA], [2 * TA, LA - BRV], [TA, LA - BRV]]);
    translate([s, 0, ZBW]) rotate([-90, 0, 0]) cylinder(d = 3.6, h = 3 * TA, $fn = 16);
    translate([s, UBP, LA - 2 * TA]) cylinder(d = 3.6, h = 3 * TA, $fn = 16);
  }
}
module brackets() { for (k = [0 : (SEC ? 1 : 3)]) for (s = brk(k)) bracket(k, s); }

module ply() {
  difference() {
    translate([0, 0, Z_PLY0]) cube([L, W, PLY_T]);
    for (s = SLOTS) translate([s[0], SL_Y0, Z_PLY0 - 1]) cube([s[1] - s[0], SL_Y1 - SL_Y0, PLY_T + 2]);
    for (k = [0 : 3]) for (s = brk(k)) let(p = wpos(k, s, UBP)) translate([p[0], p[1], Z_PLY0 - 1]) {
      cylinder(d = 4.3, h = PLY_T + 2, $fn = 16);
      translate([0, 0, PLY_T + 1 - 2.2]) cylinder(d1 = 4.3, d2 = 8.6, h = 2.2, $fn = 20);
    }
    for (x = TS) translate([x, W / 2, Z_PLY0 - 1]) cylinder(d = 4.3, h = PLY_T + 2, $fn = 16);
    for (h = BOARD_HOLES) translate([h[0], h[1], Z_PLY0 - 1]) {
      cylinder(d = 3.4, h = PLY_T + 2, $fn = 16);
      translate([0, 0, PLY_T + 1 - 1.7]) cylinder(d1 = 3.4, d2 = 6.8, h = 1.7, $fn = 20);
    }
  }
}
module ply_under() { color(C_WOODU) difference() { translate([0, 0, Z_PLY0 - 0.05]) cube([L, W, 0.3]);
  for (s = SLOTS) translate([s[0], SL_Y0, Z_PLY0 - 1]) cube([s[1] - s[0], SL_Y1 - SL_Y0, 3]); } }

module plate(p) {
  difference() {
    translate([p[0], PL_Y0, Z_PL0]) cube([p[1] - p[0], PL_Y1 - PL_Y0, PLATE_T]);
    for (x = TS) if (x > p[0] && x < p[1]) translate([x, W / 2, Z_PL0 - 1]) cylinder(d = 4.3, h = PLATE_T + 2, $fn = 16);
    for (q = plate_screws(p)) translate([q[0], q[1], Z_PL0 - 1]) cylinder(d = 3.6, h = PLATE_T + 2, $fn = 16);
  }
}
module plate_under(p) { color([0.92, 0.92, 0.91]) translate([p[0], SL_Y0, Z_PL0 - 0.05]) cube([p[1] - p[0], SL_Y1 - SL_Y0, 0.2]); }

module tube() {
  difference() {
    translate([0, W / 2 - TUBE / 2, Z_PL1]) cube([L, TUBE, TUBE]);
    translate([-1, W / 2 - TUBE / 2 + TUBE_T, Z_PL1 + TUBE_T]) cube([L + 2, TUBE - 2 * TUBE_T, TUBE - 2 * TUBE_T]);
    for (x = TS) translate([x, W / 2, Z_PL1 - 1]) {
      cylinder(d = 4.3, h = TUBE, $fn = 16);
      translate([0, 0, TUBE - TUBE_T - 0.5]) cylinder(d = 0.375 * IN, h = TUBE_T + 2, $fn = 24);
    }
    for (x = HOOKS) translate([x, W / 2 - TUBE, Z_PL1 + TUBE / 2]) rotate([-90, 0, 0]) cylinder(d = 6.6, h = 2 * TUBE, $fn = 20);
  }
}
module tube_plugs() { color(C_NYL) for (x = [-1.2, L]) translate([x, W / 2 - TUBE / 2, Z_PL1]) cube([1.2, TUBE, TUBE]); }

module hook(x) {   // stainless S-hook / cable loop through the cross hole
  color(C_STEEL) translate([x, W / 2, Z_PL1 + TUBE / 2 + 7.7]) rotate([0, 90, 0]) rotate_extrude($fn = 40) translate([10, 0]) circle(d = 2.6, $fn = 12);
  color([0.25, 0.25, 0.27]) translate([x, W / 2, Z_PL1 + TUBE / 2 + 17]) cylinder(d = 1.6, h = 45, $fn = 8);
}

module window() {
  color(C_WIN) difference() {
    translate([IN / 32, IN / 32, WIN_Z0]) cube([L - IN / 16, W - IN / 16, WIN_T]);
    for (x = WSX, y = [WS_U, W - WS_U]) translate([x, y, WIN_Z0 - 1]) cylinder(d = 6.35, h = WIN_T + 2, $fn = 20);
    for (x = [WS_U, L - WS_U]) translate([x, W / 2, WIN_Z0 - 1]) cylinder(d = 6.35, h = WIN_T + 2, $fn = 20);
  }
}
module gasket() {   // 3/8 in closed-cell foam tape on the flange bottoms, inboard of the screws
  color(C_GASK) {
    for (y = [0.6 * IN, W - 0.975 * IN]) translate([0.6 * IN, y, WIN_Z1]) cube([L - 1.2 * IN, 0.375 * IN, GASK]);
    for (x = [0.6 * IN, L - 0.975 * IN]) translate([x, 0.6 * IN, WIN_Z1]) cube([0.375 * IN, W - 1.2 * IN, GASK]);
  }
}
module thumbscrews() {
  color(C_NYL) for (p = concat([for (x = WSX, y = [WS_U, W - WS_U]) [x, y]], [[WS_U, W / 2], [L - WS_U, W / 2]]))
    translate([p[0], p[1], WIN_Z0 - 4.8]) { cylinder(d = 12, h = 4.8, $fn = 24); translate([0, 0, 4.8]) cylinder(d = 4.1, h = 3 + GASK + WIN_T + 2.5, $fn = 12); }
  color([0.92, 0.92, 0.90]) for (x = [0.5 * IN, L - 0.5 * IN], y = [0.75 * IN, W - 0.75 * IN]) translate([x, y, WIN_Z0 - 6.4]) cylinder(d = 11, h = 6.4, $fn = 24);  // bumper feet
}

module strips() {
  for (r = RUNS, i = [0 : 3]) {
    st = STRIPS[i];
    color([0.96, 0.96, 0.94]) translate([r[0], sy(i) - st[2] / 2, LED_Z + 1.2]) cube([r[1] - r[0], st[2], STRIP_T - 1.2]);
    n = round((r[1] - r[0]) / IN * st[3]);
    color(st[1]) for (k = [0 : n - 1]) translate([r[0] + (k + 0.5) * (r[1] - r[0]) / n - 2.5, sy(i) - 2.5, LED_Z]) cube([5, 5, 1.2]);
  }
}

module screwheads() {
  color(C_STEEL) {
    for (k = [0 : 3]) for (s = brk(k)) {
      wframe(k) translate([s, -0.3, ZBW]) rotate([-90, 0, 0]) cylinder(d = 8.4, h = 0.4, $fn = 24);
      p = wpos(k, s, UBP); translate([p[0], p[1], Z_PLY1 - 0.1]) cylinder(d = 8.4, h = 0.4, $fn = 24);
    }
    for (x = TS) translate([x, W / 2, Z_TB1 - TUBE_T - 2.6]) cylinder(d = 7.5, h = 2.6, $fn = 24);
    for (p = PLATES) for (q = plate_screws(p)) translate([q[0], q[1], Z_PL1]) cylinder(d = 6.5, h = 1.8, $fn = 20);
    for (h = BOARD_HOLES) translate([h[0], h[1], Z_PLY1 - 0.1]) cylinder(d = 6.4, h = 0.3, $fn = 20);
    for (b = PNL_HOLE) translate([L - 0.1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 6.3, h = 0.4, $fn = 20);
    for (x = TS) translate([x, W / 2, Z_PLY0 - 4]) cylinder(d = 9.5, h = 4, $fn = 6);  // nylock under the plywood
  }
}

/* ---------------- electronics ---------------- */
module standoff(x, y) { color([0.85, 0.85, 0.80]) translate([x, y, BRD_Z1]) cylinder(d = 5.5, h = SO_H, $fn = 6); }
module driver() {
  // J1 (power) on the end nearest the input; strip terminals J4-J7 on the back edge
  jx = POW[0] > BC ? 100 - 13 : 3;
  translate([DR_X0, DR_Y0, 0]) {
    color([0.08, 0.38, 0.16]) translate([0, 0, BRD_Z0]) cube([100, 50, 1.6]);
    color([0.10, 0.55, 0.25]) {
      translate([jx, 50 - 11, BRD_Z0 - 12]) cube([10.2, 9, 12]);
      for (k = [0 : 3]) translate([(POW[0] > BC ? 2 : 16) + k * 20.5, 50 - 9, BRD_Z0 - 10]) cube([17.5, 8, 10]);
    }
    color([0.85, 0.75, 0.25]) translate([jx + 1, 24, BRD_Z0 - 12]) cube([8, 11, 12]);
    color([0.15, 0.15, 0.18]) translate([30, 16, BRD_Z0 - 11]) cylinder(d = 10, h = 11, $fn = 24);
    color([0.95, 0.95, 0.92]) translate([58, 3, BRD_Z0 - 9.5]) cube([16, 6, 9.5]);
    color([0.10, 0.10, 0.10]) translate([44, 14, BRD_Z0 - 1.2]) cube([10, 6, 1.2]);
  }
  for (h = DR_HOLES) standoff(DR_X0 + h[0], DR_Y0 + h[1]);
}
module brain() {
  translate([BR_X0, BR_Y0, 0]) {
    color([0.10, 0.20, 0.50]) translate([0, 0, BRD_Z0]) cube([64, 58, 1.6]);
    color([0.75, 0.75, 0.78]) translate([23, 4.5, BRD_Z0 - 3.2]) cube([18, 12, 3.2]);   // ESP32-C3 module
    color([0.10, 0.10, 0.12]) translate([23, 0, BRD_Z0 - 0.8]) cube([18, 4.5, 0.8]);    // PCB antenna, front edge
    color([0.70, 0.70, 0.72]) translate([0, 24, BRD_Z0 - 3.3]) cube([8, 9, 3.3]);        // USB-C
    color([0.95, 0.95, 0.92]) {
      translate([6, 58 - 9, BRD_Z0 - 9.5]) cube([16, 6, 9.5]);    // XH 6 bus (to driver)
      translate([38, 58 - 9, BRD_Z0 - 9.5]) cube([21, 6, 9.5]);   // XH 8 panel
    }
  }
  for (h = BR_HOLES) standoff(BR_X0 + h[0], BR_Y0 + h[1]);
}
module antenna_zone() { color([0.2, 0.6, 1.0, 0.25]) translate([BR_X0 + 18, BR_Y0 - 8, BRD_Z0 - 4]) cube([28, 12, Z_PLY0 - BRD_Z0 + 4]); }

module panel_pcb() {
  color([0.22, 0.30, 0.14]) translate([PCB_FX - 1.6, PNL_Y0, LA - 22]) cube([1.6, 88, 22]);
  for (b = PNL_BTN) {
    color([0.80, 0.80, 0.80]) translate([PCB_FX, PNL_Y0 + b - 3, ROW_Z - 3]) cube([3.5, 6, 6]);
    color([0.12, 0.12, 0.12]) translate([PCB_FX + 3.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 3.5, h = L - TA - 0.5 - PCB_FX - 3.5, $fn = 16);
    color([0.12, 0.12, 0.12]) translate([L - TA - 0.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 6, h = TA + 1.3, $fn = 32);
  }
  for (k = [0 : 1]) color(k == 0 ? [0.2, 1.0, 0.35] : [0.25, 0.55, 1.0]) translate([PCB_FX, PNL_Y0 + PNL_LED[k] - 2.5, ROW_Z - 1]) cube([0.8, 5, 2]);
  color([0.95, 0.95, 0.92]) translate([PCB_FX - 1.6 - 7, PNL_Y0 + 33, LA - 17]) cube([7, 22, 6]);
  color([0.85, 0.85, 0.80]) for (h = PNL_HOLE) translate([PCB_FX, PNL_Y0 + h, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 5.5, h = L - TA - 0.5 - PCB_FX, $fn = 6);
  color([0.88, 0.92, 0.95, 0.6]) translate([L - TA - 0.5, PNL_Y0 - 3, ROW_Z - 5]) cube([0.5, 94, 10]);
}

module power_parts() {
  // GX16-2 socket and mini rocker in the back wall leg; ePTFE vent plugs
  color([0.72, 0.72, 0.75]) translate([POW[0], W, PZ]) rotate([90, 0, 0]) {
    translate([0, 0, -2.5]) cylinder(d = 19, h = 2.5, $fn = 32);
    translate([0, 0, -9]) cylinder(d = 16, h = 6.5, $fn = 32);
    translate([0, 0, TA]) cylinder(d = 21, h = 2.5, $fn = 6);
    translate([0, 0, TA]) cylinder(d = 14, h = 16, $fn = 32);
  }
  color(C_NYL) translate([POW[1], W, PZ]) rotate([90, 0, 0]) {
    translate([-12, -8.5, -3]) cube([24, 17, 3]);
    translate([-10.5, -7.5, TA]) cube([21, 15, 16]);
  }
  color([0.85, 0.15, 0.12]) translate([POW[1] - 5, W + 3, PZ - 5]) cube([10, 1.5, 10]);
  color([0.25, 0.25, 0.27]) for (v = VENTS) translate([v, W, PZ]) rotate([90, 0, 0]) {
    translate([0, 0, -4]) cylinder(d = 16, h = 4, $fn = 6);
    translate([0, 0, TA]) cylinder(d = 18, h = 3, $fn = 6);
  }
}

module wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) wire(pts[i], pts[i + 1], d); }
module cabling() {
  zc = Z_PLY0 - 2;
  tz = BRD_Z0 - 6;
  // strip leads: from the bay end of each run (left run on split hoods) to J4-J7
  r = RUNS[0];
  for (i = [0 : 3]) color([0.30, 0.30, 0.32])
    wpath([[r[1] - 3, sy(i), LED_Z + 1], [r[1] + 3, sy(i), zc], [DR_X0 + (POW[0] > BC ? 11 : 25) + i * 20.5, DR_Y0 + 56, zc],
           [DR_X0 + (POW[0] > BC ? 11 : 25) + i * 20.5, DR_Y0 + 46, tz]], 2.8);
  // gap jumpers across the bay (split hoods), line to line, along the plywood underside
  if (SPLIT) for (i = [0 : 3]) color([0.85, 0.20, 0.20])
    wpath([[RUNS[0][1] - 2, sy(i) + 2.5, LED_Z + 1], [RUNS[0][1] + 4, sy(i) + 2.5, zc + 1], [RUNS[1][0] - 4, sy(i) + 2.5, zc + 1],
           [RUNS[1][0] + 2, sy(i) + 2.5, LED_Z + 1]], 1.8);
  // 12 V: GX16 -> rocker -> driver J1
  jx = DR_X0 + (POW[0] > BC ? 100 - 8 : 8);
  color([0.85, 0.10, 0.10]) wpath([[POW[0], W - TA - 18, PZ + 3], [POW[1], W - TA - 18, PZ + 3], [jx, DR_Y0 + 44, tz]], 2.4);
  color([0.10, 0.10, 0.10]) wpath([[POW[0], W - TA - 18, PZ - 3], [jx + 3, DR_Y0 + 44, tz - 1]], 2.4);
  // bus driver <-> brain, panel cable brain -> right end (along the front, under the rail)
  color([0.95, 0.80, 0.20]) wpath([[DR_X0 + 66, DR_Y0 + 6, BRD_Z0 - 9], [BR_X0 + 14, BR_Y0 + 52, BRD_Z0 - 9]], 2.0);
  color([0.60, 0.40, 0.90]) wpath([[BR_X0 + 48, BR_Y0 + 52, BRD_Z0 - 9], [BR_X0 + 70, BR_Y0 - 6, zc - 3], [BR_X0 + 70, 0.55 * IN, zc - 3],
                                   [L - 1.3 * IN, 0.55 * IN, zc - 3], [PCB_FX - 9, PNL_Y0 + 44, LA - 14]], 2.0);
}
module electronics() { driver(); brain(); panel_pcb(); power_parts(); cabling(); }

/* =====================================================================
   Assembly, explode and section support
   ===================================================================== */
EXP = view == "exploded";
SEC = view == "section" || view == "end";
SEC_X = view == "end" ? BRK_F[0] : BAY[1] + 0.75 * IN;
module keep() { translate([-50, -500, -500]) cube([SEC_X + 50, W + 1000, 1000]); }
module P(c, ex = [0, 0, 0], sc = [0.5, 0.5, 0.5]) {
  translate(EXP ? ex : [0, 0, 0])
    if (SEC) {
      if (c == undef) intersection() { children(); keep(); } else color(c) intersection() { children(); keep(); }
      cc = c == undef ? sc : c;
      color([cc[0] * 0.78, cc[1] * 0.78, cc[2] * 0.8]) translate([SEC_X, 0, 0]) rotate([90, 0, 90]) linear_extrude(0.8)
        projection(cut = true) multmatrix([[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 0, -SEC_X]]) children();
    }
    else if (c == undef) children();
    else color(c) children();
}
HIDE_TOP = view == "elec" || view == "corner";
module assembly() {
  P(C_AL, [0, -70, 0]) wall(0);
  P(C_AL, [0, 70, 0]) wall(1);
  if (!SEC) P(C_AL, [-70, 0, 0]) wall(2);
  P(C_AL, [70, 0, 0]) wall(3);
  P(C_AL2, [0, 0, 25]) brackets();
  if (!HIDE_TOP) {
    P(C_WOOD, [0, 0, 60]) ply();
    if (!SEC) P(undef, [0, 0, 60]) ply_under();
    P(C_PLATE, [0, 0, 100]) for (p = PLATES) plate(p);
    if (!SEC) P(undef, [0, 0, 100]) for (p = PLATES) plate_under(p);
    P(C_AL, [0, 0, 140]) tube();
    if (!SEC) P(undef, [0, 0, 140]) tube_plugs();
    if (show_hooks && !SEC) P(undef, [0, 0, 190]) for (x = HOOKS) hook(x);
  }
  if (SEC) for (i = [0 : 3], r = RUNS) if (SEC_X > r[0] && SEC_X < r[1]) {
    color([0.96, 0.96, 0.94]) translate([SEC_X - 2, sy(i) - 5, LED_Z + 1.2]) cube([3, 10, STRIP_T - 1.2]);
    color(STRIPS[i][1]) translate([SEC_X - 2, sy(i) - 2.5, LED_Z]) cube([3, 5, 1.2]);
  }
  if (!SEC) P(undef, [0, 0, -30]) strips();
  else if (view == "section") intersection() { strips(); keep(); }
  P(undef, [0, 0, -60], sc = C_GASK) gasket();
  if (view != "bottom") P(undef, [0, 0, -95], sc = [0.55, 0.75, 0.95]) window();
  if (!SEC) P(undef, [0, 0, -95]) thumbscrews();
  else P(undef, sc = C_NYL) thumbscrews();
  if (!EXP && !SEC && !HIDE_TOP) screwheads();
  if (show_elec && view != "end") {
    if (SEC) { driver(); brain(); P(undef, sc = [0.7, 0.7, 0.72]) power_parts(); }
    else P(undef, [0, 0, 20]) electronics();
  }
}

/* =====================================================================
   Labels
   ===================================================================== */
FONT = "Liberation Sans:style=Bold";
module ltx(p, s, t, h = "left") { color(C_TEXT) translate(p) rotate([90, 0, 90]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module lty(p, s, t, h = "center") { color(C_TEXT) translate(p) rotate([90, 0, 180]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltz(p, s, t, h = "center", c = C_TEXT) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltb(p, s, t, h = "center") { color(C_TEXT) translate(p) mirror([0, 1, 0]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ln(a, b, d = 0.6, c = C_RED) { color(c) hull() { translate(a) cube(d, center = true); translate(b) cube(d, center = true); } }
function f3(v) = round(v * 1000) / 1000;
function f2(v) = round(v * 100) / 100;
function fin(mm) = str(f3(mm / IN), " in (", round(mm * 10) / 10, " mm)");
function jn(v, i = 0) = i >= len(v) ? "" : str(f3(v[i] / IN), i < len(v) - 1 ? ", " : "", jn(v, i + 1));

// beams in the section plane: yellow = light that leaves directly, red = 120 deg edge (clipped by the flanges)
module beams() {
  d = LED_Z - WIN_Z0 + 0.8 * IN;
  X = SEC_X + 1.5;
  for (i = [0 : 3]) {
    y = sy(i);
    al = min(60, th(y - APT0));  ar = min(60, th(APT1 - y));
    color(C_BEAM) translate([X, 0, 0]) rotate([90, 0, 90]) linear_extrude(0.3)
      polygon([[y - EMIT, LED_Z], [y + EMIT, LED_Z], [y + EMIT + d * tan(ar), LED_Z - d], [y - EMIT - d * tan(al), LED_Z - d]]);
  }
  for (i = [0, 3]) {
    y = sy(i);  sg = i == 0 ? -1 : 1;
    ln([X + 1, y + sg * EMIT, LED_Z], [X + 1, y + sg * (EMIT + H_CLIP * tan(60)), TA], 0.5);
  }
}

module section_labels() {
  X = SEC_X + 3;
  s = 3.0;
  ltx([X, W / 2 + 10, ALL_H + 24], 5.0, str("CROSS-SECTION  ", L_in, " in minimal hood, ", f2(SEC_X / IN), " in from the left end, seen from the right"), "center");
  ltx([X, W / 2 + 10, ALL_H + 16], 3.2, "(bay electronics and the back power parts are behind the cut)", "center");
  L0 = -18;
  co = [[[W / 2 - TUBE / 2 + 1, Z_PL1 + TUBE / 2], ALL_H + 6, "1/2 in square tube (stiffener, hook holes)"],
        [[PL_Y0 + 6, Z_PL1 - 0.5], Z_PL1 + 4, "0.063 in aluminum plate, 4.0 in wide (heat sink)"],
        [[0.5 * IN, Z_PLY1 - 1], Z_PLY1 - 3, "1/4 in plywood top, 1 in visible each side"],
        [[sy(0) - 4, LED_Z + 0.5], LED_Z - 9, "strips on the plate underside"],
        [[TA + 1.5, LA - 10], LA - 16, "L bracket (1 in L, leg cut to 3/4 in)"],
        [[1.2, LA / 2], 6, "1 x 1 x 1/8 in L: wall + bottom flange"],
        [[0.75 * IN, WIN_Z1 + GASK / 2], -6, "3/8 in foam gasket"],
        [[2 * IN, WIN_Z0 + 1], WIN_Z0 - 6, "1/8 in acrylic window (removable)"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.45); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 18;
  cr = [[[W / 2 + TUBE / 2, Z_TB1 - 2], ALL_H + 6, str("tube top ", f3(ALL_H / IN), " in")],
        [[PL_Y1 - 4, Z_PL1], Z_PL1 + 4, str("plate top ", f3(HOOD_H / IN), " in (body height)")],
        [[W - 0.3 * IN, Z_PLY0 + 2], Z_PLY1 - 3, "neutral-cure silicone at the lap and wall top"],
        [[W - 0.9 * IN, BRD_Z0 - 4], LA - 11, "driver + brain in the bay (behind)"],
        [[W - TA - 18, PZ - 3], PZ - 6, "GX16 input + rocker in the back wall"],
        [[W - 0.4 * IN, WIN_Z0 - 2], WIN_Z0 - 6, "#8-32 nylon thumb screws into tapped flange"]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.45); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  for (i = [0 : 3]) ltx([X + 1, sy(i), LED_Z - 4 - (i % 2) * 3.2], 1.9, STRIPS[i][0], "center");
  // strip spacing and the aperture
  zz = WIN_Z0 - 0.85 * IN - 6;
  for (i = [0 : 2]) {
    ln([X, sy(i), zz], [X, sy(i + 1), zz], 0.4, C_TEXT);
    for (yy = [sy(i), sy(i + 1)]) ln([X, yy, zz + 2.5], [X, yy, zz - 2.5], 0.4, C_TEXT);
    ltx([X, (sy(i) + sy(i + 1)) / 2, zz - 4.5], 2.3, str(f3(PITCH / IN), " in"), "center");
  }
  ln([X, APT0, zz - 10], [X, APT1, zz - 10], 0.4, C_TEXT);
  for (yy = [APT0, APT1]) ln([X, yy, zz - 7.5], [X, yy, zz - 12.5], 0.4, C_TEXT);
  ltx([X, W / 2, zz - 14.5], 2.4, "window opening between the flanges: 4.0 in", "center");
  ltx([X, W / 2, zz - 21], 2.8, str("yellow = light that leaves directly; red = 120 deg beam edge of the outer strips (stopped by the flanges). Direct: outer ",
      round(direct(sy(0)) * 100), " %, inner ", round(direct(sy(1)) * 100), " %"), "center");
  ltx([X, W / 2, zz - 27.5], 2.8, str("heights above the window bottom: flange top ", f3((TA - WIN_Z0) / IN), " / LED ", f3((LED_Z - WIN_Z0) / IN),
      " / plywood top ", f3((Z_PLY1 - WIN_Z0) / IN), " / plate top ", f3(HOOD_H / IN), " / tube top ", f3(ALL_H / IN), " in"), "center");
  ltx([X, W / 2, zz - 34.5], 3.4, str("overall ", f3(W / IN), " in wide x ", f3(HOOD_H / IN), " in (", round(HOOD_H), " mm) tall, ",
      f3(ALL_H / IN), " in (", round(ALL_H), " mm) over the tube"), "center");
}

module end_labels() {
  X = SEC_X + 3;
  s = 2.8;
  ltx([X, W / 2, ALL_H + 22], 4.6, str("BRACKET JOINT - section ", f2(SEC_X / IN), " in from the left end (front and back brackets), seen from the right"), "center");
  L0 = -16;
  co = [[[W / 2 - TUBE / 2, Z_PL1 + TUBE / 2], ALL_H + 6, "tube"],
        [[PL_Y0 + 10, Z_PL1 - 0.5], Z_PL1 + 3, "plate (laps 1/4 in onto the plywood)"],
        [[UBP, Z_PLY1], Z_PLY1 - 2, "#8-32 x 1/2 flat head, countersunk in the plywood"],
        [[UBP, LA - TA / 2], LA - 7, "...into the TAPPED bracket (no nut)"],
        [[2 * TA - 0.5, LA - BRV + 1], LA - 13, "bracket leg trimmed to 3/4 in: clears the flange"],
        [[0, ZBW], ZBW - 6, "#8-32 x 3/8 flat head, countersunk in the wall"],
        [[0.7 * IN, TA / 2], 1, "bottom flange"],
        [[0.7 * IN, WIN_Z1 + GASK / 2], -5, "foam gasket"],
        [[WS_U, WIN_Z0 - 3], WIN_Z0 - 8, "thumb screw (behind the cut)"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = [[[W - UBP, Z_PLY1], Z_PLY1 + 6, "same joint on the back wall"],
        [[W - TA - 4, LA - 12], LA - 10, "1 in bracket length (front, back, both ends)"],
        [[W - 0.6 * IN, 2], 3, str(NBRK, " brackets, 2 screws each, no nuts")],
        [[W - 0.4 * IN, WIN_Z0], WIN_Z0 - 6, "window screws up into the flange"]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  ltx([X, W / 2, WIN_Z0 - 20], 3.0, "Corners: the end L sits between the front and back L legs; its flange is cut back 7/8 in at each end so the bottoms are flush", "center");
  ltx([X, W / 2, WIN_Z0 - 26], 3.0, "End brackets sit in the corners under the plywood rails; every seam gets a bead of neutral-cure silicone", "center");
}

module corner_labels() {
  module lr(p, sz, t) { color(C_TEXT) translate(p) rotate([0, 0, 225]) linear_extrude(0.4) text(t, size = sz, font = FONT, halign = "center", valign = "center"); }
  lr([4.2 * IN, 0.5 * IN, LA + 6], 4.5, "front L (full length)");
  lr([-0.55 * IN, 3.2 * IN, LA], 4.5, "end L");
  lr([0.55 * IN, 3.0 * IN, LA + 6], 3.4, "end flange (cut back 7/8 in at each end)");
  lr([2.6 * IN, 1.45 * IN, LA + 6], 3.6, "front-wall bracket");
  lr([0.75 * IN, 1.55 * IN, LA + 6], 3.6, "corner bracket");
}

module panel_labels() {
  X = L + 1;
  for (i = [0 : 3]) ltx([X, PNL_Y0 + PNL_BTN[i], ROW_Z - 7.5], i < 2 ? 1.9 : 3.0, PNL_BTN_NAME[i], "center");
  for (i = [0 : 1]) ltx([X, PNL_Y0 + PNL_LED[i], ROW_Z - 7.5], 1.6, PNL_LED_NAME[i], "center");
  ltx([X + 2, W / 2, ALL_H + 18], 3.4, "CONTROL PANEL - right end L leg (panel PCB 88 x 22 mm behind it)", "center");
  ltx([X + 2, W / 2, WIN_Z0 - 9], 2.3, "1/4 in button holes, 3 x 6 mm LED slots, M3 flat heads at the ends; legend: black vinyl below the row", "center");
  ltx([X + 2, W / 2, WIN_Z0 - 14], 2.3, "0.5 mm clear silicone membrane inside the leg seals all 8 holes; 6 mm caps 0.8 mm proud", "center");
}

module top_labels() {
  z = ALL_H + 20;
  ltz([L / 2, W + 34, z], 20, str("TOP VIEW - ", L_in, " in minimal hood (front edge at the bottom, control end at the right)"));
  for (x = HOOKS) ltz([x, W + 12, z], 11, "hook hole");
  for (p = PLATES) ltz([(p[0] + p[1]) / 2, sy(0) - 4, z], 11, "4.0 in plate (strips below)", c = [0.95, 0.95, 0.95]);
  ltz([L / 2, -12, z], 12, str("plywood rails 1.0 in visible; tube 1/2 in x ", f3(L / IN), " in, 2 screws (ends)"));
  ltz([BC, W + 12, z], 11, SPLIT ? "bay: wood above the antenna" : "bay (wood top)");
  ltz([L - 0.4 * IN, -32, z], 10, "panel end", "center");
}

module bottom_labels() {
  z = WIN_Z0 - 10;
  ltb([L / 2, W + 34, z], 16, str("BOTTOM VIEW - ", L_in, " in, window not drawn", SPLIT ? ", electronics bay over the tank brace" : ", electronics bay at the control end"));
  for (r = RUNS) ltb([(r[0] + r[1]) / 2, -18, z], 12, str("LED run ", f3((r[1] - r[0]) / IN), " in"));
  ltb([BC, -18, z], 11, str("bay ", f3((BAY[1] - BAY[0]) / IN), " in"));
  if (SPLIT) ltb([L / 2, -40, z], 10, "short jumpers bridge each strip line to line across the bay (one feed per strip)");
  ltb([L / 2, W + 14, z], 10, str(NWS, " nylon thumb screws; 4 bumper feet; flanges leave a 4.0 in wide window"));
}

module rear_labels() {
  y = W + 30;
  lty([POW[0], y, -14], 9, "12 V IN (GX16-2)", "left");
  lty([POW[1], y, -14], 9, "ON / OFF", "right");
  for (v = VENTS) lty([v, y, -14], 9, "ePTFE vent plug");
  lty([L / 2, y, Z_TB1 + 16], 14, str("REAR - ", L_in, " in (seen from the back, control end at the left)"));
}

module elec_labels() {
  z = Z_PLY1 + 4;
  WH = [0.95, 0.95, 0.95];
  ltz([DR_X0 + 50, DR_Y0 + 25, z], 5, "DRIVER 100 x 50", c = WH);
  ltz([BR_X0 + 32, BR_Y0 + 33, z], 5, "BRAIN 64 x 58", c = WH);
  ltz([BR_X0 + 32, BR_Y0 - 14, z], 3.2, "antenna edge (front): over the clear window, wood above");
  ltz([POW[0] + 6, W + 7, z], 3.2, "GX16 + rocker", "left");
  ltz([BC, W + 18, z], 4.6, str("ELECTRONICS BAY ", f3((BAY[1] - BAY[0]) / IN), " in (plywood, plates, tube removed)"));
  ltz([BC, W + 11, z], 3.2, "boards hang from the plywood on M3 x 6 mm standoffs, parts down; leads to J4-J7");
  for (r = RUNS) ltz([r[1] < BC ? r[1] - 0.8 * IN : r[0] + 0.8 * IN, -7, z], 3.2, r[1] < BC ? "left run" : "right run", "center");
}

/* =====================================================================
   Cut sheet (2D)
   ===================================================================== */
TXT = 0.30 * IN;
module t2(p, t, s = TXT, h = "left", v = "baseline") { translate(p) text(t, size = s, font = FONT, halign = h, valign = v); }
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
module sheet_part(p, w, h, title, note = "", dims = true, note2 = "") {
  translate(p) {
    if (view != "cuttext") children();
    if (ANNOT) {
      if (dims) { dimh(0, w, h + 7, fin(w)); dimv(0, h, -7, fin(h)); }
      t2([0, h + 7 + TXT * 1.5], title, TXT * 1.05);
      if (note != "") t2([w + 8, h / 2 + (note2 == "" ? 0 : TXT * 0.7)], note, TXT * 0.8, "left", "center");
      if (note2 != "") t2([w + 8, h / 2 - TXT * 0.7], note2, TXT * 0.8, "left", "center");
    }
  }
}
module c2(p, d) { translate(p) circle(d = d, $fn = 24); }

module ply_2d() {   // from above, front edge at the bottom
  difference() {
    square([L, W]);
    for (s = SLOTS) translate([s[0], SL_Y0]) square([s[1] - s[0], SL_Y1 - SL_Y0]);
    for (k = [0 : 3]) for (s = brk(k)) c2(wpos(k, s, UBP), 4.3);
    for (x = TS) c2([x, W / 2], 4.3);
    for (h = BOARD_HOLES) c2(h, 3.4);
    for (p = PLATES) for (q = plate_screws(p)) c2(q, 2.0);
  }
}
module plate_2d(p) {
  difference() {
    square([p[1] - p[0], PL_Y1 - PL_Y0]);
    for (x = TS) if (x > p[0] && x < p[1]) c2([x - p[0], W / 2 - PL_Y0], 4.3);
    for (q = plate_screws(p)) c2([q[0] - p[0], q[1] - PL_Y0], 3.6);
  }
}
module window_2d() {
  difference() {
    square([L - IN / 16, W - IN / 16]);
    for (x = WSX, y = [WS_U, W - WS_U]) c2([x - IN / 32, y - IN / 32], 6.35);
    for (x = [WS_U, L - WS_U]) c2([x - IN / 32, W / 2 - IN / 32], 6.35);
  }
}
// L-angles unfolded: lower half = flange seen from below (fold line at y = LA), upper half = leg seen from outside
module long_2d(k) {
  difference() {
    square([L, 2 * LA]);
    for (s = brk(k)) c2([s, LA + ZBW], 4.3);
    for (s = WSX) c2([s, LA - WS_U], 3.6);
    if (k == 1) {
      c2([POW[0], LA + PZ], 16);
      translate([POW[1] - 10.5, LA + PZ - 7.5]) square([21, 15]);
      for (v = VENTS) c2([v, LA + PZ], 12.5);
    }
  }
  if (ANNOT) translate([0, LA - 0.2]) square([L, 0.4]);
}
module end_2d(right) {   // seen from outside; front edge at the left (right end) / at the right (left end)
  difference() {
    union() { translate([0, LA]) square([W - 2 * TA, LA]); translate([LA - TA, 0]) square([W - 2 * LA, LA]); }
    for (s = BRK_E) c2([s - TA, LA + ZBW], 4.3);
    c2([W / 2 - TA, LA - WS_U], 3.6);
    if (right) {
      for (b = PNL_BTN) c2([PNL_Y0 + b - TA, LA + ROW_Z], 0.25 * IN);
      for (b = PNL_LED) translate([PNL_Y0 + b - TA - 3, LA + ROW_Z - 1.5]) square([6, 3]);
      for (b = PNL_HOLE) c2([PNL_Y0 + b - TA, LA + ROW_Z], 3.4);
    }
  }
  if (ANNOT) translate([0, LA - 0.2]) square([W - 2 * TA, 0.4]);
}
module bracket_2d() {   // unfolded: lower = horizontal leg (1 in), upper = vertical leg (3/4 in)
  difference() {
    square([IN, LA + BRV]);
    c2([IN / 2, LA - (UBP - TA)], 3.6);
    c2([IN / 2, LA + (LA - ZBW)], 3.6);
  }
  if (ANNOT) translate([0, LA - 0.2]) square([IN, 0.4]);
}
module tube_2d() {   // top face (lower strip) and front side face (upper strip)
  difference() {
    union() { square([L, TUBE]); translate([0, TUBE + 6]) square([L, TUBE]); }
    for (x = TS) c2([x, TUBE / 2], 0.375 * IN);
    for (x = HOOKS) c2([x, TUBE + 6 + TUBE / 2], 6.6);
  }
}

function cum(v, i) = i <= 0 ? 0 : cum(v, i - 1) + v[i - 1];
module cutsheet() {
  G = 1.8 * IN;
  hs = [W, W, PL_Y1 - PL_Y0, 2 * LA, 2 * LA, 2 * TUBE + 6];
  Y = [for (i = [0 : len(hs)]) cum(hs, i) + i * G];
  sheet_part([0, Y[0]], L, W, "A  Top - 1/4 in (6 mm) Baltic birch, 1 pc (from above, front edge down)",
             str("slots 3.5 in wide x ", f3((SLOTS[0][1] - SLOTS[0][0]) / IN), " in, from x = ", jn([for (s = SLOTS) s[0]]), " in"),
             note2 = "holes: #8 brackets + tube 4.3 mm, countersink top; M3 boards 3.4 mm, countersink top; #6 plate pilots 2.0 mm") ply_2d();
  sheet_part([0, Y[1]], L - IN / 16, W - IN / 16, "B  Window - 1/8 in clear extruded acrylic, 1 pc",
             "1/4 in holes (thermal clearance); keep the film on until installed") window_2d();
  for (k = [0 : len(PLATES) - 1]) {
    p = PLATES[k];
    sheet_part([k * (PLATES[0][1] - PLATES[0][0] + 2.4 * IN), Y[2]], p[1] - p[0], PL_Y1 - PL_Y0,
               str(len(PLATES) > 1 ? str("C", k + 1) : "C", "  Plate - 0.063 in aluminum, 4.0 in wide"),
               k == len(PLATES) - 1 ? "#8 tube screw 4.3 mm; #6 3.6 mm" : "") plate_2d(p);
  }
  sheet_part([0, Y[3]], L, 2 * LA, "D  Front wall - 1 x 1 x 1/8 in L, 1 pc (unfolded: flange below the line, leg above)",
             str("leg: brackets at x = ", jn(BRK_F), " in, ", f3(ZBW / IN), " in up, 4.3 mm countersunk"),
             note2 = str("flange: tap 8-32 at x = ", jn(WSX), " in, ", f3(WS_U / IN), " in from the outside")) long_2d(0);
  sheet_part([0, Y[4]], L, 2 * LA, "E  Back wall - same L, 1 pc (x from the hood's LEFT end, as for the front)",
             str("brackets x = ", jn(BRK_B), "; GX16 16 mm at ", f3(POW[0] / IN), "; rocker 21 x 15 mm at ", f3(POW[1] / IN),
                 "; vent 12.5 mm at ", jn(VENTS), " in; all ", f3(PZ / IN), " in up"),
             note2 = "flange: same tapped holes as the front") long_2d(1);
  sheet_part([0, Y[5]], L, 2 * TUBE + 6, "H  Tube - 1/2 in square, 1/16 wall, 1 pc: top face (lower), side (upper)",
             str("top: 3/8 in access at ", jn(TS), " in (+ 4.3 mm in the bottom wall); side: 1/4 in cross holes at ", jn(HOOKS), " in")) tube_2d();
  y7 = Y[6];
  sw = W + 4.8 * IN;
  sheet_part([0, y7], W - 2 * TA, 2 * LA, "F1  Left end - L, 5.75 in", "flange notched 7/8 in") end_2d(false);
  sheet_part([sw, y7], W - 2 * TA, 2 * LA, "F2  Right end (outside, front at left)", "panel row 0.72 in up") end_2d(true);
  sheet_part([2 * sw + 3.2 * IN, y7], IN, LA + BRV, str("G  Bracket x ", NBRK), "1 in long; trim one leg to 3/4 in; tap both holes 8-32") bracket_2d();
  if (view == "cutparts" || view == "cuttext")
    for (p = [[-3 * IN, -1.5 * IN], [max(L + 30 * IN, 4 * sw), y7 + 2 * LA + 4 * IN]]) translate(p) square(0.05);
  if (ANNOT) {
    t2([0, y7 + 2 * LA + 2.6 * IN], str("AquaLight minimal hood ", L_in, " in - cut sheet (1:1, mm units). Overall ", f3(L / IN), " x ", f3(W / IN),
       " x ", f3(HOOD_H / IN), " in (", f3(ALL_H / IN), " in over the tube). Strip runs ", len(RUNS), " x ", f3(RUN / IN), " in."), TXT * 1.3);
    t2([0, y7 + 2 * LA + 1.5 * IN], str("x is measured from the LEFT end, y from the FRONT face. Tapped 8-32: drill #29 (3.6 mm). Clearance #8: 4.3 mm. Strips centered ",
       jn([for (i = [0 : 3]) sy(i)]), " in from the front."), TXT);
  }
}

/* =====================================================================
   View dispatcher
   ===================================================================== */
if (view == "assembled" || view == "exploded") assembly();
else if (view == "section") { assembly(); beams(); section_labels(); }
else if (view == "end")     { assembly(); end_labels(); }
else if (view == "corner")  { assembly(); corner_labels(); }
else if (view == "panel")   { assembly(); panel_labels(); }
else if (view == "top")     { assembly(); top_labels(); }
else if (view == "rear")    { assembly(); rear_labels(); }
else if (view == "bottom")  { assembly(); bottom_labels(); }
else if (view == "elec")    { assembly(); antenna_zone(); elec_labels(); }
else if (view == "cap")     { cylinder(d = 6, h = 3.2, $fn = 48); translate([0, 0, 3.2]) scale([1, 1, 0.27]) sphere(d = 6, $fn = 48); }
else if (view == "cutsheet" || view == "cutparts" || view == "cuttext" || view == "cutdxf") cutsheet();

echo(str("DIMS L=", L_in, " HOOD_H=", f3(HOOD_H / IN), " ALL_H=", f3(ALL_H / IN), " LED_above_win=", f3((LED_Z - WIN_Z1) / IN),
         " H_CLIP=", f3(H_CLIP / IN), " RUN=", f3(RUN / IN), " RUNS=", len(RUNS), " BAY=", jn(BAY), " SLOTS=", [for (s = SLOTS) [f3(s[0] / IN), f3(s[1] / IN)]],
         " PLATES=", [for (p = PLATES) [f3(p[0] / IN), f3(p[1] / IN), f3((p[1] - p[0]) / IN)]], " STRIPS_Y=", jn([for (i = [0 : 3]) sy(i)]),
         " DIRECT=", [for (i = [0 : 3]) round(direct(sy(i)) * 1000) / 10], " BRK_F=", jn(BRK_F), " BRK_B=", jn(BRK_B), " NBRK=", NBRK,
         " WSX=", jn(WSX), " NWS=", NWS, " POW=", jn(POW), " VENTS=", jn(VENTS), " TS=", jn(TS), " HOOKS=", jn(HOOKS),
         " ZBW=", f3(ZBW / IN), " PZ=", f3(PZ / IN), " ROW_Z=", f3(ROW_Z / IN), " BOARD_HOLES=", [for (h = BOARD_HOLES) [f3(h[0] / IN), f3(h[1] / IN)]]));
