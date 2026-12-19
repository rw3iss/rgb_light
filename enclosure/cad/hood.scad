// =====================================================================
//  AquaLight LED hood — parametric OpenSCAD model
//  Units: millimeters internally; all inputs are given in inches.
//
//  Views (set with -D 'view="..."'):
//    assembled  3/4 view of the finished hood
//    exploded   parts pulled apart
//    section    cross-section through the electronics zone (labeled)
//    top        top view of the control end (buttons, LED windows)
//    rear       rear view of the control end (power input, switch, vents)
//    bottom     bottom view, lens shown clear (center gap visible)
//    bay        bottom view of the electronics end, lens removed
//    cutsheet   dimensioned 2D cut sheet (export SVG or PNG)
//    cutdxf     2D cut outlines only, no text (export DXF for CNC/laser)
//
//  Example:
//    openscad -o hood48.png -D 'L_in=48' -D 'view="assembled"' hood.scad
// =====================================================================

/* ---------------- user parameters ---------------- */
L_in          = 48;     // hood length: 18, 24 or 48 (any 12..60 works)
center_gap_in = 2.5;    // LED-free gap over a center brace (only used when L_in > 36); 0 = none
tank_depth_in = 13;     // outside front-to-back depth of the tank (for rim legs)
view          = "assembled";
show_legs     = true;   // rim-mount legs
show_hooks    = true;   // stainless screw eyes for a hanging kit
show_elec     = true;   // boards, connectors

/* ---------------- stock / design constants ---------------- */
IN      = 25.4;
T       = 0.5   * IN;   // poplar thickness (1/2 x 3 nominal hobby board)
H       = 2.5   * IN;   // poplar actual width = rail height
PLY     = 0.25  * IN;   // Baltic birch plywood
AL      = 0.063 * IN;   // 5052 aluminum sheet (heat-spreader top)
LENS_T  = 0.118 * IN;   // 1/8 in extruded acrylic
GW      = 0.125 * IN;   // lens groove width (one full-kerf saw pass)
GD      = 0.25  * IN;   // lens groove depth
GZ      = 0.25  * IN;   // groove bottom above rail bottom edge (drip lip)
LED_CH  = 3.75  * IN;   // LED chamber inside depth
EL_CH   = 2.75  * IN;   // electronics chamber inside depth
LEG_T   = 0.125 * IN;   // rim-leg flat bar thickness
LEG_W   = 0.75  * IN;   // rim-leg flat bar width
CLR     = IN / 32;      // sliding clearance

L       = L_in * IN;
W       = 3 * T + LED_CH + EL_CH;   // overall width (8.0 in)
DIV_Y   = T + LED_CH;               // divider front face
DIV_Z   = 0.5 * IN;                 // divider bottom (clears the lens)
AL_W    = DIV_Y + T;                // aluminum covers front rail + LED chamber + divider
EY0     = DIV_Y + T;                // electronics chamber front
EY1     = W - T;                    // electronics chamber back
SPLIT   = L_in > 36;                // 48 in: two aluminum halves + center rib
GAP     = SPLIT ? center_gap_in * IN : 0;
LEDC_Y  = T + LED_CH / 2;           // LED chamber centerline
STRIP_Z = H;                        // strips stick to the underside of the aluminum
LENS_L  = L - 2 * T - 2 * CLR;
LENS_W  = W - 2 * T + 2 * GD - 2 * CLR;
LEG_L   = tank_depth_in * IN + 1 * IN;

/* ---------------- electronics layout (from the right end) ---------------- */
M        = 0.3 * IN;
// measured boards (mm): driver 100 x 50, brain 64 x 58 (antenna on a 64 mm edge), 4 x M3 each
DRV_LEN = 100;  DRV_WID = 50;  BRN_LEN = 64;  BRN_WID = 58;  HOLE_IN = 3.5;  // hole inset from edges (nominal)
BRAIN_X1 = L - T - M;            BRAIN_X0 = BRAIN_X1 - BRN_LEN;
DRV_X1   = BRAIN_X0 - M;         DRV_X0   = DRV_X1 - DRV_LEN;
DRV_Y0   = EY0 + 0.1 * IN;       DRV_Y1   = DRV_Y0 + DRV_WID;
BRN_Y1   = EY1 - 0.1 * IN;       BRN_Y0   = BRN_Y1 - BRN_WID;   // antenna edge = BRN_Y1 (faces the wooden rear rail)
PWR_X1   = DRV_X0 - M;           PWR_X0   = PWR_X1 - 2.5 * IN;
PNL_X1   = PWR_X0 - M;           PNL_X0   = PNL_X1 - 2.8 * IN;
PNL_CX   = (PNL_X0 + PNL_X1) / 2;
PNL_CY   = (EY0 + EY1) / 2 + 0.15 * IN;
JACK_X   = PWR_X0 + 0.75 * IN;
SW_X     = PWR_X0 + 1.85 * IN;
JACK_Z   = 1.25 * IN;
CAR_X0   = DRV_X0 - 0.2 * IN;    CAR_X1 = BRAIN_X1 + 0.2 * IN;
CAR_Y0   = EY0 + 0.05 * IN;      CAR_Y1 = EY1 - 0.05 * IN;
CAR_SP   = 0.55 * IN;            // carrier hangs on 1/2 in spacers, below the ledger
CAR_Z    = H - CAR_SP - PLY;
STANDOFF = 10;                   // M3 x 10 mm standoffs under the carrier
BTN_DX   = [-0.825, -0.275, 0.275, 0.825] * IN;
BTN_NAME = ["POWER", "MODE", "DOWN", "UP"];
LED_DX   = [-1.2, 1.2] * IN;
LED_NAME = ["STATUS", "NET"];

