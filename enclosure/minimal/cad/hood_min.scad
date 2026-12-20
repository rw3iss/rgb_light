// =====================================================================
//  AquaLight MINIMAL hood (flat version): parametric OpenSCAD model
//  Units: millimeters internally; user inputs are in inches.
//
//  Construction: four 1 x 1 x 1/8 in aluminum L-angles form the frame,
//  horizontal leg ON TOP (laps 1 in over the plywood), vertical leg = wall.
//  A 1/4 in plywood core sits inside the walls, under the top legs. ONE
//  1/8 in aluminum plate (4.0 in wide) lies on the plywood between the top
//  legs, flush with them: the top is all aluminum and flat. The LED strips
//  stick to the plate underside through slots in the plywood. A 1/2 in
//  square tube runs on top (stiffener + hook points). The 1/8 in acrylic
//  window slides in from the LEFT end in two U-channels bonded inside the
//  front and back walls. The electronics sit in an LED-free "bay" with
//  the PCB backs against the aluminum ceiling (plate + top legs); the
//  brain's antenna is under an RF window in the plate.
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
plate_black   = true;   // top painted flat black (thermal, see README)
view          = "assembled";
show_elec     = true;
show_hooks    = true;

/* ---------------- stock / design constants ---------------- */
IN      = 25.4;
L       = L_in * IN;
W       = W_in * IN;
TA      = IN / 8;          // L-angle wall
LA      = IN;              // L-angle leg
ET      = 0.625 * IN;      // end L top leg, trimmed from 1 in to 5/8 in
PLY_T   = 6.0;             // 1/4 in Baltic birch (6 mm)
PLATE_T = TA;              // 1/8 in 6061 plate = L wall: flush top
TUBE    = IN / 2;
TUBE_T  = IN / 16;
STRIP_T = 2.0;
WIN_T   = 3.0;             // "1/8 in" clear extruded acrylic (0.118 in)
CH_W    = IN / 4;          // U-channel web (outside), 1/8 in slot
CH_L    = IN / 2;          // U-channel legs
CH_T    = IN / 16;         // U-channel wall
PAD     = 0.8;             // 1.0 mm thermal pad compressed by 0.8 mm nylon washers
PCB_T   = 1.6;

HOOD_H  = LA;              // body height (L bottom edge to top face)
Z_TOP0  = LA - TA;         // underside of the top legs = plate underside = plywood top
Z_PLY0  = Z_TOP0 - PLY_T;  // plywood underside
LED_Z   = Z_TOP0 - STRIP_T;// LED emitting face
Z_TB1   = LA + TUBE;
ALL_H   = Z_TB1;           // over the tube
WIN_Z0  = CH_T;            // window rests on the channel lower legs
WIN_Z1  = WIN_Z0 + WIN_T;
H_CLIP  = LED_Z;           // LED face above the lip edge (lower channel leg, z = 0)
PZ      = (CH_W + Z_TOP0) / 2;   // center of parts in the back wall (between channel and top leg)

APT0 = TA + CH_L;  APT1 = W - TA - CH_L;      // clear opening between the channel lips (4.75 in)
PL_Y0 = 1.0 * IN;  PL_Y1 = W - 1.0 * IN;      // plate: 4.0 in wide, between the top legs
PL_X0 = ET;        PL_X1 = L - ET;            // plate: between the end top legs
SL_Y0 = 1.25 * IN; SL_Y1 = W - 1.25 * IN;     // plywood slots: 3.5 in wide
SO   = IN / 16;                               // slot overrun past each strip end
RIM  = 0.375 * IN;                            // bay cut-out stops 1/4 in inside the walls (rims)
WX0  = TA + IN / 32;  WX1 = L - TA - IN / 32; // window
WY0  = TA + CH_T + IN / 32;  WY1 = W - WY0;

SPLIT = L_in > split_over_in;
M     = margin_in * IN;
CUT   = 3 * IN;                               // strip cut multiple (3 LEDs at 1/in, 6 at 2/in)
RUN   = floor((L - 2 * M - bay_in * IN) / (SPLIT ? 2 : 1) / CUT + 1e-6) * CUT;
RUNS  = SPLIT ? [[M, M + RUN], [L - M - RUN, L - M]] : [[M, M + RUN]];
BAY   = SPLIT ? [M + RUN, L - M - RUN] : [M + RUN, L - M];
BC    = (BAY[0] + BAY[1]) / 2;
SLOTS = [for (r = RUNS) [r[0] - SO, r[1] + SO]];
BAYCUT = SPLIT ? [BAY[0], BAY[1]] : [BAY[0], L - 0.75 * IN];
POCKET = [L - 1.375 * IN, 0.875 * IN, W - 0.875 * IN];   // plywood cut away behind the panel (clears J1 + plug of panel rev D)

PITCH = pitch_in * IN;
function sy(i) = W / 2 + (i - 1.5) * PITCH;
EMIT  = 2.5;
STRIPS = [["WHITE",      [1.00, 0.95, 0.80], 10, 1],
          ["RGB",        [1.00, 0.35, 0.35], 10, 1],
          ["RGBW front", [0.55, 0.75, 1.00], 10, 1],
          ["RGBW back",  [0.65, 1.00, 0.65], 10, 1]];
// share of a long Lambertian strip's light that passes the opening directly
function th(d) = atan(d / H_CLIP);
function direct(y) = (sin(th(y - APT0)) + sin(th(APT1 - y))) / 2;

/* ---------------- fasteners and holes ---------------- */
// top-leg screws (#8-32 flat heads + nylocks) and plate screws (#6-32 flat heads + nylocks): rows <= 8 in
function seg(a, b, mx) = let(n = max(1, ceil((b - a) / mx - 1e-6))) [for (i = [0 : n]) a + i * (b - a) / n];
SEGS  = SPLIT ? [[1.25 * IN, BAY[0] - 0.4 * IN], [BAY[1] + 0.4 * IN, L - 1.5 * IN]] : [[1.25 * IN, BAY[0] - 0.4 * IN]];
TLX   = [for (s = SEGS) each seg(s[0], s[1], 8 * IN)];
TL_U  = 0.5 * IN;                                   // from the outer face
PSX   = TLX;                                        // plate screws at the same x
PS_Y  = [1.125 * IN, W - 1.125 * IN];
CORN  = [[0.375 * IN, 0.5 * IN], [0.375 * IN, W - 0.5 * IN], [L - 0.375 * IN, 0.5 * IN], [L - 0.375 * IN, W - 0.5 * IN]]; // end legs: tee nuts
HOOKS = [1.5 * IN, L - 1.5 * IN];                   // 1/4 in cross holes through the tube = hook points
// back wall: PG7 gland and ePTFE vents between top-leg screws, outside the bay
S0    = seg(SEGS[0][0], SEGS[0][1], 8 * IN);
POW   = (S0[len(S0) - 2] + S0[len(S0) - 1]) / 2;
VENTS = SPLIT ? [let(S1 = seg(SEGS[1][0], SEGS[1][1], 8 * IN)) (S1[0] + S1[1]) / 2] : [(S0[len(S0) - 3] + S0[len(S0) - 2]) / 2];
NOTCH = concat([POW], VENTS);                       // plywood notches at the back wall parts
NOTCH_W = 0.9 * IN;  NOTCH_D = 0.6 * IN;

