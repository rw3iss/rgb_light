// =====================================================================
//  AquaLight rib-frame hood: 3D-printed CONTROL MODULE (rev 3, "roof")
//  Units: mm. Print in PETG or ASA (NOT PLA: the hood top runs ~50 C).
//
//  The module sits ON THE PLATE between the two side L top legs, in the
//  middle third of the hood (hood_rib.scad), and goes OVER the beam:
//    shell   one print, open at the bottom. Low 20 deg face from the inner
//            edge of the front L top leg (flush with the leg top), panel PCB
//            rev D behind it (buttons centered on the face). The top rises
//            in a straight slope to a flat ridge 1/8 in over the beam, then
//            falls in a long straight slope to a low vertical back face,
//            flush with the back L (XT60E-M 12 V input). The end walls have
//            a notch for the beam: the shell drops over the beam from above.
//            2 x M4 flat heads through the ridge and both beam walls, nyloc
//            under the beam. Panel cable: over the beam, in a groove under
//            the ridge.
//    tray    floor of the rear part, inside the shell: on the plate, steps
//            up onto the back L top leg. Brain (parts down, antenna to the
//            back) on 4 posts, ATM fuse, cable bushing down through the
//            3/8 in hole in the back L top leg + plate (driver 12 V + bus).
//  Front part: no floor (the plate is the floor). Space under the beam: open.
//
//  Coordinates (same as the hood): x = along the hood, 0 = module center
//  (hood x = L/2); y = from the hood FRONT face; z = up from the window
//  bottom.
//
//  Views (-D 'tb_view="..."'):
//    assembly see exploded inside front   (images)
//    shell tray caps print                (STL: print orientation)
// =====================================================================

tb_view  = "assembly";
tb_parts = true;          // electronics in the module
tb_ghost = true;          // beam / legs / plate context (standalone views)

/* ---------------- hood interface (inches -> mm), same stack as hood_rib.scad ---------------- */
TB_IN  = 25.4;
TB_W   = 6.0 * TB_IN;          // full hood width, front face y = 0
TB_LEG = 0.75 * TB_IN;         // L top leg width
TB_Z0  = 0.875 * TB_IN;        // L top (rib bottom) = face foot
TB_ZP  = 0.75 * TB_IN - 1.1;   // plate top (L top-leg underside - VHB)
TB_ZPU = TB_ZP - 2.0;          // plate underside
TB_BZ0 = 1.375 * TB_IN;        // beam bottom = rib top
TB_BZ1 = 1.875 * TB_IN;        // beam top = ridge underside
TB_BY0 = TB_W / 2 - TB_IN / 4; // beam faces
TB_BY1 = TB_W / 2 + TB_IN / 4;
TB_TUBE_T = TB_IN / 16;

/* ---------------- module ---------------- */
TB_L     = 126;              // along the hood (fits the 18 in middle third: 5.5 in between rib faces)
TB_T     = 2.4;              // walls
TB_LT    = TB_IN / 8;        // ridge over the beam (1/8 in)
TB_ZT    = TB_BZ1 + TB_LT;   // ridge top (2.000 in)
TB_ZR    = 1.75 * TB_IN;     // back top edge (1.75 in): set by the brain + the antenna height (15 mm over the back leg)
TB_YF    = TB_LEG;           // face foot y (inner edge of the front L top leg)
TB_SLOPE = 20;               // front face, degrees from vertical, top edge set back
TB_R     = 5;                // front top edge radius
TB_RR    = 30;               // ridge edge radius
TB_RB    = 3;                // back top edge radius
TB_CLR   = 0.4;              // shell / tray -> beam clearance
TB_NY0   = TB_BY0 - TB_CLR;  // beam notch
TB_NY1   = TB_BY1 + TB_CLR;
TB_YLB   = TB_W - TB_LEG;    // inner edge of the back L top leg
TB_SN = sin(TB_SLOPE);  TB_CS = cos(TB_SLOPE);
function tb_fy(z) = TB_YF + (z - TB_Z0) * tan(TB_SLOPE);   // outer front face y at height z