/* ---------------- LED strips ---------------- */
// default order front (viewer side) -> back; the app has a position setting if you reorder
// [name, LEDs per inch, width mm, color, y offset from chamber centerline]
STRIPS = [
  ["WHITE",   1,  8, [1.00, 1.00, 0.92], -0.825 * IN],
  ["RGB",     1, 10, [0.95, 0.35, 0.85], -0.275 * IN],
  ["RGBW F",  2, 10, [0.30, 0.85, 1.00],  0.275 * IN],
  ["RGBW B",  2, 10, [0.20, 0.65, 0.95],  0.825 * IN]
];
RUN_AVAIL = L - 2 * T - 2 * 0.5 * IN;            // keep 1/2 in clear at each end for leads
SEG       = 3 * IN;                              // common cut multiple (3 LEDs @ 1/in, 6 @ 2/in)
function seglen(a) = floor(a / SEG + 1e-6) * SEG;
HALF_LEN  = seglen((RUN_AVAIL - GAP) / 2);
FULL_LEN  = seglen(RUN_AVAIL);
// list of [x0, x1] strip runs
RUNS = (SPLIT && GAP > 0)
  ? [[L / 2 - GAP / 2 - HALF_LEN, L / 2 - GAP / 2], [L / 2 + GAP / 2, L / 2 + GAP / 2 + HALF_LEN]]
  : [[L / 2 - FULL_LEN / 2, L / 2 + FULL_LEN / 2]];

/* ---------------- colors ---------------- */
C_POPLAR = [0.86, 0.74, 0.52];
C_PLY    = [0.93, 0.84, 0.66];
C_ALTOP  = [0.22, 0.23, 0.25];
C_ALBAR  = [0.78, 0.80, 0.83];
C_LENS   = view == "bottom" ? [0.75, 0.9, 1.0, 0.12] : [0.65, 0.85, 1.00, 0.30];
C_PCB_D  = [0.10, 0.45, 0.20];
C_PCB_B  = [0.10, 0.25, 0.60];
C_PCB_P  = [0.12, 0.12, 0.12];
C_TERM   = [0.10, 0.60, 0.30];
C_STEEL  = [0.75, 0.75, 0.78];
C_RUBBER = [0.10, 0.10, 0.10];
C_TEXT   = [0.05, 0.05, 0.05];
C_RED    = [0.85, 0.10, 0.10];

/* ---------------- hole lists ---------------- */
function spaced(a, b, maxgap) =
  let(n = max(1, ceil((b - a) / maxgap))) [for (i = [0 : n]) a + (b - a) * i / n];

// aluminum top screws (#6 stainless): front rail row, divider row, right end cap, center rib
AL_SCREWS = concat(
  [for (x = spaced(1.5 * IN, L - 1.5 * IN, 6 * IN)) if (!SPLIT || abs(x - L / 2) > 0.75 * IN) [x, T / 2]],
  [for (x = spaced(1.5 * IN, L - 1.5 * IN, 6 * IN)) if (!SPLIT || abs(x - L / 2) > 0.75 * IN) [x, DIV_Y + T / 2]],
  [[L - T / 2, LEDC_Y]],
  SPLIT ? [[L / 2 - 0.25 * IN, LEDC_Y - 1 * IN], [L / 2 - 0.25 * IN, LEDC_Y + 1 * IN],
           [L / 2 + 0.25 * IN, LEDC_Y - 1 * IN], [L / 2 + 0.25 * IN, LEDC_Y + 1 * IN]] : []
);
// control plate screws: ledger row, rear rail row, right end cap
PL_SCREWS = concat(
  [for (x = spaced(1.5 * IN, L - 1.5 * IN, 6 * IN)) [x, EY0 + 0.25 * IN]],
  [for (x = spaced(1.5 * IN, L - 1.5 * IN, 6 * IN)) [x, W - T / 2]],
  [[L - T / 2, (EY0 + EY1) / 2 - 0.6 * IN]]
);
EYES = [[2 * IN, T / 2], [L - 2 * IN, T / 2], [2 * IN, W - T / 2], [L - 2 * IN, W - T / 2]];
// carrier-to-plate screws: front row clear of the ledger
CAR_SCREWS = [[CAR_X0 + 0.25 * IN, EY0 + 0.7 * IN], [CAR_X1 - 0.25 * IN, EY0 + 0.7 * IN],
              [CAR_X0 + 0.25 * IN, CAR_Y1 - 0.2 * IN], [CAR_X1 - 0.25 * IN, CAR_Y1 - 0.2 * IN],
              [(DRV_X1 + BRAIN_X0) / 2, EY0 + 0.7 * IN], [(DRV_X1 + BRAIN_X0) / 2, CAR_Y1 - 0.2 * IN]];