/* ---------------- electronics (bay) ---------------- */
BRD_Z1 = Z_TOP0 - PAD;  BRD_Z0 = BRD_Z1 - PCB_T;   // PCB back up against the ceiling, parts down
// Driver rev B, 108 x 46 mm. Board coords: bx 0 (J3 short edge) .. 108 (J1/J2 short edge), by 0 (J8-J11 long edge) .. 46 (J4-J7).
//  48 in (split bay, 114.3 mm long): along the hood at the back (y 96-142), J1/J2 end at the LEFT (toward the gland); J2's plug
//    sticks 13 mm past the bay into a plywood pocket. Brain at the front-left, antenna edge toward +x (as before).
//  24 / 18 in (bay at the control end): the 108 mm board does not fit along the bay without hitting the panel's J1 plug,
//    so it stands ACROSS the hood at the left of the bay (y 16-124, J1/J2 at the back) and the brain moves to the right of
//    the bay, turned 180 deg (antenna edge toward -x, toward the bay center).
DR_LEN = 108;  DR_WID = 46;  DR_PLUG = 13;  DR_PART_H = 6.1;
DR_X0 = SPLIT ? BC - DR_LEN / 2 : BAY[0] + 2;  DR_Y0 = SPLIT ? 96 : 16;
BR_X0 = SPLIT ? BAY[0] + 2 : BAY[1] - 2 - 58;  BR_Y0 = 14;
function bpos(k) = SPLIT ? [BR_X0 + 58 - k[1], BR_Y0 + 64 - k[0]] : [BR_X0 + k[1], BR_Y0 + k[0]];   // brain KiCad (x, y) -> hood (x, y)
function dpos(b) = SPLIT ? [DR_X0 + DR_LEN - b[0], DR_Y0 + DR_WID - b[1]] : [DR_X0 + DR_WID - b[1], DR_Y0 + b[0]];   // driver (bx, by) -> hood
DR_FOOT = SPLIT ? [DR_LEN, DR_WID] : [DR_WID, DR_LEN];       // footprint (x, y)
BR_HOLES = [[3.6, 3.6], [60.4, 3.6], [60.4, 54.5], [3.6, 25.0]];
DR_HOLES = [[3.5, 3], [3.5, 43], [104.5, 3], [104.5, 43]];
BOARD_HOLES = concat([for (h = BR_HOLES) bpos(h)], [for (h = DR_HOLES) dpos(h)]);
// tube screws, tapped into the plate; moved 0.75 in where a board screw is too close
function near(x) = min([for (h = BOARD_HOLES) norm([h[0] - x, h[1] - W / 2])]);
TS    = [for (x = seg(2.25 * IN, L - 2.25 * IN, 12 * IN)) near(x) < 12 ? x + 0.75 * IN : x];
ANT   = bpos([32, 8.9]);                            // antenna center (module antenna end)
RFW   = SPLIT ? [60, 34] : [40, 34];                // RF window in the plate (x, y) over the antenna
RF0   = SPLIT ? [ANT[0] - RFW[0] / 2, ANT[1] - RFW[1] / 2] : [DR_X0 + DR_WID + 1.5, ANT[1] - RFW[1] / 2];   // 24/18: starts past the driver
// tallest parts below the PCB face (mm): brain XH mated + wire bend, brain J1 PT terminal, driver rev B side-entry XH / 100 uF caps
PART_H = [["brain XH plug + wire bend", 13.3], ["brain J1 PT 3.5", 9.2], ["driver J2/J3 side-entry XH", 6.1], ["driver 100 uF SMD", 5.7]];
PLUG_POCKET = SPLIT ? let(a = dpos([107.75 + DR_PLUG + 2, 6]), b = dpos([106, 27.5])) [min(a[0], b[0]), min(a[1], b[1]), abs(b[0] - a[0]), abs(b[1] - a[1])] : [0, 0, 0, 0];   // plywood cut for J2's plug (48 in)
SPACE  = BRD_Z0 - WIN_Z1;                           // PCB face to window top

// panel PCB rev D 106 x 14 mm behind the right end wall leg; component face toward the wall
PNL_Y0 = W / 2 - 53;
ROW_Z  = Z_TOP0 - 7;                                // PCB top edge against the plate, row 7 mm below
PCB_FX = L - TA - 0.5 - 13;                         // component face (13 mm plungers reach the membrane)
// panel rev D (hardware/panel/README.md): symmetric about x = 53 except J1
PNL_BTN = [39.5, 48.5, 57.5, 66.5];
PNL_LED = [10, 96];
PNL_HOLE = [3.0, 103.0];
PNL_XH  = 81.8;                                     // J1 XH 8 vertical on the back, body x 70.6-93.0
PNL_PLUG = 15;                                      // J1 + mated plug + cable bend behind the PCB
PNL_BTN_NAME = ["PWR", "MODE", "+", "\u2212"];
PNL_LED_NAME = ["STATUS", "NET"];

/* ---------------- colors ---------------- */
C_WOOD  = [0.62, 0.48, 0.30];
C_WOODU = [0.88, 0.87, 0.84];             // plywood underside, painted white
C_AL    = [0.80, 0.81, 0.83];
C_AL2   = [0.70, 0.71, 0.74];             // channels (same metal, shaded)
C_TOP   = plate_black ? [0.13, 0.13, 0.14] : [0.84, 0.85, 0.87];
C_WIN   = view == "bottom" ? [0.75, 0.90, 1.0, 0.12] : [0.70, 0.88, 1.00, 0.30];
C_RF    = [0.96, 0.96, 0.92];
C_STEEL = [0.66, 0.67, 0.70];
C_NYL   = [0.10, 0.10, 0.11];
C_TEXT  = [0.10, 0.10, 0.12];
C_RED   = [0.85, 0.15, 0.10];
C_BEAM  = [1.00, 0.85, 0.20, 0.30];
C_PAD   = [0.55, 0.62, 0.75];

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
module along(s0, s1) { translate([s0, 0, 0]) rotate([90, 0, 90]) linear_extrude(s1 - s0, convexity = 6) children(); }
module hole_u(s, z, d, cs = 0) {           // through the wall (along u), countersunk on the outside
  translate([s, -1, z]) rotate([-90, 0, 0]) cylinder(d = d, h = TA + 2, $fn = 20);
  if (cs > 0) translate([s, -0.01, z]) rotate([-90, 0, 0]) cylinder(d1 = cs, d2 = d, h = (cs - d) / 2, $fn = 20);
}
module hole_v(x, y, z1, t, d, cs = 0) {     // vertical through a top part (top face at z1), countersunk on top
  translate([x, y, z1 - t - 1]) cylinder(d = d, h = t + 2, $fn = 20);
  if (cs > 0) translate([x, y, z1 - (cs - d) / 2 + 0.01]) cylinder(d1 = d, d2 = cs, h = (cs - d) / 2, $fn = 20);
}

/* =====================================================================
   3D parts
   ===================================================================== */
module Lprof() { polygon([[0, 0], [TA, 0], [TA, LA - TA], [LA, LA - TA], [LA, LA], [0, LA]]); }

module wall(k) {
  long = k < 2;
  wframe(k) difference() {
    if (long) difference() {
      along(0, L) Lprof();
      for (s = [[-1, ET], [L - ET, L + 1]]) translate([s[0], TA, LA - TA - 0.5]) cube([s[1] - s[0], LA, TA + 1]);   // top leg notched 5/8 in
    }
    else union() {
      translate([TA, 0, 0]) cube([W - 2 * TA, TA, LA]);            // leg
      translate([TA, 0, LA - TA]) cube([W - 2 * TA, ET, TA]);       // top leg, trimmed to 5/8 in
    }
    if (long) for (s = TLX) hole_v(s, TL_U, LA, TA, 4.3, 8.6);       // top-leg screws
    if (k == 1) for (v = NOTCH) translate([v, -1, PZ]) rotate([-90, 0, 0]) cylinder(d = 12.5, h = TA + 2, $fn = 32);
    if (k == 3) {
      for (b = PNL_BTN) hole_u(PNL_Y0 + b, ROW_Z, 0.25 * IN);
      for (b = PNL_LED) translate([PNL_Y0 + b - 3, -1, ROW_Z - 1.5]) cube([6, TA + 2, 3]);
      for (b = PNL_HOLE) hole_u(PNL_Y0 + b, ROW_Z, 3.4);   // M3 button heads (a countersink would leave 0.7 mm to the LED slot)
    }
  }
}
// board holes and corner screws that pass through the top legs (in hood coordinates)
module top_leg_holes() {
  for (h = BOARD_HOLES) if (h[1] < PL_Y0 || h[1] > PL_Y1) hole_v(h[0], h[1], LA, TA, 3.4, 6.6);
  for (c = CORN) hole_v(c[0], c[1], LA, TA, 4.3, 8.6);
}
module walls(ks) { difference() { union() for (k = ks) wall(k); top_leg_holes(); } }