/* ---------------- panel PCB rev D (hardware/panel/README.md) ---------------- */
// positions in mm from the panel's left edge seen from the front; row center 7 mm from the top edge
PN_W = 106;  PN_H = 14;  PN_T = 1.6;
PN_BTN = [39.5, 48.5, 57.5, 66.5];
PN_BTN_NAME = ["PWR", "MODE", "+", "\u2212"];
PN_LED = [10, 96];
PN_LED_NAME = ["STATUS", "NET"];
PN_HOLE = [3, 103];
PN_XH = [70.6, 93.0];                       // J1 body on the back, pin row center (81.8, 7.5)
PN_XH_ENV = 14;                             // J1 header + mated plug + wire bend behind the PCB (28 AWG, bent at the plug)
PN_SW = 13.0;                               // switch height incl. plunger above the PCB face
PN_LED_H = 7.0;                             // 2 x 5 x 7 mm flat-top LED
TB_CAP_D = 6.0;  TB_CAP_HOLE = 6.4;  TB_CAP_FL = 8.0;  TB_CAP_FT = 1.0;  TB_CAP_PROUD = 1.0;
PN_DEPTH = TB_T + TB_CAP_FT + PN_SW;        // outer face -> PCB face (16.4 mm)
// Row position up the face (s): as low as the parts behind it allow (no floor: 0.6 mm over the plate)
//   J1 plug bottom-back corner, PCB bottom edge, legends under the buttons
PN_S_J1  = 2.9 + (TB_ZP + 0.6 - TB_Z0 + (PN_DEPTH + PN_T + PN_XH_ENV) * TB_SN) / TB_CS;
PN_S_PCB = PN_H / 2 + (TB_ZP + 0.6 - TB_Z0 + (PN_DEPTH + PN_T) * TB_SN) / TB_CS;
PN_S = ceil(max(PN_S_J1, PN_S_PCB, 9.5) * 10) / 10;
TB_SFLAT = 2 * PN_S;                        // flat face: the row is in its middle (vertical center)
function pnx(px) = px - PN_W / 2;           // panel x -> module x (buttons and LEDs are symmetric: horizontal center)
PN_J1_S = [PN_S - 2.9, PN_S + 2.9];
PN_J1_D = [PN_DEPTH + PN_T, PN_DEPTH + PN_T + PN_XH_ENV];
function tb_sy(s, d) = TB_YF + s * TB_SN + d * TB_CS;   // point s up the face, d behind it
function tb_sz(s, d) = TB_Z0 + s * TB_CS - d * TB_SN;

/* ---------------- profile (y, z): face, front slope, ridge, back slope, back face ---------------- */
function tb_e(s) = [TB_YF + s * TB_SN, TB_Z0 + s * TB_CS];
TB_E0  = tb_e(TB_SFLAT + TB_R * tan(29));
TB_AF0 = atan((TB_ZT - TB_E0[1]) / (TB_BY0 - TB_E0[0]));
TB_SE  = TB_SFLAT + TB_R * tan((90 - TB_SLOPE - TB_AF0) / 2);   // the front round starts where the flat face ends
TB_E   = tb_e(TB_SE);                                            // sharp front top edge
TB_ZF  = TB_E[1];                                                // front edge height
TB_TOP = TB_ZT;                                                  // highest point (labels)
TB_AF  = atan((TB_ZT - TB_E[1]) / (TB_BY0 - TB_E[0]));          // front slope, deg
TB_AR  = atan((TB_ZT - TB_ZR) / (TB_W - TB_BY1));                // back slope, deg
function tb_top(y) = y <= TB_E[0] ? TB_E[1] : y <= TB_BY0 ? TB_E[1] + (y - TB_E[0]) * tan(TB_AF)
  : y <= TB_BY1 ? TB_ZT : TB_ZT - (y - TB_BY1) * tan(TB_AR);    // sharp profile (rounds ignored)
function tb_under(y) = y <= TB_BY0 ? tb_top(y) - TB_T / cos(TB_AF) : y <= TB_BY1 ? TB_BZ1 : tb_top(y) - TB_T / cos(TB_AR);

function tb_unit(v) = v / norm(v);
function tb_fillet(a, p, b, r, n = 12) =
  let(d1 = tb_unit(a - p), d2 = tb_unit(b - p), phi = acos(d1 * d2) / 2, t = r / tan(phi),
      c = p + tb_unit(d1 + d2) * r / sin(phi), t1 = p + d1 * t, t2 = p + d2 * t,
      a1 = atan2(t1[1] - c[1], t1[0] - c[0]), a2 = atan2(t2[1] - c[1], t2[0] - c[0]),
      da = let(x = a2 - a1) x > 180 ? x - 360 : x < -180 ? x + 360 : x)
  [for (i = [0 : n]) c + r * [cos(a1 + da * i / n), sin(a1 + da * i / n)]];
function tb_round(pts, rs) = [for (i = [0 : len(pts) - 1]) each
  (i == 0 || i == len(pts) - 1 || rs[i] <= 0) ? [pts[i]] : tb_fillet(pts[i - 1], pts[i], pts[i + 1], rs[i])];