BOARDS = [[DRV_X0, DRV_X1, DRV_Y0, DRV_Y1], [BRAIN_X0, BRAIN_X1, BRN_Y0, BRN_Y1]];

/* =====================================================================
   2D part profiles (used for both the 3D model and the cut sheet)
   ===================================================================== */
module slot2d(len, w) { hull() { translate([-len/2 + w/2, 0]) circle(d = w, $fn = 24); translate([len/2 - w/2, 0]) circle(d = w, $fn = 24); } }

// front rail: x = hood X, y = Z (height)
module rail_front_2d() { square([L, H]); }

// rear rail seen from the FRONT (inside face): x = hood X, y = Z
module rail_rear_2d() {
  difference() {
    square([L, H]);
    translate([JACK_X, JACK_Z]) circle(d = 16, $fn = 48);        // GX16 panel socket
    translate([SW_X,   JACK_Z]) circle(d = 0.5 * IN, $fn = 48);  // 1/2 in toggle bushing
    for (x = [DRV_X0 + 0.6 * IN : 1.1 * IN : BRAIN_X1 - 0.4 * IN])
      for (z = [0.68 * IN, 2.12 * IN]) translate([x, z]) slot2d(0.8 * IN, 0.25 * IN);
  }
}

// end cap: x = Y - T (front to back), y = Z
module end_cap_2d(right = false) {
  difference() {
    square([W - 2 * T, H]);
    for (z = [0.85 * IN, 2.0 * IN]) translate([LEDC_Y - T, z]) slot2d(1.75 * IN, 0.25 * IN);
  }
}

// divider: x = X - T, y = Z - DIV_Z
module divider_2d() {
  difference() {
    square([L - 2 * T, H - DIV_Z]);
    for (x = [DRV_X0 + 0.5 * IN, DRV_X0 + 1.5 * IN, DRV_X0 + 2.5 * IN])
      translate([x - T, 0.9 * IN]) circle(d = 0.375 * IN, $fn = 32);
  }
}

// ledger: x = X - T, y = Z (1/2 x 1/2 strip glued behind the divider top)
module ledger_2d() { square([L - 2 * T, T]); }

// center rib (48 in only): laid flat, x = X, y = Y - T
module rib_2d() { square([1 * IN, LED_CH]); }

// aluminum top piece from x0 to x1: x = X - x0, y = Y
module al_top_2d(x0, x1) {
  difference() {
    square([x1 - x0, AL_W]);
    for (p = AL_SCREWS) if (p[0] > x0 && p[0] < x1) translate([p[0] - x0, p[1]]) circle(d = 3.8, $fn = 20);
    if (show_hooks) for (p = EYES) if (p[1] < AL_W && p[0] > x0 && p[0] < x1) translate([p[0] - x0, p[1]]) circle(d = 4.8, $fn = 20);
  }
}

// control plate: x = X, y = Y - AL_W
module plate_2d() {
  difference() {
    square([L, W - AL_W]);
    for (dx = BTN_DX) translate([PNL_CX + dx, PNL_CY - AL_W]) circle(d = 0.25 * IN, $fn = 32);
    for (dx = LED_DX) translate([PNL_CX + dx, PNL_CY - AL_W]) circle(d = 0.125 * IN, $fn = 24);
    for (p = PL_SCREWS) translate([p[0], p[1] - AL_W]) circle(d = 3.8, $fn = 20);
    if (show_hooks) for (p = EYES) if (p[1] > AL_W) translate([p[0], p[1] - AL_W]) circle(d = 4.8, $fn = 20);
  }
}

// electronics carrier: x = X - CAR_X0, y = Y - CAR_Y0. Slotted M3 holes = +/-5 mm adjust.
module carrier_2d() {
  difference() {
    square([CAR_X1 - CAR_X0, CAR_Y1 - CAR_Y0]);
    for (p = CAR_SCREWS) translate([p[0] - CAR_X0, p[1] - CAR_Y0]) circle(d = 3.8, $fn = 20);
    // driver 100 x 50 mm and brain 64 x 58 mm: 4-corner M3 holes, slotted +/-5 mm along X
    for (b = BOARDS) for (x = [b[0] + HOLE_IN, b[1] - HOLE_IN]) for (y = [b[2] + HOLE_IN, b[3] - HOLE_IN])
      translate([x - CAR_X0, y - CAR_Y0]) slot2d(13.4, 3.4);
  }
}

module lens_2d() { square([LENS_L, LENS_W]); }

// rim leg: x = across width (LEG_W), y = along tank depth
module leg_2d() {
  difference() {
    square([LEG_W, LEG_L]);
    for (y = [LEG_L / 2 - W / 2 + T / 2, LEG_L / 2 + W / 2 - T / 2]) translate([LEG_W / 2, y]) rotate(90) slot2d(1 * IN, 4.2);
  }
}