module channel(k) {   // 1/4 x 1/2 x 1/16 in U-channel, web bonded to the wall, lower leg flush with the L bottom edge
  wframe(k) along(TA, L - TA) polygon([[TA, 0], [TA + CH_L, 0], [TA + CH_L, CH_T], [TA + CH_T, CH_T], [TA + CH_T, CH_W - CH_T],
                                        [TA + CH_L, CH_W - CH_T], [TA + CH_L, CH_W], [TA, CH_W]]);
}

module ply2d() {
  difference() {
    translate([TA, TA]) square([L - 2 * TA, W - 2 * TA]);
    for (s = SLOTS) translate([s[0], SL_Y0]) square([s[1] - s[0], SL_Y1 - SL_Y0]);
    translate([BAYCUT[0], RIM]) square([BAYCUT[1] - BAYCUT[0], W - 2 * RIM]);
    translate([POCKET[0], POCKET[1]]) square([L, POCKET[2] - POCKET[1]]);
    if (SPLIT) translate([PLUG_POCKET[0], PLUG_POCKET[1]]) square([PLUG_POCKET[2], PLUG_POCKET[3]]);
    for (v = NOTCH) translate([v - NOTCH_W / 2, W - NOTCH_D]) square([NOTCH_W, NOTCH_D]);
    for (s = TLX, y = [TL_U, W - TL_U]) translate([s, y]) circle(d = 4.3, $fn = 16);
    for (s = PSX, y = PS_Y) translate([s, y]) circle(d = 3.7, $fn = 16);
    for (c = CORN) translate(c) circle(d = 6.4, $fn = 16);          // tee-nut barrels
  }
}
module ply() { translate([0, 0, Z_PLY0]) linear_extrude(PLY_T, convexity = 8) ply2d(); }
module ply_under() { color(C_WOODU) translate([0, 0, Z_PLY0 - 0.05]) linear_extrude(0.3) ply2d(); }

module plate2d() {
  difference() {
    translate([PL_X0, PL_Y0]) square([PL_X1 - PL_X0, PL_Y1 - PL_Y0]);
    for (x = PSX, y = PS_Y) translate([x, y]) circle(d = 3.7, $fn = 16);
    for (x = TS) translate([x, W / 2]) circle(d = 3.6, $fn = 16);
    for (h = BOARD_HOLES) if (h[1] > PL_Y0 && h[1] < PL_Y1) translate(h) circle(d = 3.4, $fn = 16);
    translate(RF0) offset(r = 3, $fn = 16) offset(delta = -3) square(RFW);
  }
}
module plate() {
  difference() {
    translate([0, 0, Z_TOP0]) linear_extrude(PLATE_T, convexity = 8) plate2d();
    for (x = PSX, y = PS_Y) hole_v(x, y, LA, PLATE_T, 3.7, 7.0);
    for (h = BOARD_HOLES) if (h[1] > PL_Y0 && h[1] < PL_Y1) hole_v(h[0], h[1], LA, PLATE_T, 3.4, 6.6);
  }
}
module plate_under() { color([0.92, 0.92, 0.91]) translate([PL_X0, SL_Y0, Z_TOP0 - 0.05]) cube([PL_X1 - PL_X0, SL_Y1 - SL_Y0, 0.2]); }
module rf_insert() { color(C_RF) translate([0, 0, Z_TOP0 + 0.02]) linear_extrude(PLATE_T - 0.04) translate(RF0 + [0.3, 0.3]) offset(r = 2.7, $fn = 16) offset(delta = -2.7) square(RFW - [0.6, 0.6]); }

module tube() {
  difference() {
    translate([0, W / 2 - TUBE / 2, LA]) cube([L, TUBE, TUBE]);
    translate([-1, W / 2 - TUBE / 2 + TUBE_T, LA + TUBE_T]) cube([L + 2, TUBE - 2 * TUBE_T, TUBE - 2 * TUBE_T]);
    for (x = TS) translate([x, W / 2, LA - 1]) {
      cylinder(d = 4.3, h = TUBE, $fn = 16);
      translate([0, 0, TUBE - TUBE_T - 0.5]) cylinder(d = 0.375 * IN, h = TUBE_T + 2, $fn = 24);
    }
    for (x = HOOKS) translate([x, W / 2 - TUBE, LA + TUBE / 2]) rotate([-90, 0, 0]) cylinder(d = 6.6, h = 2 * TUBE, $fn = 20);
  }
}
module tube_plugs() { color(C_NYL) for (x = [-1.2, L]) translate([x, W / 2 - TUBE / 2, LA]) cube([1.2, TUBE, TUBE]); }

module hook(x) {   // stainless S-hook / cable loop through the cross hole
  color(C_STEEL) translate([x, W / 2, LA + TUBE / 2 + 7.7]) rotate([0, 90, 0]) rotate_extrude($fn = 40) translate([10, 0]) circle(d = 2.6, $fn = 12);
  color([0.25, 0.25, 0.27]) translate([x, W / 2, LA + TUBE / 2 + 17]) cylinder(d = 1.6, h = 45, $fn = 8);
}

module window() { color(C_WIN) translate([WX0, WY0, WIN_Z0]) cube([WX1 - WX0, WY1 - WY0, WIN_T]); }
module feet() { color([0.92, 0.92, 0.90]) for (x = [0.6 * IN, L - 0.6 * IN], y = [TA + CH_L / 2, W - TA - CH_L / 2]) translate([x, y, -3.2]) cylinder(d = 9.5, h = 3.2, $fn = 24); }

module strips() {
  for (r = RUNS, i = [0 : 3]) {
    st = STRIPS[i];
    color([0.96, 0.96, 0.94]) translate([r[0], sy(i) - st[2] / 2, LED_Z + 1.2]) cube([r[1] - r[0], st[2], STRIP_T - 1.2]);
    n = round((r[1] - r[0]) / IN * st[3]);
    color(st[1]) for (k = [0 : n - 1]) translate([r[0] + (k + 0.5) * (r[1] - r[0]) / n - 2.5, sy(i) - 2.5, LED_Z]) cube([5, 5, 1.2]);
  }
}