TB_TOPLINE = tb_round([[TB_YF, TB_Z0], TB_E, [TB_BY0, TB_ZT], [TB_BY1, TB_ZT], [TB_W, TB_ZR], [TB_W, TB_Z0]],
                      [0, TB_R, TB_RR, TB_RR, TB_RB, 0]);
// outer: on the plate between the legs, on the back leg at the back; lip under the face foot down to the plate
TB_OUT = concat(TB_TOPLINE, [[TB_YLB, TB_Z0], [TB_YLB, TB_ZP], [TB_YF, TB_ZP]]);
TB_OUT_TALL = concat(TB_TOPLINE, [[TB_W, TB_ZP - 20], [TB_YF, TB_ZP - 20]]);   // for the open-bottom cavity

// ridge -> beam: M4 x 25 flat head through the ridge and both beam walls, M4 nyloc under the beam
TB_BB   = [[-55, TB_W / 2], [55, TB_W / 2]];
// panel cable groove under the ridge (8 x 28 AWG flat)
TB_GRV  = [3, 15];           // x range
TB_GRV_D = 1.6;
// cable hole: through the back L top leg + VHB + plate (driver 12 V + bus); hood_rib.scad drills it here
TB_HOLE = [-18, TB_W - 12.4];
TB_HOLE_D = 0.375 * TB_IN;

/* ---------------- tray (rear floor insert) ---------------- */
TB_TX  = TB_L / 2 - TB_T - 0.4;   // half length (0.4 mm inside the shell end walls)
TB_TY0 = TB_NY1;                  // front edge, behind the beam
TB_TY1 = TB_W - TB_T - 0.4;       // back edge, inside the back face
TB_TF  = 2.0;                     // floor
TB_FLP = TB_ZP + TB_TF;           // floor top on the plate
TB_FLL = TB_Z0 + TB_TF;           // floor top on the back leg
TB_TS  = TB_YLB - 0.3;            // step (0.3 mm in front of the leg edge)
function tb_fl(y) = y >= TB_TS - TB_T ? TB_FLL : TB_FLP;

/* ---------------- brain (hardware/brain), parts DOWN, on the tray ---------------- */
BR_KX = 64;  BR_KY = 58;
BR_X0 = 50.5;  BR_Y0 = TB_W - TB_T - 1.9;  // KiCad (0,0) corner -> module (BR_X0, BR_Y0); module = (X0 - kx, Y0 - ky)
BR_PCB0 = TB_Z0 + 16.0;                    // component face (down): module antenna ~1 mm below = 15 mm over the back leg
BR_PCB1 = BR_PCB0 + 1.6;                   // PCB back (up)
BR_HOLES = [[3.6, 3.6], [60.4, 3.6], [60.4, 54.4], [3.6, 25.0]];
function bp(k) = [BR_X0 - k[0], BR_Y0 - k[1]];
BR_ENV = 12.5;                             // design envelope below the PCB (10 x 12.5 can class); real tallest: XH 9.8 + plug
BR_XH = 9.8;                               // XH header + mated plug

/* ---------------- power parts ---------------- */
TB_PX = -45;  TB_PZ = TB_FLL + 5.0;        // XT60E-M in the back face (body 0.9 mm over the leg floor)
XT_CUT = [16.4, 8.8];  XT_PITCH = 20.5;  XT_FL = [27.1, 12.1];
FU = [-38, 86, 20, 46, 14];                // ATM inline fuse holder along y, on the plate floor: x0, y0, width (x), length (y), height

/* ---------------- colors ---------------- */
TBC_BODY = [0.16, 0.17, 0.19];
TBC_TRAY = [0.30, 0.31, 0.33];
TBC_CAP  = [0.85, 0.85, 0.82];
TBC_PIPE = [0.85, 0.95, 1.0, 0.7];

/* =====================================================================
   helpers
   ===================================================================== */
module tb_along(x0, x1) { translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(x1 - x0, convexity = 8) children(); }
// local frame on the outer sloped face: X = hood x, Y = up the slope, Z = outward normal; s = slope distance from the foot
module tb_slope(x, s, d = 0) {
  multmatrix([[1, 0, 0, x], [0, TB_SN, -TB_CS, TB_YF + s * TB_SN - d * TB_CS], [0, TB_CS, TB_SN, TB_Z0 + s * TB_CS + d * TB_SN], [0, 0, 0, 1]]) children();
}
module tb_text(t, s, h = "center") { text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }

/* =====================================================================
   printed parts
   ===================================================================== */