/* =====================================================================
   3D parts
   ===================================================================== */
module groove(y0) { translate([-1, y0, GZ]) cube([L + 2, GD + 1, GW]); }

module rail_front() {
  difference() {
    translate([0, T, 0]) rotate([90, 0, 0]) linear_extrude(T) rail_front_2d();
    groove(T - GD);
  }
}
module rail_rear() {
  difference() {
    translate([0, W, 0]) rotate([90, 0, 0]) linear_extrude(T) rail_rear_2d();
    groove(W - T - 1);
    // inside counterbores leave a 1/4 in wall for the connector and toggle nuts
    translate([JACK_X, W - T - 1, JACK_Z]) rotate([-90, 0, 0]) cylinder(d = 1 * IN, h = T / 2 + 1, $fn = 48);
    translate([SW_X,   W - T - 1, JACK_Z]) rotate([-90, 0, 0]) cylinder(d = 0.75 * IN, h = T / 2 + 1, $fn = 48);
  }
}
// map 2D (u = Y - T, v = Z) into an end cap at X = x0
module end_cap(x0, right) {
  multmatrix([[0, 0, 1, x0], [1, 0, 0, T], [0, 1, 0, 0], [0, 0, 0, 1]]) linear_extrude(T) end_cap_2d(right);
}
module divider() { translate([T, DIV_Y + T, DIV_Z]) rotate([90, 0, 0]) linear_extrude(T) divider_2d(); }
module ledger()  { translate([T, EY0 + T, H - T]) rotate([90, 0, 0]) linear_extrude(T) ledger_2d(); }
module rib()     { translate([L / 2 - 0.5 * IN, T, H - T]) linear_extrude(T) rib_2d(); }
module al_top()  {
  if (SPLIT) { translate([0, 0, H]) linear_extrude(AL) al_top_2d(0, L / 2);
               translate([L / 2, 0, H]) linear_extrude(AL) al_top_2d(L / 2, L); }
  else         translate([0, 0, H]) linear_extrude(AL) al_top_2d(0, L);
}
module plate()   { translate([0, AL_W, H]) linear_extrude(PLY) plate_2d(); }
module overlay() { translate([PNL_CX - 1.75 * IN, PNL_CY - 0.6 * IN, H + PLY]) cube([3.5 * IN, 1.2 * IN, 0.25]); }
module overlay_marks() {   // printed button rings and LED windows on the overlay
  for (dx = BTN_DX) translate([PNL_CX + dx, PNL_CY, H + PLY + 0.25]) difference() { cylinder(d = 0.42 * IN, h = 0.2, $fn = 40); cylinder(d = 0.34 * IN, h = 1, center = true, $fn = 40); }
  for (dx = BTN_DX) color([0.55, 0.55, 0.58]) translate([PNL_CX + dx, PNL_CY, H + PLY + 0.25]) cylinder(d = 0.25 * IN, h = 0.2, $fn = 32);
  color([0.2, 0.9, 0.3]) translate([PNL_CX + LED_DX[0], PNL_CY, H + PLY + 0.25]) cylinder(d = 0.125 * IN, h = 0.3, $fn = 24);
  color([0.2, 0.5, 1.0]) translate([PNL_CX + LED_DX[1], PNL_CY, H + PLY + 0.25]) cylinder(d = 0.125 * IN, h = 0.3, $fn = 24);
}
// stainless / fiberglass mesh glued behind every vent slot
module meshes() {
  translate([DRV_X0 + 0.1 * IN, W - T - 0.6, 0.45 * IN]) cube([BRAIN_X1 - DRV_X0 - 0.2 * IN, 0.6, 1.95 * IN]);
  for (x = [T, L - T - 0.6]) translate([x, LEDC_Y - 1.05 * IN, 0.65 * IN]) cube([0.6, 2.1 * IN, 1.6 * IN]);
}
module carrier() { translate([CAR_X0, CAR_Y0, CAR_Z]) linear_extrude(PLY) carrier_2d(); }
module lens()    { translate([T + CLR, T - GD + CLR, GZ]) linear_extrude(LENS_T) lens_2d(); }
module leg(x0)   { translate([x0, W / 2 - LEG_L / 2, -LEG_T]) linear_extrude(LEG_T) leg_2d(); }
module bumpers(x0) {
  for (y = [W / 2 - LEG_L / 2 + 0.6 * IN, W / 2 + LEG_L / 2 - 0.6 * IN])
    translate([x0 + LEG_W / 2, y, -LEG_T - 3]) cylinder(d = 0.5 * IN, h = 3, $fn = 24);
}
module eye(p) {
  translate([p[0], p[1], H + (p[1] < AL_W ? AL : PLY)]) {
    translate([0, 0, 2]) cylinder(d = 6, h = 4, $fn = 16);
    translate([0, 0, 15]) rotate([90, 0, 0]) rotate_extrude($fn = 32) translate([7, 0]) circle(d = 3.5, $fn = 12);
  }
}