module screwheads() {   // flush flat heads on top; nylocks / tee nuts under the plywood
  color(C_STEEL) {
    for (s = TLX, y = [TL_U, W - TL_U]) translate([s, y, LA - 0.05]) cylinder(d = 8.4, h = 0.15, $fn = 24);
    for (c = CORN) translate([c[0], c[1], LA - 0.05]) cylinder(d = 8.4, h = 0.15, $fn = 24);
    for (x = PSX, y = PS_Y) translate([x, y, LA - 0.05]) cylinder(d = 6.8, h = 0.15, $fn = 20);
    for (h = BOARD_HOLES) translate([h[0], h[1], LA - 0.05]) cylinder(d = 6.0, h = 0.15, $fn = 20);
    for (b = PNL_HOLE) translate([L - 0.1, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 5.7, h = 1.65, $fn = 20);
  }
  color([0.55, 0.56, 0.6]) {
    for (s = TLX, y = [TL_U, W - TL_U]) translate([s, y, Z_PLY0 - 4.8]) cylinder(d = 9.5, h = 4.8, $fn = 6);
    for (x = PSX, y = PS_Y) translate([x, y, Z_PLY0 - 4.0]) cylinder(d = 8.6, h = 4.0, $fn = 6);
    for (c = CORN) translate([c[0], c[1], Z_PLY0 - 1.0]) cylinder(d = 17, h = 1.0, $fn = 24);
  }
}

/* ---------------- electronics ---------------- */
module dbox(k0, k1, h, c) { a = dpos(k0); b = dpos(k1); color(c) translate([min(a[0], b[0]), min(a[1], b[1]), BRD_Z0 - h]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), h]); }
module bbox(k0, k1, h, c) { a = bpos(k0); b = bpos(k1); color(c) translate([min(a[0], b[0]), min(a[1], b[1]), BRD_Z0 - h]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), h]); }
module fixings(holes) {   // 0.8 mm nylon washer spacers above, M3 nylon nuts below
  for (h = holes) {
    color([0.92, 0.92, 0.88]) translate([h[0], h[1], BRD_Z1]) cylinder(d = 6.5, h = PAD, $fn = 20);
    color([0.92, 0.92, 0.88]) translate([h[0], h[1], BRD_Z0 - 2.4]) cylinder(d = 6.2, h = 2.4, $fn = 6);
  }
}
GREEN = [0.10, 0.55, 0.25];  CREAM = [0.95, 0.95, 0.92];  BLK = [0.12, 0.12, 0.14];
module driver() {   // rev B, parts down
  color([0.08, 0.38, 0.16]) translate([DR_X0, DR_Y0, BRD_Z0]) cube([DR_FOOT[0], DR_FOOT[1], PCB_T]);
  pa = dpos([14, 8]);  pb = dpos([86, 38]);
  color(C_PAD) translate([min(pa[0], pb[0]), min(pa[1], pb[1]), BRD_Z1]) cube([abs(pb[0] - pa[0]), abs(pb[1] - pa[1]), PAD]);   // pad bx 14-86, by 8-38
  dbox([94.25, 8], [107.75, 25.5], 6.1, CREAM);                                 // J2 BUS IN, side entry, opens past the J1/J2 edge
  dbox([107.75, 8], [107.75 + DR_PLUG, 25.5], 5.5, [0.90, 0.90, 0.85]);         // mated plug + cable exit
  dbox([0.25, 13.25], [13.75, 30.75], 6.1, CREAM);                              // J3 BUS OUT (unused)
  for (by = [14, 22, 30, 38]) color(BLK) translate([dpos([90, by])[0], dpos([90, by])[1], BRD_Z0 - 5.7]) cylinder(d = 6.3, h = 5.7, $fn = 24);   // 4 x 100 uF
  for (k = [0 : 3], j = [0, 1]) dbox([16 + 18.5 * k, 15 + j * 10], [21 + 18.5 * k, 18 + j * 10], 1.2, BLK);   // MOSFETs
  color([0.85, 0.72, 0.30]) for (k = [0 : 3], i = [0 : 4], by = [4, 42]) translate([dpos([13 + 18.5 * k + 3.5 * i, by])[0], dpos([13 + 18.5 * k + 3.5 * i, by])[1], BRD_Z0 - 0.15]) cylinder(d = 2.3, h = 0.15, $fn = 16);
  color([0.85, 0.72, 0.30]) for (by = [29.5, 35.5]) translate([dpos([102, by])[0], dpos([102, by])[1], BRD_Z0 - 0.15]) cylinder(d = 3.2, h = 0.15, $fn = 16);   // J1 12 V
  fixings([for (h = DR_HOLES) dpos(h)]);
}
module brain() {
  color([0.10, 0.20, 0.50]) translate([BR_X0, BR_Y0, BRD_Z0]) cube([58, 64, PCB_T]);
  color(C_PAD) translate([BR_X0 + 1, BR_Y0 + 1, BRD_Z1]) cube([56, 62, PAD]);
  bbox([23, 12], [41, 25.7], 3.2, [0.75, 0.75, 0.78]);   // ESP32-C3-WROOM-02 shield
  bbox([23, 5.7], [41, 12], 3.2, BLK);                   // module antenna end
  for (ky = [23.3, 43.3]) bbox([57.1, ky - 14.9], [62.9, ky + 2.5], 9.8, CREAM);   // J3, J4 bus
  bbox([30.3, 50.9], [52.7, 56.7], 9.8, CREAM);          // J5 panel
  bbox([2.9, 48], [11.7, 55.6], 9.2, GREEN);             // J1
  bbox([15, 50], [24, 58], 3.3, [0.70, 0.70, 0.72]);     // USB-C
  bbox([6, 32], [25, 48], 3.4, BLK);                     // BT1
  bbox([3.3, 9.9], [5.9, 20.1], 8.6, BLK);               // J6 UART header
  fixings([for (h = BR_HOLES) bpos(h)]);
}
module antenna_zone() { color([0.2, 0.6, 1.0, 0.25]) translate([RF0[0], RF0[1], BRD_Z0 - 3.2]) cube([RFW[0], RFW[1], LA - BRD_Z0 + 3.2]); }