module tb_cavity2d() {
  difference() {
    offset(delta = -TB_T) polygon(TB_OUT_TALL);
    translate([TB_NY0, TB_BZ1]) square([TB_NY1 - TB_NY0, 50]);   // ridge: solid from the beam top up
  }
}
module tb_shell() {
  difference() {
    union() {
      difference() {
        tb_along(-TB_L / 2, TB_L / 2) polygon(TB_OUT);
        tb_along(-TB_L / 2 + TB_T, TB_L / 2 - TB_T) tb_cavity2d();
      }
      // panel posts (along the face normal, from the inner face to the PCB face)
      for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH) cylinder(d = 5, h = PN_DEPTH - TB_T + 0.5, $fn = 32);
    }
    // beam notch (through both end walls, open at the bottom)
    translate([-TB_L / 2 - 1, TB_NY0, TB_ZP - 1]) cube([TB_L + 2, TB_NY1 - TB_NY0, TB_BZ1 - TB_ZP + 1]);
    for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH - 0.5) cylinder(d = 2.5, h = 8.5, $fn = 16);   // M3 self-tapping pilot
    // front face: button holes, LED slots, legends (engraved 0.5 mm)
    for (b = PN_BTN) tb_slope(pnx(b), PN_S, 1) translate([0, 0, -TB_T - 2]) cylinder(d = TB_CAP_HOLE, h = TB_T + 3, $fn = 40);
    for (l = PN_LED) tb_slope(pnx(l), PN_S, 1) translate([-3.0, -1.5, -TB_T - 2]) cube([6.0, 3.0, TB_T + 3]);   // 6 x 3 mm LED window
    for (i = [0 : 3]) tb_slope(pnx(PN_BTN[i]), PN_S - 6.0, -0.5) linear_extrude(1) tb_text(PN_BTN_NAME[i], i < 2 ? 1.7 : 3.0);
    for (i = [0 : 1]) tb_slope(pnx(PN_LED[i]), PN_S - 5.2, -0.5) linear_extrude(1) tb_text(PN_LED_NAME[i], 1.9);
    // ridge: 2 x M4 countersunk through to the beam
    for (p = TB_BB) translate([p[0], p[1], TB_BZ1 - 1]) {
      cylinder(d = 4.4, h = 10, $fn = 20);
      translate([0, 0, 1 + TB_LT - 2.4]) cylinder(d1 = 4.4, d2 = 8.8, h = 2.41, $fn = 24);
    }
    // panel cable groove under the ridge
    translate([TB_GRV[0], TB_NY0 - 1, TB_BZ1 - 1]) cube([TB_GRV[1] - TB_GRV[0], TB_NY1 - TB_NY0 + 2, 1 + TB_GRV_D]);
    // back face: XT60E-M cut-out + 2 x M2.5 holes + label
    translate([TB_PX - XT_CUT[0] / 2, TB_W - TB_T - 1, TB_PZ - XT_CUT[1] / 2]) cube([XT_CUT[0], TB_T + 2, XT_CUT[1]]);
    for (sx = [-1, 1]) translate([TB_PX + sx * XT_PITCH / 2, TB_W - TB_T - 1, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 2.7, h = TB_T + 2, $fn = 20);
    translate([TB_PX + 20, TB_W + 0.01, TB_PZ]) rotate([90, 0, 180]) linear_extrude(0.6) tb_text("12V IN", 3.0, "right");
    // name on the back slope
    yn = (TB_BY1 + TB_W) / 2;
    translate([0, yn, tb_top(yn) - 0.5]) rotate([-TB_AR, 0, 0]) linear_extrude(2) tb_text("AQUALIGHT", 7);
  }
}

module tb_tray() {
  difference() {
    union() {
      translate([-TB_TX, TB_TY0, TB_ZP]) cube([2 * TB_TX, TB_TS - TB_TY0, TB_TF]);                     // on the plate
      translate([-TB_TX, TB_TS - TB_T, TB_ZP]) cube([2 * TB_TX, TB_T, TB_FLL - TB_ZP]);                 // step wall
      translate([-TB_TX, TB_TS - TB_T, TB_Z0]) cube([2 * TB_TX, TB_TY1 - TB_TS + TB_T, TB_TF]);         // on the back leg
      for (sx = [-1, 1]) translate([sx > 0 ? TB_TX - 2 : -TB_TX, TB_TY0, TB_ZP]) cube([2, TB_TS - TB_TY0, TB_TF + 4]);   // side rails (stiff)
      // brain posts
      for (h = BR_HOLES) let(q = bp(h)) translate([q[0], q[1], tb_fl(q[1]) - 0.1]) cylinder(d = 7, h = BR_PCB0 - tb_fl(q[1]) + 0.1, $fn = 32);
      // cable bushing: down through the back L top leg + VHB + plate (protects the wires from the hole edges)
      translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU + 0.2]) cylinder(d = TB_HOLE_D - 0.4, h = TB_FLL - TB_ZPU + 1.3, $fn = 48);
      // fuse holder cradle rails
      for (dx = [-1.2, FU[2] + 1.2]) translate([FU[0] + dx - 1.2, FU[1] + 6, TB_FLP - 0.1]) cube([2.4, FU[3] - 12, 4]);
    }
    translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU - 1]) cylinder(d = 7.0, h = 40, $fn = 32);
    for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB0 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);   // M3 heat-set inserts
  }
}