module strips() {
  for (r = RUNS) for (s = STRIPS) {
    len = r[1] - r[0];
    y = LEDC_Y + s[4];
    S(s[3] * 0.55) translate([r[0], y - s[2] / 2, STRIP_Z - 2]) cube([len, s[2], 2]);
    n = round(len / IN * s[1]);
    S(s[3]) for (i = [0 : n - 1])
      translate([r[0] + (i + 0.5) * len / n - 2.5, y - 2.5, STRIP_Z - 3.2]) cube([5, 5, 1.2]);
  }
  // center-gap jumpers (one per strip) under the rib
  if (len(RUNS) > 1) for (s = STRIPS) S([0.9, 0.1, 0.1])
    translate([RUNS[0][1] - 2, LEDC_Y + s[4] - 0.7, H - T - 2]) cube([GAP + 4, 1.4, 1.4]);
}

module box(p0, p1) { translate(p0) cube(p1 - p0); }
module electronics() {
  // driver: hangs under the carrier; terminals along the front (divider) edge
  dz = CAR_Z - STANDOFF;
  S(C_PCB_D) box([DRV_X0, DRV_Y0, dz - 1.6], [DRV_X1, DRV_Y1, dz]);
  S(C_TERM) for (i = [0 : 3]) translate([DRV_X0 + 8 + i * 20, DRV_Y0 + 1, dz - 1.6 - 10]) cube([17.5, 8, 10]); // 4 x 5-pin strip terminals
  S(C_TERM) translate([DRV_X1 - 14, DRV_Y1 - 12, dz - 1.6 - 10]) cube([10.2, 8, 10]); // power in
  S([0.9, 0.3, 0.1]) translate([DRV_X1 - 15, DRV_Y0 + 20, dz - 1.6 - 9]) cube([11, 4, 9]); // fuse
  S(C_PCB_B) box([BRAIN_X0, BRN_Y0, dz - 1.6], [BRAIN_X1, BRN_Y1, dz]);
  S([0.85, 0.7, 0.2]) box([BRAIN_X0 + 6, BRN_Y1 - 7, dz - 1.7], [BRAIN_X1 - 6, BRN_Y1 - 1, dz - 1.6]); // antenna
  S(C_STEEL) translate([BRAIN_X0 - 1, BRN_Y0 + 20, dz - 1.6 - 3.2]) cube([7.5, 9, 3.2]); // USB-C
  S(C_STEEL) for (b = BOARDS) for (x = [b[0] + HOLE_IN, b[1] - HOLE_IN]) for (y = [b[2] + HOLE_IN, b[3] - HOLE_IN])
    translate([x, y, dz]) cylinder(d = 5, h = STANDOFF, $fn = 6);
  S(C_STEEL) for (p = CAR_SCREWS) translate([p[0], p[1], CAR_Z + PLY]) cylinder(d = 8, h = CAR_SP, $fn = 20); // spacers
  // front panel board directly under the plate, tact switches poking into the holes
  pz = H + PLY - 9.2;
  S(C_PCB_P) box([PNL_X0, PNL_CY - 0.4 * IN, pz - 1.6], [PNL_X1, PNL_CY + 0.4 * IN, pz]);
  S([0.3, 0.3, 0.3]) for (dx = BTN_DX) translate([PNL_CX + dx - 3, PNL_CY - 3, pz]) cube([6, 6, 3.5]);
  S([0.6, 0.6, 0.6]) for (dx = BTN_DX) translate([PNL_CX + dx, PNL_CY, pz]) cylinder(d = 3.4, h = 9.2, $fn = 16);
  S([0.2, 0.9, 0.3]) translate([PNL_CX + LED_DX[0], PNL_CY, pz]) cylinder(d = 3, h = 8.5, $fn = 16);
  S([0.2, 0.5, 1.0]) translate([PNL_CX + LED_DX[1], PNL_CY, pz]) cylinder(d = 3, h = 8.5, $fn = 16);
  // GX16 socket and toggle switch (inside bodies + outside parts)
  S(C_STEEL) {
    translate([JACK_X, W - T / 4, JACK_Z]) rotate([-90, 0, 0]) cylinder(d = 19, h = 8, $fn = 32);
    translate([JACK_X, W - T - 22, JACK_Z]) rotate([-90, 0, 0]) cylinder(d = 15, h = 22, $fn = 32);
    translate([SW_X, W - T - 25, JACK_Z]) translate([-8, 0, -12]) cube([16, 25, 24]);
    translate([SW_X, W, JACK_Z]) rotate([-90, 0, 0]) cylinder(d = 12, h = 10, $fn = 32);
  }
  S(C_RUBBER) translate([SW_X, W + 10, JACK_Z]) rotate([-90, 0, 0]) cylinder(d1 = 14, d2 = 6, h = 14, $fn = 32); // boot
}

/* =====================================================================
   Assembly with explode / section support
   ===================================================================== */