module panel_pcb() {
  color([0.22, 0.30, 0.14]) translate([PCB_FX - PCB_T, PNL_Y0, Z_TOP0 - 14]) cube([PCB_T, 106, 14]);
  for (b = PNL_BTN) {
    color([0.80, 0.80, 0.80]) translate([PCB_FX, PNL_Y0 + b - 3, ROW_Z - 3]) cube([3.5, 6, 6]);
    color([0.12, 0.12, 0.12]) translate([PCB_FX + 3.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 3.5, h = L - TA - 0.5 - PCB_FX - 3.5, $fn = 16);
    color([0.12, 0.12, 0.12]) translate([L - TA - 0.5, PNL_Y0 + b, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 6, h = TA + 1.3, $fn = 32);
  }
  for (k = [0 : 1]) color(k == 0 ? [0.2, 1.0, 0.35] : [0.25, 0.55, 1.0]) translate([PCB_FX, PNL_Y0 + PNL_LED[k] - 2.5, ROW_Z - 1]) cube([7, 5, 2]);
  color(CREAM) translate([PCB_FX - PCB_T - PNL_PLUG, PNL_Y0 + PNL_XH - 11.2, ROW_Z - 2.9]) cube([PNL_PLUG, 22.4, 5.8]);   // J1 XH 8 + plug + bend
  color([0.85, 0.85, 0.80]) for (h = PNL_HOLE) translate([PCB_FX, PNL_Y0 + h, ROW_Z]) rotate([0, 90, 0]) cylinder(d = 5.5, h = L - TA - 0.5 - PCB_FX, $fn = 6);
  color([0.88, 0.92, 0.95, 0.6]) translate([L - TA - 0.5, PNL_Y0 + 6, ROW_Z - 5]) cube([0.5, 94, 10]);
}

module power_parts() {   // PG7 gland and ePTFE vent plugs in the back wall leg
  color(C_NYL) translate([POW, W, PZ]) rotate([90, 0, 0]) {
    translate([0, 0, -20]) cylinder(d = 14, h = 20, $fn = 6);
    translate([0, 0, TA]) cylinder(d = 15 / cos(30), h = 5, $fn = 6);
    translate([0, 0, TA]) cylinder(d = 11, h = 8, $fn = 24);
  }
  color([0.25, 0.25, 0.27]) translate([POW, W + 26, PZ]) rotate([90, 0, 0]) cylinder(d = 6, h = 8, $fn = 12);   // cable stub
  color([0.25, 0.25, 0.27]) for (v = VENTS) translate([v, W, PZ]) rotate([90, 0, 0]) {
    translate([0, 0, -4]) cylinder(d = 15, h = 4, $fn = 6);
    translate([0, 0, TA]) cylinder(d = 15 / cos(30), h = 3, $fn = 6);
  }
}

module wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) wire(pts[i], pts[i + 1], d); }
module cabling() {
  zc = Z_TOP0 - 4;                 // in the gap between the boards, up at the ceiling
  gy = SPLIT ? (BR_Y0 + 64 + DR_Y0) / 2 : 86;   // 48: gap between brain and driver; 24/18: lane behind the brain
  tz = BRD_Z0 - 5;
  // strip leads: from the bay end of the left run to the J4-J7 solder holes (by = 42)
  r = RUNS[0];
  for (i = [0 : 3]) let(h = dpos([13 + 18.5 * i + 7, 42])) color([0.30, 0.30, 0.32])
    if (SPLIT) wpath([[r[1] - 3, sy(i), LED_Z + 1], [r[1] + 3, gy - 3 + i * 2, zc], [h[0], gy - 3 + i * 2, zc], [h[0], h[1], tz]], 2.6);
    else wpath([[r[1] - 3, sy(i), LED_Z + 1], [h[0] - 2, sy(i), zc], [h[0], h[1], tz]], 2.6);
  // bay jumpers (split hoods), line to line, through the same gap
  if (SPLIT) for (i = [0 : 3]) color([0.85, 0.20, 0.20])
    wpath([[RUNS[0][1] - 2, sy(i), LED_Z + 1], [RUNS[0][1] + 4, gy + 2 + i * 1.6, zc + 1.5], [RUNS[1][0] - 4, gy + 2 + i * 1.6, zc + 1.5],
           [RUNS[1][0] + 2, sy(i), LED_Z + 1]], 1.8);
  // 12 V: PG7 gland -> along the back wall -> driver J1
  jp = dpos([102, 29.5]);  jg = dpos([102, 35.5]);
  color([0.85, 0.10, 0.10]) wpath([[POW, W - TA - 10, PZ + 2], [POW, W - 12, PZ + 2], [jp[0], W - 12, PZ + 2], [jp[0], jp[1], tz]], 2.4);
  color([0.10, 0.10, 0.10]) wpath([[POW, W - TA - 10, PZ - 2], [POW + 1, W - 15, PZ - 2], [jg[0], W - 15, PZ - 2], [jg[0], jg[1], tz - 1]], 2.4);
  // bus driver J2 <-> brain J4, panel cable brain J5 -> right end along the front wall, above the channel
  pe = dpos([107.75 + DR_PLUG, 16.75]);  j3 = bpos([60, 36]);
  color([0.95, 0.80, 0.20]) wpath([[pe[0], pe[1], BRD_Z0 - 3], [pe[0], gy + 6, tz], [j3[0], gy + 6, tz], [j3[0], j3[1], BRD_Z0 - 10]], 2.0);
  p5 = bpos([41, 53.8]);
  color([0.60, 0.40, 0.90]) wpath([[p5[0], p5[1], BRD_Z0 - 10], [p5[0] - 4, p5[1], 11], [p5[0] - 4, TA + 6, 11], [PCB_FX - PCB_T - 12, TA + 6, 11],
                                   [PCB_FX - PCB_T - PNL_PLUG, PNL_Y0 + PNL_XH, ROW_Z]], 2.0);
}
module electronics() { driver(); brain(); panel_pcb(); power_parts(); cabling(); }

/* =====================================================================
   Assembly, explode and section support
   ===================================================================== */