// button cap: 6 mm knob, 8 mm flange inside the face (the plunger pushes the flange)
module tb_cap() {
  cylinder(d = TB_CAP_FL, h = TB_CAP_FT, $fn = 40);
  cylinder(d = TB_CAP_D, h = TB_CAP_FT + TB_T + TB_CAP_PROUD - 0.6, $fn = 40);
  translate([0, 0, TB_CAP_FT + TB_T + TB_CAP_PROUD - 0.6]) scale([1, 1, 0.2]) sphere(d = TB_CAP_D, $fn = 40);
}
// light pipe: clear PETG, 4.9 x 1.9 mm, from the LED tip to flush with the face; flange on the inner face
TB_PIPE_IN = PN_DEPTH - PN_LED_H - TB_T - 0.3;     // length inside the inner face
module tb_pipe() {
  translate([-2.85, -1.35, 0]) cube([5.7, 2.7, TB_PIPE_IN + TB_T]);
  translate([-3.8, -2.3, TB_PIPE_IN - 0.8]) cube([7.6, 4.6, 0.8]);
}

/* =====================================================================
   electronics and hardware (for the images)
   ===================================================================== */
module tb_panel() {
  tb_slope(0, PN_S, -PN_DEPTH) {
    color([0.20, 0.28, 0.14]) translate([-PN_W / 2, -PN_H / 2, -PN_T]) difference() {
      cube([PN_W, PN_H, PN_T]);
      for (px = PN_HOLE) translate([px, PN_H / 2, -1]) cylinder(d = 3.2, h = 4, $fn = 16);
    }
    for (b = PN_BTN) {
      color([0.80, 0.80, 0.80]) translate([pnx(b) - 3, -3, 0]) cube([6, 6, 3.5]);
      color([0.12, 0.12, 0.12]) translate([pnx(b), 0, 3.5]) cylinder(d = 3.5, h = PN_SW - 3.5, $fn = 16);
    }
    for (k = [0 : 1]) color(k == 0 ? [0.2, 1.0, 0.35] : [0.25, 0.55, 1.0]) translate([pnx(PN_LED[k]) - 2.5, -1, 0]) cube([5, 2, PN_LED_H]);
    color([0.95, 0.95, 0.90]) translate([pnx(PN_XH[0]), -2.9, -PN_T - PN_XH_ENV]) cube([PN_XH[1] - PN_XH[0], 5.8, PN_XH_ENV]);   // J1 XH 8 vertical + plug + bend
    color([0.70, 0.70, 0.72]) for (px = PN_HOLE) translate([pnx(px), 0, -PN_T - 2.4]) cylinder(d = 5.5, h = 2.4, $fn = 6);  // M3 screw heads
  }
}
module tb_caps_fitted() {
  for (b = PN_BTN) color(TBC_CAP) tb_slope(pnx(b), PN_S, -TB_T - TB_CAP_FT) tb_cap();
  for (l = PN_LED) color(TBC_PIPE) tb_slope(pnx(l), PN_S, -TB_T - TB_PIPE_IN) tb_pipe();
}