EXP = view == "exploded";
SEC = view == "section";
SEC_X = DRV_X0 + 1.2 * IN;
module slab() { translate([SEC_X - 1, -200, -200]) cube([2, W + 400, H + 400]); }
module P(c, ex = [0, 0, 0], cut = true) {
  translate(EXP ? ex : [0, 0, 0])
    if (SEC && cut) color(c) render() intersection() { children(); slab(); }
    else if (c == undef) children();
    else color(c) children();
}
// colored sub-part that is also clipped in section view (multi-color modules)
module S(c) { if (SEC) color(c) render() intersection() { children(); slab(); } else color(c) children(); }

module assembly(lens_on = true, elec = true, alu = true) {
  P(C_POPLAR, [0, -70, 0]) rail_front();
  P(C_POPLAR, [0, 70, 0]) rail_rear();
  P(C_POPLAR, [-90, 0, 0]) end_cap(0, false);
  P(C_POPLAR, [90, 0, 0]) end_cap(L - T, true);
  P(C_POPLAR, [0, 0, 40]) divider();
  P(C_POPLAR, [0, 25, 110]) ledger();
  if (SPLIT) P(C_POPLAR, [0, 0, 60]) rib();
  if (alu) P(C_ALTOP, [0, -40, 200]) al_top();
  P(C_PLY, [0, 60, 260]) plate();
  P([0.97, 0.97, 0.97, 0.55], [0, 60, 262]) overlay();
  P([0.15, 0.15, 0.15], [0, 60, 262], false) overlay_marks();
  P([0.25, 0.25, 0.27], [0, 0, 0]) meshes();
  if (lens_on) P(C_LENS, [-120, 0, -90]) lens();
  if (elec) {
    P(C_PLY, [0, 110, 150]) carrier();
    if (show_elec) P(undef, [0, 110, 150], false) electronics();
  }
  P(undef, [0, -40, 120], false) strips();
  if (show_legs) {
    P(C_ALBAR, [0, 0, -160]) leg(0);
    P(C_ALBAR, [0, 0, -160]) leg(L - LEG_W);
    P(C_RUBBER, [0, 0, -160]) { bumpers(0); bumpers(L - LEG_W); }
  }
  if (show_hooks) P(C_STEEL, [0, 0, 340]) for (p = EYES) eye(p);
}

/* =====================================================================
   Labels
   ===================================================================== */