EXP = view == "exploded";
SEC = view == "section" || view == "end";
COR = view == "corner";
SEC_X = view == "end" ? TLX[1] : BAY[1] + 1.5 * IN;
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
HIDE_TOP = view == "elec";
LEFT_OUT = COR ? [-45, 0, 0] : [-80, 0, 0];      // corner view: left end L pulled off
WIN_OUT  = COR ? [-110, 0, 0] : [0, 0, -60];     // corner view: window half slid out
module assembly() {
  P(C_AL, [0, -70, 0]) walls([0]);
  P(C_AL, [0, 150, 0]) walls([1]);
  if (!SEC) translate(COR ? LEFT_OUT : [0, 0, 0]) P(C_AL, LEFT_OUT) walls([2]);
  P(C_AL, [80, 0, 0]) walls([3]);
  P(C_AL2, [0, -35, -30]) channel(0);
  P(C_AL2, [0, 110, -30]) channel(1);
  if (!HIDE_TOP) {
    P(C_WOOD, [0, 0, 55]) ply();
    if (!SEC) P(undef, [0, 0, 55]) ply_under();
    P(C_TOP, [0, 0, 100]) plate();
    if (!SEC) { P(undef, [0, 0, 100]) plate_under(); P(undef, [0, 0, 100]) rf_insert(); }
    P(C_AL, [0, 0, 140]) tube();
    if (!SEC) P(undef, [0, 0, 140]) tube_plugs();
    if (show_hooks && !SEC) P(undef, [0, 0, 190]) for (x = HOOKS) hook(x);
  }
  if (SEC) for (i = [0 : 3], r = RUNS) if (SEC_X > r[0] && SEC_X < r[1]) {
    color([0.96, 0.96, 0.94]) translate([SEC_X - 2, sy(i) - 5, LED_Z + 1.2]) cube([3, 10, STRIP_T - 1.2]);
    color(STRIPS[i][1]) translate([SEC_X - 2, sy(i) - 2.5, LED_Z]) cube([3, 5, 1.2]);
  }
  if (!SEC) P(undef, [0, 0, 70]) strips();
  else if (view == "section") intersection() { strips(); keep(); }
  if (view != "bottom" && view != "elec") translate(COR ? WIN_OUT : [0, 0, 0]) P(undef, [0, 0, -60], sc = [0.55, 0.75, 0.95]) window();
  if (!EXP && !SEC && !HIDE_TOP) screwheads();
  if (SEC) P(undef, sc = [0.55, 0.56, 0.6]) screwheads();
  if (!EXP && !SEC && view != "corner") feet();
  if (show_elec && view != "end") {
    if (SEC) { }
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
module ltb(p, s, t, h = "center", c = C_TEXT) { color(c) translate(p) mirror([0, 1, 0]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ln(a, b, d = 0.6, c = C_RED) { color(c) hull() { translate(a) cube(d, center = true); translate(b) cube(d, center = true); } }
function f3(v) = round(v * 1000) / 1000;
function f2(v) = round(v * 100) / 100;
function f1(v) = round(v * 10) / 10;
function fin(mm) = str(f3(mm / IN), " in (", round(mm * 10) / 10, " mm)");
function jn(v, i = 0) = i >= len(v) ? "" : str(f3(v[i] / IN), i < len(v) - 1 ? ", " : "", jn(v, i + 1));
function jm(v, i = 0) = i >= len(v) ? "" : str(f1(v[i]), i < len(v) - 1 ? ", " : "", jm(v, i + 1));

// beams in the section plane: yellow = light that leaves directly, red = 120 deg edge of the outer strips
module beams() {
  d = LED_Z + 0.8 * IN;
  X = SEC_X + 1.5;
  for (i = [0 : 3]) {
    y = sy(i);
    al = min(60, th(y - APT0));  ar = min(60, th(APT1 - y));
    color(C_BEAM) translate([X, 0, 0]) rotate([90, 0, 90]) linear_extrude(0.3)
      polygon([[y - EMIT, LED_Z], [y + EMIT, LED_Z], [y + EMIT + d * tan(ar), LED_Z - d], [y - EMIT - d * tan(al), LED_Z - d]]);
  }
  for (i = [0, 3]) {
    y = sy(i);  sg = i == 0 ? -1 : 1;
    ln([X + 1, y + sg * EMIT, LED_Z], [X + 1, y + sg * (EMIT + d * tan(60)), LED_Z - d], 0.5);
  }
}

module section_labels() {
  X = SEC_X + 3;
  s = 2.6;
  ltx([X, W / 2 + 10, ALL_H + 22], 4.4, str("CROSS-SECTION  ", L_in, " in minimal hood, ", f2(SEC_X / IN), " in from the left end, seen from the right"), "center");
  ltx([X, W / 2 + 10, ALL_H + 15], 3.0, "(bay electronics and the back-wall gland are behind the cut)", "center");
  L0 = -16;
  co = [[[W / 2 - TUBE / 2 + 1, LA + TUBE / 2], 43, "1/2 in square tube (stiffener, hook holes)"],
        [[PL_Y0 + 8, LA - 1], 29, "1/8 in aluminum plate, 4.0 in wide, flush with the L"],
        [[0.5 * IN, LA - 1], 23.5, "L top leg: 1 in over the plywood, #8 flat heads"],
        [[0.75 * IN, Z_PLY0 + 3], 18, "1/4 in plywood (inside, white underside)"],
        [[sy(0) - 4, LED_Z + 0.5], 12.5, "strips on the plate underside"],
        [[1.2, LA / 2], 7, "1 x 1 x 1/8 in L: wall"],
        [[TA + CH_T / 2, CH_W - 1], 1.5, "U-channel 1/4 x 1/2 x 1/16, bonded"],
        [[1.0 * IN, WIN_Z0 + 1.5], -4, "1/8 in acrylic window (slides in)"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = [[[W / 2 + TUBE / 2, Z_TB1 - 2], 43, str("tube top ", f3(ALL_H / IN), " in")],
        [[PL_Y1 - 4, LA], 29, str("top face ", f3(HOOD_H / IN), " in (body height)")],
        [[W - TL_U, Z_PLY0 - 2], 15, "nylock under the plywood"],
        [[W - TA - CH_L + 0.5, 0.5], 3, str("lip: clear opening ", f2((APT1 - APT0) / IN), " in")],
        [[W - 0.9 * IN, WIN_Z0 + 1], -3, "window bottom 1/16 in above the L edge"]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  for (i = [0 : 3]) ltx([X + 1, sy(i), LED_Z - 4 - (i % 2) * 3.0], 1.8, STRIPS[i][0], "center");
  zz = -0.85 * IN - 4;
  for (i = [0 : 2]) {
    ln([X, sy(i), zz], [X, sy(i + 1), zz], 0.4, C_TEXT);
    for (yy = [sy(i), sy(i + 1)]) ln([X, yy, zz + 2.5], [X, yy, zz - 2.5], 0.4, C_TEXT);
    ltx([X, (sy(i) + sy(i + 1)) / 2, zz - 4.5], 2.3, str(f3(PITCH / IN), " in"), "center");
  }
  ln([X, APT0, zz - 10], [X, APT1, zz - 10], 0.4, C_TEXT);
  for (yy = [APT0, APT1]) ln([X, yy, zz - 7.5], [X, yy, zz - 12.5], 0.4, C_TEXT);
  ltx([X, W / 2, zz - 14.5], 2.4, str("clear opening between the channel lips: ", f2((APT1 - APT0) / IN), " in"), "center");
  ltx([X, W / 2, zz - 21], 2.6, str("yellow = light that leaves directly; red = 120 deg beam edge of the outer strips (clear of the lips: ",
      round(th(sy(0) - APT0)), " deg to the lip). Direct (Lambertian): outer ", round(direct(sy(0)) * 100), " %, inner ", round(direct(sy(1)) * 100), " %"), "center");
  ltx([X, W / 2, zz - 27.5], 2.6, str("heights above the L bottom edge: window ", f3(WIN_Z0 / IN), "-", f3(WIN_Z1 / IN), " / plywood ", f3(Z_PLY0 / IN), "-", f3(Z_TOP0 / IN),
      " / LED ", f3(LED_Z / IN), " (", f3((LED_Z - WIN_Z1) / IN), " above the window) / top ", f3(HOOD_H / IN), " / tube ", f3(ALL_H / IN), " in"), "center");
  ltx([X, W / 2, zz - 34.5], 3.4, str("overall ", f3(W / IN), " in wide x ", f3(HOOD_H / IN), " in (", round(HOOD_H * 10) / 10, " mm) tall, ",
      f3(ALL_H / IN), " in (", round(ALL_H * 10) / 10, " mm) over the tube"), "center");
}

module end_labels() {
  X = SEC_X + 3;
  s = 2.6;
  ltx([X, W / 2, ALL_H + 20], 4.4, str("TOP-LEG JOINT - section ", f2(SEC_X / IN), " in from the left end (front and back screws), seen from the right"), "center");
  L0 = -16;
  co = [[[W / 2 - TUBE / 2, LA + TUBE / 2], 43, "tube (screws tapped into the plate)"],
        [[TL_U, LA], 29, "#8-32 flat head, countersunk in the L top leg"],
        [[PS_Y[0], LA], 23.5, "#6-32 flat head, countersunk in the plate"],
        [[TL_U, Z_PLY0 - 3], 18, "#8 nylock under the plywood"],
        [[PS_Y[0] + 2, Z_PLY0 - 2], 12.5, "#6 nylock"],
        [[TA / 2, 10], 7, "L wall (vertical leg)"],
        [[TA + 4, CH_W - 1], 1.5, "U-channel, web epoxied to the wall"],
        [[0.4 * IN, WIN_Z0 + 1.5], -4, "window in the channel slot"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = [[[W - TL_U, LA], LA + 3, "same joint on the back wall"],
        [[W - 1.4 * IN, Z_PLY0 + 3], Z_PLY0 + 2, "all screw rows <= 8 in apart, bedded in silicone"],
        [[W - TA - 2, 6], 6, "lower channel leg flush with the L bottom edge"]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  ltx([X, W / 2, -16], 3.0, "Corners: the end L (5.75 in, top leg trimmed to 5/8 in) sits between the front and back L legs; their top legs are cut back 5/8 in", "center");
  ltx([X, W / 2, -22], 3.0, "End L top legs: 2 flat heads each into #8-32 tee nuts in the plywood corners (left end comes off from the top)", "center");
}

module corner_labels() {
  module lr(p, sz, t) { color(C_TEXT) translate(p) rotate([0, 0, 225]) linear_extrude(0.4) text(t, size = sz, font = FONT, halign = "center", valign = "center"); }
  lr([3.2 * IN, -0.5 * IN, LA + 2], 4.2, "front L: top leg cut back 5/8 in");
  lr([-2.3 * IN, 2.5 * IN, LA + 6], 4.2, "left end L (2 screws, removable)");
  lr([-2.6 * IN, 4.6 * IN, WIN_Z1 + 0.5], 4.0, "window slides out of the channels");
}

module panel_labels() {
  X = L + 1;
  for (i = [0 : 3]) ltx([X, PNL_Y0 + PNL_BTN[i], ROW_Z - 6.5], i < 2 ? 1.8 : 2.8, PNL_BTN_NAME[i], "center");
  for (i = [0 : 1]) ltx([X, PNL_Y0 + PNL_LED[i], ROW_Z - 6.5], 1.5, PNL_LED_NAME[i], "center");
  ltx([X + 2, W / 2, ALL_H + 14], 3.4, "CONTROL PANEL - right end L leg (panel PCB rev D 106 x 14 mm behind it)", "center");
  ltx([X + 2, W / 2, -8], 2.3, str("row ", f3(ROW_Z / IN), " in up: 1/4 in button holes, 3 x 6 mm LED slots, M3 button heads at the ends; legend: black vinyl below the row"), "center");
  ltx([X + 2, W / 2, -13], 2.3, "0.5 mm clear silicone membrane inside the leg seals all 8 holes; 6 mm caps 0.8 mm proud", "center");
}

module top_labels() {
  z = ALL_H + 20;
  ltz([L / 2, W + 34, z], 20, str("TOP VIEW - ", L_in, " in minimal hood (front edge at the bottom, control end at the right)"));
  for (x = HOOKS) ltz([x, W + 12, z], 11, "hook hole");
  ltz([(PL_X0 + BAY[0]) / 2, sy(0) - 6, z], 11, "1/8 in plate, one piece (strips below)", c = [0.95, 0.95, 0.95]);
  ltz([L / 2, -12, z], 12, str("all-aluminum top: L top legs + plate, flush; tube 1/2 in x ", f3(L / IN), " in, ", len(TS), " screws"));
  ltz([RF0[0] + RFW[0] / 2, -32, z], 11, "RF window (antenna)");
  ltz([L - 0.3 * IN, -32, z], 10, "panel end", "center");
}

module bottom_labels() {
  z = -12;  f = L_in < 30 ? 0.55 : 1;
  ltb([L / 2, W + 46 * f, z], 16 * f, str("BOTTOM VIEW - ", L_in, " in, window not drawn", SPLIT ? ", electronics bay over the tank brace" : ", electronics bay at the control end"));
  for (r = RUNS) ltb([(r[0] + r[1]) / 2,  -18, z], 12 * f, str("LED run ", f3((r[1] - r[0]) / IN), " in"));
  ltb([BC, -18, z], 11 * f, str("bay ", f3((BAY[1] - BAY[0]) / IN), " in"));
  if (SPLIT) ltb([L / 2, -40, z], 10, "short jumpers bridge each strip line to line across the bay (one feed per strip)");
  ltb([L / 2, W + 14, z], 10 * f, str("U-channels front and back hold the window; clear opening ", f2((APT1 - APT0) / IN), " in; 4 bumper feet on the channels"));
}

module rear_labels() {
  y = W + 30;
  lty([POW, y, -12], 9, "12 V IN (PG7 gland)", "center");
  for (v = VENTS) lty([v, y, -12], 9, "ePTFE vent plug");
  lty([L / 2, y, Z_TB1 + 16], 14, str("REAR - ", L_in, " in (seen from the back, control end at the left)"));
}

module elec_labels() {
  z = -6;
  WH = [0.95, 0.95, 0.95];
  ltb([DR_X0 + DR_FOOT[0] / 2, DR_Y0 + DR_FOOT[1] / 2, z], SPLIT ? 4.4 : 3.4, "DRIVER rev B", c = [0.95, 0.95, 0.95]);
  ltb([BR_X0 + 29, BR_Y0 + 6, z], 3.6, "BRAIN 64 x 58", "center");
  ltb([RF0[0] + RFW[0] + 2, RF0[1] + RFW[1] / 2, z], 3.0, "<- RF window above the antenna", "left");
  ltb([POW + 14, W + 9, z], 3.2, "PG7 gland (12 V in)", "left");
  ltb([BC, W + 26, z], 4.6, str("ELECTRONICS BAY ", f3((BAY[1] - BAY[0]) / IN), " in - seen from below, window removed"));
  ltb([BC, W + 18, z], 3.2, "PCB backs on a thermal pad against the aluminum ceiling; M3 flat heads from the top, parts face down");
  ltb([BC, -8, z], 3.2, "strip leads and bay jumpers run in the gap between the boards; panel cable along the front wall");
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

module ply_2d() { translate([-TA, -TA]) ply2d(); }                       // from above, front edge down
module plate_2d() { translate([-PL_X0, -PL_Y0]) plate2d(); }
module window_2d() { square([WX1 - WX0, WY1 - WY0]); }
module rf_2d() { offset(r = 2.7, $fn = 16) offset(delta = -2.7) square(RFW - [0.6, 0.6]); }
// long L unfolded: lower half = wall (outside view, bottom edge at y = 0), upper half = top leg from above (fold at y = LA)
module long_2d(k) {
  difference() {
    union() { square([L, LA]); translate([0, LA]) square([L, TA]); translate([ET, LA]) square([L - 2 * ET, LA]); }
    for (s = TLX) c2([s, LA + TL_U], 4.3);
    for (h = BOARD_HOLES) if (k == 0 ? h[1] < PL_Y0 : h[1] > PL_Y1) c2([h[0], LA + (k == 0 ? h[1] : W - h[1])], 3.4);
    if (k == 1) for (v = NOTCH) c2([v, PZ], 12.5);
  }
  if (ANNOT) translate([0, LA - 0.2]) square([L, 0.4]);
}
// end L unfolded, seen from outside / above; s = distance from the hood's front face minus TA
module end_2d(right) {
  difference() {
    union() { square([W - 2 * TA, LA]); translate([0, LA]) square([W - 2 * TA, ET]); }
    for (c = [0.5 * IN, W - 0.5 * IN]) c2([c - TA, LA + 0.375 * IN], 4.3);
    if (right) {
      for (b = PNL_BTN) c2([PNL_Y0 + b - TA, ROW_Z], 0.25 * IN);
      for (b = PNL_LED) translate([PNL_Y0 + b - TA - 3, ROW_Z - 1.5]) square([6, 3]);
      for (b = PNL_HOLE) c2([PNL_Y0 + b - TA, ROW_Z], 3.4);
    }
  }
  if (ANNOT) translate([0, LA - 0.2]) square([W - 2 * TA, 0.4]);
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
  hs = [W - 2 * TA, WY1 - WY0, PL_Y1 - PL_Y0, LA + LA, LA + LA, 2 * TUBE + 6];
  Y = [for (i = [0 : len(hs)]) cum(hs, i) + i * G];
  sheet_part([0, Y[0]], L - 2 * TA, W - 2 * TA, "A  Core - 1/4 in (6 mm) Baltic birch, 1 pc (from above, front edge down)",
             str("slots 3.5 in wide from x = ", jn([for (s = SLOTS) s[0]]), " to ", jn([for (s = SLOTS) s[1]]), " in; bay cut ", jn(BAYCUT), " in (1/4 in rims); panel pocket, back notches"),
             note2 = "holes: #8 top-leg screws 4.3 mm; #6 plate screws 3.7 mm; tee nuts 1/4 in at the 4 corners (x from the hood's left end)") ply_2d();
  sheet_part([0, Y[1]], WX1 - WX0, WY1 - WY0, "B  Window - 1/8 in clear extruded acrylic, 1 pc, no holes",
             "slides into the channels from the left end; keep the film on until installed") window_2d();
  sheet_part([0, Y[2]], PL_X1 - PL_X0, PL_Y1 - PL_Y0, "C  Plate - 1/8 in 6061 aluminum, 4.0 in wide, 1 pc (from above)",
             str("#6 flat head 3.7 mm csk at x = ", jn(PSX), "; tube: tap 8-32 at ", jn(TS), " in (x from the hood's left end)"),
             note2 = str("M3 flat head 3.4 mm csk (boards); RF window ", RFW[0], " x ", RFW[1], " mm, R3 corners, at x = ", f3(RF0[0] / IN), " in, y = ", f3(RF0[1] / IN), " in")) plate_2d();
  sheet_part([0, Y[3]], L, 2 * LA, "D  Front L - 1 x 1 x 1/8 in, 1 pc (unfolded: wall below the line, top leg above, outer edge at the line)",
             str("top leg cut back 5/8 in at each end; #8 4.3 mm csk at x = ", jn(TLX), " in, ", f3(TL_U / IN), " in from the outer face"),
             note2 = "wall: no holes (U-channel bonded inside); M3 holes in the top leg = brain screws") long_2d(0);
  sheet_part([0, Y[4]], L, 2 * LA, "E  Back L - same, 1 pc (x from the hood's LEFT end, as for the front)",
             str("PG7 gland 12.5 mm at ", f3(POW / IN), " in; vent 12.5 mm at ", jn(VENTS), " in; both ", f3(PZ / IN), " in up"),
             note2 = "top leg: same #8 holes; M3 holes = driver screws") long_2d(1);
  sheet_part([0, Y[5]], L, 2 * TUBE + 6, "H  Tube - 1/2 in square, 1/16 wall, 1 pc: top face (lower), side (upper)",
             str("top: 3/8 in access at ", jn(TS), " in (+ 4.3 mm in the bottom wall); side: 1/4 in cross holes at ", jn(HOOKS), " in")) tube_2d();
  y7 = Y[6];
  sw = W + 4.6 * IN;
  sheet_part([0, y7], W - 2 * TA, LA + ET, "F1  Left end L - 5.75 in", "top leg trimmed to 5/8 in") end_2d(false);
  sheet_part([sw, y7], W - 2 * TA, LA + ET, "F2  Right end L (outside, front at left)", str("panel row ", f3(ROW_Z / IN), " in up")) end_2d(true);
  sheet_part([2 * sw + 1.0 * IN, y7], RFW[0] - 0.6, RFW[1] - 0.6, "I  RF insert - 1/8 in acrylic/HDPE", "flush in the plate") rf_2d();
  sheet_part([0, y7 + LA + ET + 2.2 * IN], L - 2 * TA, CH_L, "G  U-channel 1/4 x 1/2 x 1/16 in (1/8 in slot), 2 pcs, no holes", "web epoxied to the wall") square([L - 2 * TA, CH_L]);
  yt = y7 + LA + ET + 2.2 * IN + CH_L + 3.2 * IN;
  if (view == "cutparts" || view == "cuttext")
    for (p = [[-3 * IN, -1.5 * IN], [max(L + 30 * IN, 4 * sw), yt + 0.5 * IN]]) translate(p) square(0.05);
  if (ANNOT) {
    t2([0, yt - 0.6 * IN], str("AquaLight minimal hood ", L_in, " in - cut sheet (1:1, mm units). Overall ", f3(L / IN), " x ", f3(W / IN),
       " x ", f3(HOOD_H / IN), " in (", f3(ALL_H / IN), " in over the tube). Strip runs ", len(RUNS), " x ", f3(RUN / IN), " in."), TXT * 1.3);
    t2([0, yt - 1.7 * IN], str("x is measured from the LEFT end, y from the FRONT face. Tapped 8-32: drill #29 (3.6 mm). Clearance #8: 4.3 mm. Strips centered ",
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

echo(str("DIMS L=", L_in, " HOOD_H=", f3(HOOD_H / IN), " ALL_H=", f3(ALL_H / IN), " WIN=", f3(WIN_Z0 / IN), "-", f3(WIN_Z1 / IN),
         " PLY=", f3(Z_PLY0 / IN), "-", f3(Z_TOP0 / IN), " LED_Z=", f3(LED_Z / IN), " LED_above_win=", f3((LED_Z - WIN_Z1) / IN), "in/", f1(LED_Z - WIN_Z1), "mm",
         " BAY_CLEAR=", f1(Z_TOP0 - WIN_Z1), "mm SPACE(PCB face->window)=", f1(SPACE), "mm",
         " MARGINS=", [for (p = PART_H) [p[0], f1(SPACE - p[1])]],
         " OPENING=", f3((APT1 - APT0) / IN), " LIP_ANGLE_OUTER=", f1(th(sy(0) - APT0)), " DIRECT=", [for (i = [0 : 3]) round(direct(sy(i)) * 1000) / 10],
         " RUN=", f3(RUN / IN), " RUNS=", len(RUNS), " BAY=", jn(BAY), " BAYCUT=", jn(BAYCUT), " SLOTS=", [for (s = SLOTS) [f3(s[0] / IN), f3(s[1] / IN)]],
         " PLATE=", f3(PL_X0 / IN), "-", f3(PL_X1 / IN), " (", f3((PL_X1 - PL_X0) / IN), " in) WINDOW=", f3((WX1 - WX0) / IN), "x", f3((WY1 - WY0) / IN),
         " STRIPS_Y=", jn([for (i = [0 : 3]) sy(i)]), " TLX=", jn(TLX), " N_TL=", 2 * len(TLX), " PSX=", jn(PSX), " TS=", jn(TS), " HOOKS=", jn(HOOKS),
         " POW=", f3(POW / IN), " VENTS=", jn(VENTS), " PZ=", f3(PZ / IN), " ROW_Z=", f3(ROW_Z / IN),
         " PANEL_BTN=", jn([for (b = PNL_BTN) PNL_Y0 + b]), " PANEL_LED=", jn([for (b = PNL_LED) PNL_Y0 + b]), " PANEL_M3=", jn([for (b = PNL_HOLE) PNL_Y0 + b]),
         " BRAIN=", [f1(BR_X0), f1(BR_Y0)], " DRIVER=", [f1(DR_X0), f1(DR_Y0)], " DRV_FOOT=", DR_FOOT, " DRV_TO_BAY=", [f1(DR_X0 - BAY[0]), f1(BAY[1] - DR_X0 - DR_FOOT[0])],
         " DRV_BRAIN_GAP=", SPLIT ? f1(DR_Y0 - BR_Y0 - 64) : f1(BR_X0 - DR_X0 - DR_WID), " PLUG_POCKET=", [for (v = PLUG_POCKET) f1(v)],
         " PLUG_END_Y=", f1(dpos([107.75 + DR_PLUG, 16.75])[1]), " BRAIN_TO_PANEL=", f1(PCB_FX - PCB_T - BR_X0 - 58), " ANT=", [f1(ANT[0]), f1(ANT[1])], " RF0=", [f3(RF0[0] / IN), f3(RF0[1] / IN)], "in",
         " RF_y_mm=", f1(RF0[1]), "-", f1(RF0[1] + RFW[1]), " BOARD_HOLES=", [for (h = BOARD_HOLES) [f3(h[0] / IN), f3(h[1] / IN)]]));
echo(str("PANEL rev D BTN_Y=", [for (b = PNL_BTN) f3((PNL_Y0 + b) / IN)], " LED_Y=", [for (b = PNL_LED) f3((PNL_Y0 + b) / IN)], " M3_Y=", [for (b = PNL_HOLE) f3((PNL_Y0 + b) / IN)],
         " J1_PLUG_X=", [round(PCB_FX - PCB_T - PNL_PLUG - L), round(PCB_FX - PCB_T - L)], " J1_Y=", [round(PNL_Y0 + 70.6), round(PNL_Y0 + 93)], " J1_Z=", [round(ROW_Z - 2.9), round(ROW_Z + 2.9)],
         " POCKET_X=", round(POCKET[0] - L), " BRAIN_X1=", round(BR_X0 + 58 - L), " BRAIN_Y1=", round(BR_Y0 + 64), " LED_Z=", round(LED_Z), " RUN_END=", round(RUNS[len(RUNS) - 1][1] - L), " WIN_Z1=", round(WIN_Z1)));