module tb_bbox(k0, k1, h, c) {   // brain part box hanging below the component face
  a = bp(k0); b = bp(k1);
  color(c) translate([min(a[0], b[0]), min(a[1], b[1]), BR_PCB0 - h]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), h]);
}
module tb_brain() {
  color([0.10, 0.20, 0.50]) difference() {
    translate([BR_X0 - BR_KX, BR_Y0 - BR_KY, BR_PCB0]) cube([BR_KX, BR_KY, 1.6]);
    for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB0 - 1]) cylinder(d = 3.2, h = 4, $fn = 16);
  }
  CR = [0.95, 0.95, 0.92];  BK = [0.12, 0.12, 0.14];
  tb_bbox([23, 12], [41, 25.7], 3.2, [0.75, 0.75, 0.78]);       // ESP32-C3-WROOM-02 shield
  tb_bbox([23, 5.7], [41, 12], 1.0, [0.25, 0.35, 0.25]);        // module antenna end
  for (ky = [23.3, 43.3]) tb_bbox([57.1, ky - 14.9], [62.9, ky + 2.5], BR_XH, CR);   // J3 (unused), J4 bus
  tb_bbox([30.3, 50.9], [52.7, 56.7], BR_XH, CR);               // J5 panel
  tb_bbox([2.9, 48], [11.7, 55.6], 9.2, [0.10, 0.55, 0.25]);    // J1 (unused: brain is fed from the bus)
  tb_bbox([15, 50], [24, 58], 3.3, [0.70, 0.70, 0.72]);         // USB-C
  tb_bbox([6, 32], [25, 48], 3.4, BK);                          // BT1
  tb_bbox([49, 43], [53.6, 49], 3.0, BK);                       // L1
  color([0.70, 0.70, 0.72]) for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB1]) cylinder(d = 5.5, h = 1.8, $fn = 20);   // M3 x 6 pan heads
}
// antenna keep-out zone (for the inside view)
module tb_antenna_zone() { a = bp([23, 0]); b = bp([41, 12]); color([0.2, 0.6, 1.0, 0.25]) translate([b[0], b[1], TB_FLL]) cube([a[0] - b[0], a[1] - b[1] - 0.2, TB_ZR - TB_FLL]); }

module tb_xt60() {
  color([0.95, 0.80, 0.15]) {
    translate([TB_PX - XT_FL[0] / 2, TB_W, TB_PZ - XT_FL[1] / 2]) cube([XT_FL[0], 2.0, XT_FL[1]]);           // flange outside
    translate([TB_PX - 7.8, TB_W - 16.7 + 2, TB_PZ - 4.1]) cube([15.6, 16.7 - 2, 8.2]);                      // body through the wall
  }
  color([0.8, 0.65, 0.2]) for (dx = [-3.6, 3.6]) translate([TB_PX + dx, TB_W - 22, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 4.5, h = 7.5, $fn = 16);   // solder cups
}
module tb_fuse() {
  color([0.85, 0.10, 0.10]) translate([FU[0], FU[1], TB_FLP]) {
    hull() for (y = [FU[2] / 2, FU[3] - FU[2] / 2]) translate([FU[2] / 2, y, 0]) cylinder(d = FU[2], h = FU[4], $fn = 32);
  }
  color([0.95, 0.80, 0.10]) translate([FU[0] + FU[2] / 2 - 2.5, FU[1] + FU[3] / 2 - 9.5, TB_FLP + FU[4]]) cube([5, 19, 1.5]);
}
module tb_wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module tb_wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) tb_wire(pts[i], pts[i + 1], d); }
function tb_slope_pt(x, s, d) = [x, TB_YF + s * TB_SN - d * TB_CS, TB_Z0 + s * TB_CS + d * TB_SN];
module tb_wiring() {
  h = TB_HOLE;
  fx = FU[0] + FU[2] / 2;
  zf = TB_FLP + FU[4] / 2;
  zl = TB_FLL + 2;
  // 12 V +: XT60 -> fuse (back end) ... fuse (front end) -> hole; 12 V -: XT60 -> hole (16 AWG)
  color([0.85, 0.10, 0.10]) {
    tb_wpath([[TB_PX + 3.6, TB_W - 21, TB_PZ], [TB_PX + 3.6, TB_W - 26, zl], [fx, FU[1] + FU[3] + 2, zf]], 2.8);
    tb_wpath([[fx, FU[1] - 2, zf], [fx + 12, FU[1] - 3, TB_FLP + 2], [h[0] - 2, FU[1] + 10, TB_FLP + 2], [h[0] - 2, h[1] - 8, TB_FLP + 2], [h[0] - 2, h[1], zl], [h[0] - 2, h[1], TB_ZPU - 3]], 2.8);
  }
  color([0.10, 0.10, 0.10]) tb_wpath([[TB_PX - 3.6, TB_W - 21, TB_PZ], [TB_PX - 3.6, TB_W - 26, zl], [h[0] + 2, h[1] + 2, zl], [h[0] + 2, h[1], TB_ZPU - 3]], 2.8);
  // bus: hole -> brain J4 (6-wire XH)
  j4 = bp([60, 35.6]);
  color([0.95, 0.80, 0.20]) tb_wpath([[h[0], h[1] - 2, TB_ZPU - 3], [h[0], h[1] - 2, zl + 1], [j4[0], j4[1] + 4, TB_FLP + 4], [j4[0], j4[1], BR_PCB0 - BR_XH - 1]], 2.4);
  // panel: brain J5 -> down, forward, up behind the beam -> groove over the beam -> down to panel J1 (8 x 28 AWG)
  j5 = bp([41.5, 53.8]);
  gx = (TB_GRV[0] + TB_GRV[1]) / 2;  gz = TB_BZ1 + TB_GRV_D / 2;
  pj = tb_slope_pt(pnx((PN_XH[0] + PN_XH[1]) / 2), PN_S, -PN_J1_D[1]);
  color([0.60, 0.40, 0.90]) tb_wpath([[j5[0], j5[1], BR_PCB0 - BR_XH - 1], [j5[0], j5[1], TB_FLP + 3], [gx, TB_NY1 + 1.5, TB_FLP + 4], [gx, TB_NY1 + 1.5, gz - 1.5],
                                      [gx, TB_NY1, gz], [gx, TB_NY0, gz], [gx, TB_NY0 - 1.5, gz - 2], [gx, TB_NY0 - 3, TB_ZP + 8], [pj[0], pj[1], pj[2]]], 2.0);
}
module tb_screws() {   // ridge -> beam: flat heads flush in the ridge, shank through both beam walls, nyloc under the beam
  for (p = TB_BB) {
    color([0.30, 0.30, 0.32]) translate([p[0], p[1], TB_ZT - 2.3]) cylinder(d1 = 4.2, d2 = 8.0, h = 2.3, $fn = 24);
    color([0.66, 0.67, 0.70]) translate([p[0], p[1], TB_BZ0 - 5]) cylinder(d = 4, h = TB_ZT - TB_BZ0 + 3, $fn = 16);
    color([0.30, 0.30, 0.32]) translate([p[0], p[1], TB_BZ0 - 4.8]) cylinder(d = 7 / cos(30), h = 4.8, $fn = 6);
  }
}