FONT = "Liberation Sans:style=Bold";
// text facing +X (for the section view seen from the right end)
module ltx(p, s, t, h = "left") { color(C_TEXT) translate(p) rotate([90, 0, 90]) linear_extrude(0.5) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module lnx(a, b) { color(C_RED) hull() { translate(a) cube(0.8, center = true); translate(b) cube(0.8, center = true); } }

module section_labels() {
  X = SEC_X + 3;
  s = 3.0;
  ltx([X, W / 2, H + 30], 5, str("CROSS-SECTION  (", L_in, " in hood, cut through driver)"), "center");
  // left-side callouts (LED chamber)
  lnx([X, T / 2, H + AL / 2],      [X, -10, H + 18]);   ltx([X, -12, H + 18], s, "1/16 in aluminum top = heat spreader (painted)", "right");
  lnx([X, LEDC_Y - 0.6 * IN, H - 2], [X, -10, H + 6]);  ltx([X, -12, H + 6], s, "strips, front->back (see labels)", "right");
  lnx([X, T / 2, H / 2],           [X, -10, H / 2 + 6]); ltx([X, -12, H / 2 + 6], s, "front rail 1/2 x 2-1/2 in poplar", "right");
  lnx([X, LEDC_Y, (GZ + H) / 2],    [X, -10, 28]);        ltx([X, -12, 28], s, "air gap ~2 in (min 1/2 in)", "right");
  lnx([X, T - GD / 2, GZ + GW / 2], [X, -10, 12]);        ltx([X, -12, 12], s, "1/8 x 1/4 in groove + dielectric grease", "right");
  lnx([X, 1.2 * IN, GZ + LENS_T / 2], [X, -10, 0]);       ltx([X, -12, 0], s, "1/8 in acrylic lens (slides out)", "right");
  lnx([X, T / 2, GZ / 2],          [X, -10, -12]);        ltx([X, -12, -12], s, "1/4 in drip lip", "right");
  // right-side callouts (electronics chamber)
  lnx([X, DIV_Y + T / 2, 1.0 * IN], [X, W + 10, 4]);      ltx([X, W + 12, 4], s, "divider (wire holes)", "left");
  lnx([X, EY0 + T / 2, H - T / 2], [X, W + 10, H + 18]);  ltx([X, W + 12, H + 18], s, "ledger 1/2 x 1/2 in", "left");
  lnx([X, W - 1 * IN, H + PLY / 2], [X, W + 10, H + 6]);  ltx([X, W + 12, H + 6], s, "1/4 in Baltic birch control plate", "left");
  lnx([X, W - 1.5 * IN, CAR_Z + PLY / 2], [X, W + 10, H - 12]); ltx([X, W + 12, H - 12], s, "carrier on 1/2 in spacers, M3 slots", "left");
  lnx([X, W - 1.5 * IN, CAR_Z - STANDOFF - 1], [X, W + 10, H - 26]); ltx([X, W + 12, H - 26], s, "driver 100 x 50 mm on 10 mm standoffs", "left");
  for (st = STRIPS) ltx([X, LEDC_Y + st[4], H - (st[4] < 0 ? 0 : 0) - (abs(st[4]) > 0.5 * IN ? 8 : 14)], 2.3, st[0], "center");
  lnx([X, W - T / 2, H / 2 - 10], [X, W + 10, 18]);       ltx([X, W + 12, 18], s, "rear rail (vents + mesh)", "left");
  // dimensions
  ltx([X, W / 2, -22], 4, str("overall ", W / IN, " in (", round(W), " mm) wide  x  ", (H + PLY) / IN, " in (", round(H + PLY), " mm) tall"), "center");
}

// text facing +Z (top view)
module ltz(p, s, t, h = "center") { color(C_TEXT) translate(p) linear_extrude(0.5) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module top_labels() {
  z = H + PLY + 1;
  for (i = [0 : 3]) ltz([PNL_CX + BTN_DX[i], PNL_CY + 0.33 * IN, z], 2.3, BTN_NAME[i]);
  for (i = [0 : 1]) ltz([PNL_CX + LED_DX[i], PNL_CY - 0.33 * IN, z], 2.6, LED_NAME[i]);
  ltz([PNL_CX, PNL_CY - 0.45 * IN - 2, z], 2.2, "printed vinyl / polyester overlay seals the holes");
  ltz([L - 3.5 * IN, LEDC_Y, AL + H + 1], 4, "aluminum top (LED heat spreader)");
  if (show_hooks) ltz([L - 2 * IN, W - T / 2 - 7, z], 2.6, "screw eye");
  ltz([BRAIN_X0 + 1.1 * IN, (EY0 + EY1) / 2, z], 2.6, "brain below (antenna to rear rail)");
  ltz([DRV_X0 + 1.75 * IN, (EY0 + EY1) / 2, z], 2.6, "driver below");
}

// text facing +Y (rear view)
module lty(p, s, t, h = "center") { color(C_TEXT) translate(p) rotate([90, 0, 180]) linear_extrude(0.5) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module rear_labels() {
  y = W + 26;
  lty([JACK_X, y, JACK_Z - 19], 3.2, "12 V IN (GX16-2)");
  lty([SW_X, y, JACK_Z + 19], 3.2, "POWER (20 A toggle, boot)");
  lty([(DRV_X0 + BRAIN_X1) / 2, y, H + 14], 3.2, "vent slots (mesh behind)");
}

// text facing -Z (bottom view, mirrored so it reads correctly from below)
module ltb(p, s, t, h = "center") { color(C_TEXT) translate(p) mirror([0, 1, 0]) linear_extrude(0.5) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module bottom_labels() {
  z = -LEG_T - 8;
  ltb([L / 2, W + 36, z], 19, str("BOTTOM VIEW - ", L_in, " in hood, lens hidden", GAP > 0 ? str(", ", center_gap_in, " in center gap over brace") : ""));
  for (i = [0 : len(RUNS) - 1]) ltb([(RUNS[i][0] + RUNS[i][1]) / 2, -24, z], 20,
    str("LED run ", (RUNS[i][1] - RUNS[i][0]) / IN, " in"));
  if (len(RUNS) > 1) ltb([L / 2, -60, z], 16, "gap: jumpers wire both halves in parallel");
  ltb([L / 2, (EY0 + EY1) / 2, z], 16, "electronics chamber (lens masked black)");
}

module bay_labels() {
  z = -10;
  ltb([PNL_CX, (EY0 + EY1) / 2 + 0.85 * IN, z], 3, "panel board (under plate)");
  ltb([(DRV_X0 + DRV_X1) / 2, (EY0 + EY1) / 2 + 0.2 * IN, z], 3, "DRIVER 100 x 50 mm");
  ltb([(BRAIN_X0 + BRAIN_X1) / 2, (EY0 + EY1) / 2, z], 3, "BRAIN 64 x 58 mm");
  ltb([(BRAIN_X0 + BRAIN_X1) / 2, EY1 + 0.25 * IN, z], 2.6, "antenna edge (faces wooden rear rail)");
  ltb([PWR_X0 + 1.25 * IN, EY0 + 0.6 * IN, z], 3, "GX16 + toggle (rear rail)");
  ltb([DRV_X0 + 1.5 * IN, DIV_Y - 0.35 * IN, z], 3, "strip leads via divider holes");
}

/* =====================================================================
   Cut sheet
   ===================================================================== */
TXT = 0.4 * IN;
module t2(p, t, s = TXT, h = "left", v = "baseline") { translate(p) text(t, size = s, font = FONT, halign = h, valign = v); }
function fin(mm) = str(round(mm / IN * 1000) / 1000, " in (", round(mm), " mm)");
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
// a part on the sheet: outline at p, title, width/height dims
ANNOT = view == "cutsheet" || view == "cuttext";
module sheet_part(p, w, h, title, note = "", dims = true) {
  translate(p) {
    if (view != "cuttext") children();
    if (dims && ANNOT) {
      dimh(0, w, h + 8, fin(w));
      dimv(0, h, -8, fin(h));
      t2([0, h + 8 + TXT * 1.6], title, TXT * 1.05);
      if (note != "") t2([w + 8, h / 2], note, TXT * 0.8, "left", "center");
    }
  }
}

module cutsheet() {
  gap = 2.1 * IN;
  wide = L;                         // long pieces
  // column 1: long parts stacked
  y0 = 0;
  y1 = y0 + H + gap;
  y2 = y1 + H + gap;
  y3 = y2 + (H - DIV_Z) + gap;
  y4 = y3 + T + gap;
  y5 = y4 + (W - AL_W) + gap;
  y6 = y5 + AL_W + gap;
  y7 = y6 + LENS_W + gap;
  sheet_part([0, y0], L, H, "A  Front rail - 1/2 in poplar, 1 pc", "groove 1/8 x 1/4 in deep, 1/4 in up from bottom edge, full length") rail_front_2d();
  sheet_part([0, y1], L, H, "B  Rear rail - 1/2 in poplar, 1 pc (inside face shown)", "same groove; counterbore GX16 1 in, toggle 3/4 in from inside to 1/4 in wall") rail_rear_2d();
  sheet_part([T, y2], L - 2 * T, H - DIV_Z, "C  Divider - 1/2 in poplar, 1 pc", "3 x 3/8 in wire holes") divider_2d();
  sheet_part([T, y3], L - 2 * T, T, "D  Ledger - 1/2 x 1/2 in poplar strip, 1 pc", "glue to back face of divider, flush with top") ledger_2d();
  sheet_part([0, y4], L, W - AL_W, "E  Control plate - 1/4 in Baltic birch, 1 pc", "drill buttons 1/4 in, LEDs 1/8 in from the real panel board") plate_2d();
  if (SPLIT) {
    sheet_part([0, y5], L / 2, AL_W, "F1  Aluminum top, left half - 0.063 in 5052", "") al_top_2d(0, L / 2);
    sheet_part([L / 2 + 2 * IN, y5], L / 2, AL_W, "F2  Aluminum top, right half", "seam lands on center rib") al_top_2d(L / 2, L);
  } else
    sheet_part([0, y5], L, AL_W, "F  Aluminum top - 0.063 in 5052, 1 pc", "paint outside satin black") al_top_2d(0, L);
  sheet_part([0, y6], LENS_L, LENS_W, "G  Lens - 1/8 in extruded acrylic, 1 pc", "keep film on until installed; mask the electronics end black") lens_2d();
  if (view == "cutparts" || view == "cuttext") for (p = [[-3 * IN, -1 * IN], [max(L, 30 * IN) + 22 * IN, y7 + LEG_L + 5 * IN]]) translate(p) square(0.05);
  // row of small parts
  sx = 0;
  sheet_part([sx, y7], W - 2 * T, H, "H  End caps - 1/2 in poplar, 2 pcs", "") end_cap_2d();
  sheet_part([sx + 10.5 * IN, y7], CAR_X1 - CAR_X0, CAR_Y1 - CAR_Y0, "J  Carrier - 1/4 in ply", "") carrier_2d();
  if (SPLIT) sheet_part([sx + 21 * IN, y7], 1 * IN, LED_CH, "K  Center rib", "") rib_2d();
  if (show_legs) sheet_part([sx + 26 * IN, y7], LEG_W, LEG_L, "L  Rim legs (2)", "") leg_2d();
  if (ANNOT) {
    t2([0, y7 + LEG_L + 4.0 * IN], str("AquaLight hood ", L_in, " in - cut sheet (1:1 in SVG, mm units). Overall ",
       L / IN, " x ", W / IN, " x ", (H + PLY) / IN, " in. Lens groove and counterbores are blind cuts (see notes)."), TXT * 1.3);
    t2([0, y7 + LEG_L + 2.6 * IN], str("Strip runs: ", len(RUNS), " x ", (RUNS[0][1] - RUNS[0][0]) / IN,
       " in", GAP > 0 ? str(" with ", center_gap_in, " in center gap") : "", ".  Screw holes 3.8 mm (#6), eye holes 4.8 mm, slots M3 +/-5 mm."), TXT);
  }
}

/* =====================================================================
   View dispatcher
   ===================================================================== */
if (view == "assembled" || view == "exploded") assembly();
else if (view == "section") { assembly(); section_labels(); }
else if (view == "top")     { assembly(); top_labels(); }
else if (view == "rear")    { assembly(); rear_labels(); }
else if (view == "bottom")  { assembly(lens_on = false); bottom_labels();
  // black mask on the lens under the electronics chamber
  color([0.05, 0.05, 0.05]) translate([T, EY0 - 2, GZ - 0.3]) cube([L - 2 * T, EY1 - EY0 + 2, 0.3]); }
else if (view == "bay")     { assembly(lens_on = false); bay_labels(); }
else if (view == "cutsheet" || view == "cutdxf" || view == "cutparts" || view == "cuttext") cutsheet();