module tb_ghost() {   // beam segment + legs + plate for standalone views
  color([0.80, 0.81, 0.83]) difference() {
    translate([-TB_L / 2 - 30, TB_BY0, TB_BZ0]) cube([TB_L + 60, TB_BY1 - TB_BY0, TB_BZ1 - TB_BZ0]);
    translate([-TB_L / 2 - 31, TB_BY0 + TB_TUBE_T, TB_BZ0 + TB_TUBE_T]) cube([TB_L + 62, TB_BY1 - TB_BY0 - 2 * TB_TUBE_T, TB_BZ1 - TB_BZ0 - 2 * TB_TUBE_T]);
  }
  color([0.80, 0.81, 0.83, 0.6]) difference() {
    for (y = [0, TB_W - TB_LEG]) translate([-TB_L / 2 - 30, y, TB_Z0 - 3.175]) cube([TB_L + 60, TB_LEG, 3.175]);
    translate([TB_HOLE[0], TB_HOLE[1], 0]) cylinder(d = TB_HOLE_D, h = 40, $fn = 32);
  }
  color([0.13, 0.13, 0.14, 0.6]) translate([-TB_L / 2 - 30, 3.43, TB_ZPU]) cube([TB_L + 60, TB_W - 6.86, 2]);
}

// whole module, as fitted; ex = explode distance (0 = assembled), shell_alpha < 1 = see-through shell, 0 = shell off
module tb_assembled(ex = 0, shell_alpha = 1, parts = true) {
  color(TBC_TRAY) tb_tray();
  translate([0, -0.6 * ex, 2.0 * ex]) tb_caps_fitted();
  if (parts) {
    translate([0, -1.0 * ex, 1.4 * ex]) tb_panel();
    translate([0, 0, 1.0 * ex]) tb_brain();
    translate([0, 0.6 * ex, 3.0 * ex]) tb_xt60();
    translate([0, 0, 0.4 * ex]) tb_fuse();
    if (ex == 0) { tb_wiring(); tb_screws(); }
  }
  // shell last: a see-through shell must not hide what is drawn after it
  if (shell_alpha > 0) color([TBC_BODY[0], TBC_BODY[1], TBC_BODY[2], shell_alpha]) translate([0, 0, 3.0 * ex]) tb_shell();
}

/* =====================================================================
   view dispatcher (only when this file is the top level: hood_rib.scad sets tb_view = "none")
   ===================================================================== */
module tb_label(p, s, t, h = "center", c = [0.1, 0.1, 0.12]) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }
module tb_shell_print() { translate([0, 0, TB_L / 2]) rotate([0, -90, 0]) tb_shell(); }   // standing on its left end wall

if (tb_view == "assembly") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, tb_parts); }
else if (tb_view == "see") { if (tb_ghost) tb_ghost(); tb_assembled(0, 0.25, tb_parts); }
else if (tb_view == "exploded") { if (tb_ghost) tb_ghost(); tb_assembled(30, 1, tb_parts); }
else if (tb_view == "inside") {           // from above, shell off
  if (tb_ghost) tb_ghost(); tb_assembled(0, 0, tb_parts); tb_antenna_zone();
  z = TB_TOP + 5;
  tb_label([0, TB_W + 12, z], 4.2, "CONTROL MODULE - shell off, from above (front at the bottom)");
  tb_label([BR_X0 - 32, BR_Y0 - 30, z], 4, "BRAIN (parts down)", c = [1, 1, 1]);
  tb_label([bp([32, 3])[0], TB_W + 4, z], 3, "antenna end (15 mm over the leg)");
  tb_label([TB_PX - 15, TB_W + 4, z], 3, "XT60E-M 12 V in", "right");
  tb_label([FU[0] + FU[2] / 2, FU[1] + FU[3] / 2 + 8, z], 2.6, "ATM fuse", c = [1, 1, 1]);
  tb_label([0, TB_YF - 6, z], 3.2, "panel PCB rev D behind the 20 deg face (in the shell)");
  tb_label([TB_HOLE[0], TB_HOLE[1] - 9, z], 2.6, "cable hole", c = [1, 1, 1]);
  tb_label([-25, TB_W / 2, z], 2.6, "beam: ridge over it, M4 + nyloc", c = [0.1, 0.1, 0.12]);
  tb_label([TB_L / 2 + 4, (TB_TY0 + TB_TS) / 2, z], 3, "<- tray (rear floor)", "left");
}
else if (tb_view == "front") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, false); }
else if (tb_view == "shell") tb_shell_print();
else if (tb_view == "tray") translate([0, -TB_TY0, -TB_ZP]) tb_tray();   // floor down (support under the leg step)
else if (tb_view == "caps") {
  for (i = [0 : 3]) translate([i * 11, 0, 0]) tb_cap();
  for (i = [0 : 1]) translate([i * 10, 14, TB_PIPE_IN + TB_T]) rotate([180, 0, 0]) tb_pipe();
}
else if (tb_view == "print") {
  tb_shell_print();
  translate([80, -TB_TY0, -TB_ZP]) tb_tray();
}

function tb_r1(v) = round(v * 10) / 10;
function tb_r3(v) = round(v / TB_IN * 1000) / 1000;
echo(str("MODULE L=", TB_L, " Y=[", TB_YF, ", ", TB_W, "] front edge=", tb_r3(TB_ZF), " in, ridge=", tb_r3(TB_ZT), " in, back=", tb_r3(TB_ZR), " in",
         " FACE=", TB_SLOPE, "deg FLAT=", tb_r1(TB_SFLAT), " PANEL_S=", PN_S, " (J1 ", tb_r1(PN_S_J1), ", PCB ", tb_r1(PN_S_PCB), ") PANEL_DEPTH=", PN_DEPTH,
         " SLOPES front=", tb_r1(TB_AF), "deg back=", tb_r1(TB_AR), "deg",
         " J1_LOW_Z=", tb_r1(tb_sz(PN_J1_S[0], PN_J1_D[1])), " PCB_LOW_Z=", tb_r1(tb_sz(PN_S - PN_H / 2, PN_DEPTH + PN_T)), " PLATE=", TB_ZP,
         " PCB_TOP_EDGE_UNDER_ROOF=", tb_r1(tb_under(tb_sy(PN_S + PN_H / 2, PN_DEPTH + PN_T)) - tb_sz(PN_S + PN_H / 2, PN_DEPTH)),
         " BRAIN_X=", [BR_X0 - BR_KX, BR_X0], " BRAIN_Y=", [BR_Y0 - BR_KY, BR_Y0], " PCB=", [tb_r1(BR_PCB0), tb_r1(BR_PCB1)],
         " HEADS_UNDER_ROOF(back)=", tb_r1(tb_under(BR_Y0) - BR_PCB1 - 1.8),
         " XH_OVER_PLATE_FLOOR=", tb_r1(BR_PCB0 - BR_XH - TB_FLP), " ENV_OVER_LEG_FLOOR=", tb_r1(BR_PCB0 - BR_ENV - TB_FLL),
         " ANT_Z_ABOVE_LEG=", tb_r1(BR_PCB0 - 1 - TB_Z0), " XT60_Z=", TB_PZ, " XT60_UNDER_ROOF=", tb_r1(tb_under(TB_W - 16.7) - TB_PZ - 4.1),
         " FUSE=", FU, " HOLE=", TB_HOLE, " BOLTS=", TB_BB, " PIPE_IN=", TB_PIPE_IN));
