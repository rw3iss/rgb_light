// =====================================================================
//  AquaLight rib-frame hood: 3D-printed CONTROL MODULE (rev 6, narrow)
//  Units: mm. Print in PETG or ASA (NOT PLA: the hood top runs ~50 C).
//
//  The module sits ON THE PLATE between the two side L top legs, at the
//  hood center (hood_rib.scad). The beam goes OVER the base and through
//  the module; the module top is flush with the beam top. As narrow as the
//  brain (64 mm) allows: the side walls lean in 8 deg, the top-side and
//  the vertical edges are rounded.
//    base        one print, floor down. Front lip (~1/8 in up the face),
//                tapered end walls with a slot for the beam, a bridge UNDER
//                the beam (the beam clamps it on a foam pad), a cable tunnel
//                under the bridge, rear floor on the plate + back L top leg
//                with the brain posts and the cable bushing, low back wall
//                with the 12 V lead strain relief, 4 front roof columns.
//                One M4 flat head through the rear floor + back L leg + plate
//                (the hood's back center edge bolt).
//    front roof  face (20 deg, panel PCB rev H on it: 4 diamond buttons in
//                2 spread staggered pairs, STATUS / NET LED between each pair) + top, to the beam
//                front. In plan the sides angle in from the beam to the
//                narrower face (63 mm at its foot). 4 x M3
//                into the base columns. Printed top down.
//    rear roof   top + upper band of the back face, beam back face -> back.
//                4 x M3 through roof bosses and the brain holes into the
//                brain posts (the roof clamps the brain). Printed top down.
//  Both roofs have 1/8 in tabs inside the end walls. Cables (panel <->
//  brain) go under the beam, inside the base tunnel. 12 V: a 2-core lead
//  through the back wall (inline ATM fuse + XT60 outside, on the lead).
//
//  Coordinates (same as the hood): x = along the hood, 0 = module center
//  (hood x = L/2); y = from the hood FRONT face; z = up from the window
//  bottom.
//
//  Views (-D 'tb_view="..."'):
//    assembly see exploded inside front   (images)
//    base froof rroof caps print          (STL: print orientation)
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
TB_BZ1 = 1.875 * TB_IN;        // beam top = module top at the beam
TB_BY0 = TB_W / 2 - TB_IN / 4; // beam faces
TB_BY1 = TB_W / 2 + TB_IN / 4;
TB_TUBE_T = TB_IN / 16;
TB_EB_U = 0.40 * TB_IN;        // hood edge bolts from the outer face (hood_rib.scad EB_U)

/* ---------------- module profile ---------------- */
TB_T     = 2.4;              // walls
TB_ZT    = TB_BZ1;           // top at the beam = beam top (1.875 in)
TB_ZR    = 1.70 * TB_IN;     // back top edge (1.70 in)
TB_YF    = TB_LEG;           // face foot y (inner edge of the front L top leg)
TB_SLOPE = 20;               // front face, degrees from vertical, top edge set back
TB_TILT  = 8;                // side walls lean in, degrees from vertical
TB_R     = 5;                // front top edge radius
TB_RB    = 3;                // back top edge radius
TB_RS    = 4;                // top-side edge radius
TB_RV    = 3;                // vertical edge radius (face-side, back-side)
TB_CLR   = 0.4;              // module -> beam clearance
TB_NY0   = TB_BY0 - TB_CLR;  // beam slot
TB_NY1   = TB_BY1 + TB_CLR;
TB_YLB   = TB_W - TB_LEG;    // inner edge of the back L top leg
TB_SN = sin(TB_SLOPE);  TB_CS = cos(TB_SLOPE);  TB_TT = tan(TB_TILT);
function tb_fy(z) = TB_YF + (z - TB_Z0) * tan(TB_SLOPE);   // outer front face y at height z
// bridge under the beam: the beam clamps it on a foam pad (1.5 mm EPDM / silicone foam, 0.5 mm squeeze)
TB_PAD  = 1.5;
TB_BRT  = TB_BZ0 - TB_PAD + 0.5;   // bridge top
TB_BRB  = TB_BRT - 2.4;            // bridge underside = tunnel ceiling
TB_BRP  = [-22, 22];               // bridge posts (x) down to the plate
// roof split
TB_SSEAM = 2.6;                    // front: the base lip goes 2.6 mm up the face (over the L top; < 2.55 leaves a zero-thickness sheet)
TB_ZSEAM = 33.0;                   // back: the base wall goes to here (12 V lead in it), the rear roof band above
TB_TAB   = 0.125 * TB_IN;          // roof tabs: 1/8 in down inside the end walls
TB_TABT  = 1.6;

/* ---------------- panel PCB rev H (hardware/panel/README.md) ---------------- */
// positions in mm from the panel's left edge (x) and TOP edge (y), seen from the front; base line y = 14.6
PN_W = 50;  PN_H = 22;  PN_T = 1.6;  PN_ROW = 14.6;
// buttons, left to right: [x, up from the base line]; two spread staggered pairs (outer high, inner low), 10.7 mm across, 2.2 mm step
// (must match BTN in hardware/tools/build_panel.py)
PN_BTN = [[6.8, 0.1], [17.5, -2.1], [32.5, -2.1], [43.2, 0.1]];
PN_BTN_LEG = [5.0, 4.3, 4.3, 5.0];          // legend distance under each button center
PN_BTN_NAME = ["PWR", "MODE", "\u2212", "+"];
PN_LEDX = [13.5, 36.5];                     // STATUS left, NET right, between the buttons of each pair (LEDs on the PCB)
PN_LEDW = [13.125, 36.875];                 // face windows, light pipes, legends: 0.375 mm out from the LEDs (the PCB LEDs cannot move: SW1 / SW3 / SW2 / SW4 courtyards)
PN_LEDWDN = 0.5;                            // ... and 0.5 mm lower than the LEDs (toward the buttons); the 3 mm window stays over the 5 x 2 mm LED face
PN_LEDUP = 4.1;                             // LEDs 4.1 mm above the base line (legends 2.3 mm above them)
PN_LED_NAME = ["STATUS", "NET"];
PN_HOLE = [[3, 3], [47, 3]];                // top corners (x, y from the top edge)
PN_XH = [13.8, 36.2];  PN_XH_UP = PN_ROW - 4.5;   // J1 on the back, above the buttons (pin row 10.1 mm above the base line)
PN_XH_ENV = 14;                             // J1 header + mated plug + wire bend behind the PCB (28 AWG, bent at the plug)
PN_SW = 13.0;                               // switch height incl. plunger above the PCB face
PN_LED_H = 7.0;                             // 2 x 5 x 7 mm flat-top LED
PN_CX = PN_W / 2;                           // the panel is symmetric: centered on the module
PN_BIAS = 2.0;                              // the base line sits 2.0 mm above the middle of the flat face (over the front floor)
// diamond button caps (black PETG, keyed by the diamond hole): diagonal sizes
TB_CAP_D = 7.2;  TB_CAP_HOLE = 7.6;  TB_CAP_FL = 9.8;  TB_CAP_FT = 1.0;  TB_CAP_PROUD = 1.2;
TB_LED_HOLE = 3.0;                          // diamond LED windows (diagonal), clear diamond light pipes
PN_DEPTH = TB_T + TB_CAP_FT + PN_SW;        // outer face -> PCB face (16.4 mm)
// Row position up the face (s): as low as the parts allow (0.3 mm over the front floor) and the legends
TB_FF = 1.2;                                // front floor (base, in front of the rear floor: the base is closed under the panel and the tunnel)
PN_S_J1  = 2.9 - PN_XH_UP + (TB_ZP + TB_FF + 0.3 - TB_Z0 + (PN_DEPTH + PN_T + PN_XH_ENV) * TB_SN) / TB_CS;
PN_S_PCB = (PN_H - PN_ROW) + (TB_ZP + TB_FF + 0.3 - TB_Z0 + (PN_DEPTH + PN_T) * TB_SN) / TB_CS;
TB_SFLAT = 18.2;                            // flat face (front edge 1.66 in)
PN_S = TB_SFLAT / 2 + PN_BIAS;              // base line up the face
assert(PN_S >= max(PN_S_J1, PN_S_PCB, TB_SSEAM + 6.5), "panel too low");
function pnx(px) = px - PN_CX;              // panel x -> module x
PN_J1_S = [PN_S + PN_XH_UP - 2.9, PN_S + PN_XH_UP + 2.9];
PN_J1_D = [PN_DEPTH + PN_T, PN_DEPTH + PN_T + PN_XH_ENV];
function tb_sy(s, d) = TB_YF + s * TB_SN + d * TB_CS;   // point s up the face, d behind it
function tb_sz(s, d) = TB_Z0 + s * TB_CS - d * TB_SN;

/* ---------------- profile (y, z): face, front top, (beam), rear top, back face ---------------- */
function tb_e(s) = [TB_YF + s * TB_SN, TB_Z0 + s * TB_CS];
TB_E0  = tb_e(TB_SFLAT + TB_R * tan(30));
TB_AF0 = atan((TB_ZT - TB_E0[1]) / (TB_NY0 - TB_E0[0]));
TB_SE  = TB_SFLAT + TB_R * tan((90 - TB_SLOPE - TB_AF0) / 2);   // the front round starts where the flat face ends
TB_E   = tb_e(TB_SE);                                            // sharp front top edge
TB_ZF  = TB_E[1];                                                // front edge height
TB_TOP = TB_ZT;                                                  // highest point (labels)
TB_AF  = atan((TB_ZT - TB_E[1]) / (TB_NY0 - TB_E[0]));          // front top slope, deg (up to the beam)
TB_AR  = atan((TB_ZT - TB_ZR) / (TB_W - TB_NY1));                // rear top slope, deg (down to the back)
function tb_top(y) = y <= TB_E[0] ? TB_E[1] : y <= TB_NY0 ? TB_E[1] + (y - TB_E[0]) * tan(TB_AF)
  : y <= TB_NY1 ? TB_ZT : TB_ZT - (y - TB_NY1) * tan(TB_AR);    // sharp profile (rounds ignored)
function tb_under(y) = y <= TB_NY0 ? tb_top(y) - TB_T / cos(TB_AF) : y <= TB_NY1 ? TB_BRT : tb_top(y) - TB_T / cos(TB_AR);

function tb_unit(v) = v / norm(v);
function tb_fillet(a, p, b, r, n = 12) =
  let(d1 = tb_unit(a - p), d2 = tb_unit(b - p), phi = acos(d1 * d2) / 2, t = r / tan(phi),
      c = p + tb_unit(d1 + d2) * r / sin(phi), t1 = p + d1 * t, t2 = p + d2 * t,
      a1 = atan2(t1[1] - c[1], t1[0] - c[0]), a2 = atan2(t2[1] - c[1], t2[0] - c[0]),
      da = let(x = a2 - a1) x > 180 ? x - 360 : x < -180 ? x + 360 : x)
  [for (i = [0 : n]) c + r * [cos(a1 + da * i / n), sin(a1 + da * i / n)]];
function tb_round(pts, rs) = [for (i = [0 : len(pts) - 1]) each
  (i == 0 || i == len(pts) - 1 || rs[i] <= 0) ? [pts[i]] : tb_fillet(pts[i - 1], pts[i], pts[i + 1], rs[i])];
TB_TOPLINE = tb_round([[TB_YF, TB_Z0], TB_E, [TB_NY0, TB_ZT], [TB_NY1, TB_ZT], [TB_W, TB_ZR], [TB_W, TB_Z0]],
                      [0, TB_R, 0, 0, TB_RB, 0]);
TB_OUT = concat(TB_TOPLINE, [[TB_YLB, TB_Z0], [TB_YLB, TB_ZP], [TB_YF, TB_ZP]]);
TB_OUT_TALL = concat(TB_TOPLINE, [[TB_W, TB_ZP - 20], [TB_YF, TB_ZP - 20]]);

// cable hole: through the PLATE only (driver 12 V + bus), just in front of the back L top leg, behind the driver,
// in the LED-free center gap; hood_rib.scad drills it here
TB_HOLE_D = 0.375 * TB_IN;
TB_HOLE = [0, TB_YLB - TB_HOLE_D / 2 - 0.4];     // centered: over the driver rev E back notch
TB_BB   = [];                         // no bolts through the beam (the beam clamps the base)
TB_MB   = [0, TB_W - TB_EB_U];        // module bolt = the hood's back center edge bolt, through the rear floor

/* ---------------- rear floor (part of the base) ---------------- */
TB_TY0 = TB_NY1;                  // front edge, behind the beam
TB_TF  = 2.0;                     // floor
TB_FLP = TB_ZP + TB_TF;           // floor top on the plate
TB_FLL = TB_Z0 + TB_TF;           // floor top on the back leg
TB_TS  = TB_YLB - 0.3;            // step (0.3 mm in front of the leg edge)
function tb_fl(y) = y >= TB_TS - TB_T ? TB_FLL : TB_FLP;

/* ---------------- brain (hardware/brain), parts DOWN, on the base posts ---------------- */
BR_KX = 64;  BR_KY = 58;
BR_X0 = BR_KX / 2;  BR_Y0 = TB_NY1 + 1.5 + BR_KY;   // centered; as far forward as the beam allows (the roof is higher there)
BR_HOLES = [[3.6, 3.6], [60.4, 3.6], [60.4, 54.4], [3.6, 54.4]];   // rev A.1: H4 in the 4th corner (J1 removed): the roof screws are a rectangle
function bp(k) = [BR_X0 - k[0], BR_Y0 - k[1]];
TB_BOSS = 1.5;                             // rear roof boss under the roof, down to the PCB back (min)
BR_PCB1 = floor(min(tb_under(BR_Y0) - 0.5, tb_under(BR_Y0 - 3.6) - TB_BOSS) * 10) / 10;   // PCB back (up)
BR_PCB0 = BR_PCB1 - 1.6;                   // component face (down)
BR_ENV = 12.5;                             // design envelope below the PCB (10 x 12.5 can class); real tallest: XH 9.8 + plug
BR_XH = 9.8;                               // XH header + mated plug

/* ---------------- width: side walls lean in TB_TILT ---------------- */
// outer half-width at the plate: the brain edge (32 mm) + 0.5 mm clears the inner wall at the PCB back
TB_XB = ceil((BR_KX / 2 + 0.5 + (BR_PCB1 - TB_ZP) * TB_TT + TB_T / cos(TB_TILT)) * 10) / 10;
TB_L  = 2 * TB_XB;                         // module length along the hood, at the plate
// plan taper: in front of the beam the sides angle in, to TB_XF (outer half-width at the face foot)
TB_XF  = 31.5;
TB_PY1 = TB_NY0;                                                   // taper ends at the beam slot
TB_PK  = (TB_XB - (TB_XF + (TB_Z0 - TB_ZP) * TB_TT)) / (TB_PY1 - TB_YF);   // half-width loss per mm toward the front
function tb_red(y) = y >= TB_PY1 ? 0 : (TB_PY1 - y) * TB_PK;
function tb_xout(z, y = 1e3) = TB_XB - tb_red(y) - (z - TB_ZP) * TB_TT;
function tb_xin(z, y = 1e3) = tb_xout(z, y) - TB_T / cos(TB_TILT);
// front roof columns (M3 inserts), near the end walls; 4.5 mm in so the flat heads stay clear of the R 4 side round
TB_COLS = [for (sx = [-1, 1], y = [51.5, 64]) [sx * (tb_xin(tb_under(y), y) - 4.5), y]];
// rear roof screws: through the brain holes into the brain posts
TB_RSCR = [for (h = BR_HOLES) bp(h)];

/* ---------------- 12 V lead ---------------- */
TB_LEAD = [0, TB_FLL + 4.5];               // 2-core lead (~6 mm OD) through the back wall: x (centered), z (as high as the base wall allows under the roof seam)
TB_TIE_X = -9.0;                           // cable-tie bar: off center, clear of the module bolt head in the floor
TB_LEAD_D = 6.5;

/* ---------------- colors ---------------- */
TBC_BODY = [0.16, 0.17, 0.19];
TBC_BASE = [0.24, 0.25, 0.27];
TBC_CAP  = [0.10, 0.10, 0.11];
TBC_PIPE = [0.85, 0.95, 1.0, 0.7];

/* =====================================================================
   helpers
   ===================================================================== */
module tb_along(x0, x1) { translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(x1 - x0, convexity = 8) children(); }
module tb_alongy(y0, y1) { translate([0, y1, 0]) rotate([90, 0, 0]) linear_extrude(y1 - y0, convexity = 8) children(); }   // 2D (x, z) along y
// local frame on the outer sloped face: X = hood x, Y = up the slope, Z = outward normal; s = slope distance from the foot
module tb_slope(x, s, d = 0) {
  multmatrix([[1, 0, 0, x], [0, TB_SN, -TB_CS, TB_YF + s * TB_SN - d * TB_CS], [0, TB_CS, TB_SN, TB_Z0 + s * TB_CS + d * TB_SN], [0, 0, 0, 1]]) children();
}
module tb_text(t, s, h = "center") { text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }

/* =====================================================================
   2D regions (y, z) and the 3D envelope
   ===================================================================== */
module tb_slot2d() { translate([TB_NY0, TB_BRT]) square([TB_NY1 - TB_NY0, 60]); }          // beam + pad
module tb_inner2d() { offset(delta = -TB_T) polygon(TB_OUT_TALL); }
module tb_band2d() { difference() { polygon(TB_OUT); tb_inner2d(); tb_slot2d(); } }        // outer walls (face, tops, back face)
module tb_fmask2d() {   // front roof: up the face from the seam, in front of the beam
  intersection() {
    translate(tb_e(TB_SSEAM)) rotate(-TB_SLOPE) translate([-300, 0]) square([600, 300]);
    translate([-10, 0]) square([TB_NY0 + 11, 200]);   // 1 mm into the beam slot (no zero-width sliver at the slot)
  }
}
module tb_rmask2d() { translate([TB_NY1 - 1, TB_ZSEAM]) square([200, 200]); }
module tb_froof2d() { intersection() { tb_band2d(); tb_fmask2d(); } }
module tb_rroof2d() { intersection() { tb_band2d(); tb_rmask2d(); } }
module tb_tab2d(front) {   // strip under a roof band, TB_TAB deep
  intersection() {
    difference() { offset(delta = -TB_T + 0.4) polygon(TB_OUT_TALL); offset(delta = -TB_T - TB_TAB) polygon(TB_OUT_TALL); tb_slot2d(); }   // 0.4 mm into the roof band (one solid)
    if (front) intersection() { tb_fmask2d(); translate([0, TB_Z0 + 6]) square([300, 300]); }
    else translate([TB_NY1, TB_ZSEAM - TB_TAB]) square([200, 200]);
  }
}
// side taper: |x| <= xb - tb_red(y) - (z - zp) tan(tilt)
module tb_taper2d(xb) {
  z0 = TB_ZP - 30;  z1 = TB_ZP + 60;
  polygon([[-xb - 30 * TB_TT, z0], [xb + 30 * TB_TT, z0], [xb - 60 * TB_TT, z1], [-xb + 60 * TB_TT, z1]]);
}
module tb_taper(xb) {
  hull() {   // front: the sides angle in toward the face
    tb_alongy(-10, -9.99) tb_taper2d(xb - tb_red(-10));
    tb_alongy(TB_PY1, TB_PY1 + 0.01) tb_taper2d(xb);
  }
  tb_alongy(TB_PY1, TB_W + 10) tb_taper2d(xb);
}
// rounded-edge cuts: 2D sliver outside a fillet at a corner (corner at the origin, solid toward -x and -y)
module tb_sliver(r, side_dir) { polygon(concat(tb_fillet([-10, 0], [0, 0], 10 * side_dir, r), [[3, 3]])); }
module tb_edge_cuts() {
  sd = [TB_TT, -1] / norm([TB_TT, -1]);   // side wall, going down (outward) from the top corner
  for (m = [0, 1]) mirror([m, 0, 0]) {
    // top-side edges: front roof and rear roof (frame: x, along the top, normal up)
    // front top: sheared so the edge follows the plan taper and the lean (2D u -> x, v -> top normal, t -> along the edge)
    ca = cos(TB_AF);  sa = sin(TB_AF);
    fy0 = TB_E[0] - 20 * ca;  fz0 = TB_E[1] - 20 * sa;
    fdx = TB_PK * ca - TB_TT * sa;      // wider toward the beam, narrower going up (lean)
    multmatrix([[1, 0, fdx, tb_xout(fz0, fy0)], [0, -sa, ca, fy0], [0, ca, sa, fz0], [0, 0, 0, 1]])
      linear_extrude(20 + (TB_NY0 - TB_E[0]) / ca + 0.6, convexity = 4) tb_sliver(TB_RS, sd);
    // short straight piece over the beam slot (no taper there)
    translate([tb_xout(TB_ZT), TB_NY0, TB_ZT]) rotate([-90, 0, 0]) linear_extrude(TB_NY1 - TB_NY0 + 1, convexity = 4) mirror([0, 1]) tb_sliver(TB_RS, sd);
    zr = (TB_ZR + TB_ZT) / 2;
    translate([tb_xout(zr), TB_NY1, TB_ZT]) rotate([-TB_AR, 0, 0]) translate([0, -6, 0]) rotate([-90, 0, 0])
      linear_extrude((TB_W - TB_NY1) / cos(TB_AR) + 26, convexity = 4) mirror([0, 1]) tb_sliver(TB_RS, sd);
    // face-side vertical edge: along the face, sheared to follow the leaning side
    o = [tb_xout(TB_Z0 + 0.3 * TB_CS, TB_YF + 0.3 * TB_SN), TB_YF + 0.3 * TB_SN, TB_Z0 + 0.3 * TB_CS];   // from just above the foot (the lip below stays square)
    e = [-TB_TT * TB_CS + TB_PK * TB_SN, TB_SN, TB_CS];
    n = [0, -TB_CS, TB_SN];
    multmatrix([[1, n[0], e[0], o[0]], [0, n[1], e[1], o[1]], [0, n[2], e[2], o[2]], [0, 0, 0, 1]])
      linear_extrude(TB_SE + 15, convexity = 4) tb_sliver(TB_RV, [0, -1]);
    // back-side vertical edge
    ob = [tb_xout(TB_Z0 - 6), TB_W, TB_Z0 - 6];
    eb = [-TB_TT, 0, 1];
    multmatrix([[1, 0, eb[0], ob[0]], [0, 1, eb[1], ob[1]], [0, 0, eb[2], ob[2]], [0, 0, 0, 1]])
      linear_extrude(TB_ZR - TB_Z0 + 12, convexity = 4) tb_sliver(TB_RV, [0, -1]);
  }
}
module tb_outer() {
  difference() {
    intersection() { tb_along(-TB_XB - 20, TB_XB + 20) polygon(TB_OUT); tb_taper(TB_XB); }
    tb_edge_cuts();
  }
}
module tb_inner() { intersection() { tb_along(-TB_XB - 20, TB_XB + 20) tb_inner2d(); tb_taper(TB_XB - TB_T / cos(TB_TILT)); } }
// 0.5 mm inside the outer surface, open at the bottom: internal parts overlap the walls but never reach the outside
module tb_env_in() { intersection() { tb_along(-TB_XB - 20, TB_XB + 20) offset(delta = -0.5) polygon(TB_OUT_TALL); tb_taper(TB_XB - 0.6); } }
module tb_slot3d() { translate([-TB_XB - 30, TB_NY0, TB_BRT]) cube([2 * TB_XB + 60, TB_NY1 - TB_NY0, 60]); }
module tb_shell() { difference() { tb_outer(); tb_inner(); tb_slot3d(); } }
module tb_wide() { tb_along(-TB_XB - 30, TB_XB + 30) children(); }

/* =====================================================================
   printed parts
   ===================================================================== */
module tb_col(p, z0) { translate([p[0], p[1], z0 - 0.1]) cylinder(d = 7, h = tb_under(p[1]) - z0 + 0.1 - 0.2, $fn = 32); }
module tb_base() {
  difference() {
    union() {
      // lip, low back wall and the end walls: the shell below the roof seams
      difference() { tb_shell(); tb_wide() tb_froof2d(); tb_wide() translate([0, -0.03]) tb_froof2d(); tb_wide() tb_rroof2d(); }   // -0.03: no zero-thickness sheet left under the front roof
      // cable bushing: down through the back L top leg + VHB + plate (below the module envelope)
      translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU + 0.2]) cylinder(d = TB_HOLE_D - 0.4, h = tb_fl(TB_HOLE[1]) - TB_ZPU + 1.3, $fn = 48);
      intersection() {
        tb_env_in();
        union() {
          // bridge under the beam + posts to the plate (the cable tunnel is below it)
          translate([-TB_XB, TB_NY0, TB_BRB]) cube([2 * TB_XB, TB_NY1 - TB_NY0, TB_BRT - TB_BRB]);
          for (x = TB_BRP) translate([x, (TB_NY0 + TB_NY1) / 2, TB_ZP]) cylinder(d = 6, h = TB_BRB - TB_ZP + 0.1, $fn = 24);
          // front floor: on the plate from the face lip back to the rear floor (under the panel and the cable tunnel)
          translate([-TB_XB, TB_YF - 1, TB_ZP]) cube([2 * TB_XB, TB_TY0 - TB_YF + 1.1, TB_FF]);
          // rear floor: on the plate, step wall, on the back leg
          translate([-TB_XB, TB_TY0, TB_ZP]) cube([2 * TB_XB, TB_TS - TB_TY0, TB_TF]);
          translate([-TB_XB, TB_TS - TB_T, TB_ZP]) cube([2 * TB_XB, TB_T, TB_FLL - TB_ZP]);
          translate([-TB_XB, TB_TS - TB_T, TB_Z0]) cube([2 * TB_XB, TB_YLB - TB_TS + TB_T + 0.3, TB_TF]);
          translate([-TB_XB, TB_YLB, TB_Z0]) cube([2 * TB_XB, TB_W - TB_YLB, TB_TF]);
          // brain posts (the rear roof screws go through the brain into these)
          for (h = BR_HOLES) let(q = bp(h)) translate([q[0], q[1], tb_fl(q[1]) - 0.1]) cylinder(d = 6, h = BR_PCB0 - tb_fl(q[1]) + 0.1, $fn = 32);
          // 12 V lead tie bar (cable tie under it)
          translate([TB_TIE_X - 3.5, TB_W - TB_T - 7, TB_FLL - 0.1]) difference() {
            cube([7, 4, 5.1]);
            translate([1.6, -1, -1]) cube([3.8, 6, 3.6]);   // the tie goes under the bar, around the lead
          }
          // front roof columns
          for (p = TB_COLS) tb_col(p, TB_ZP);
          // web from each column out into the end wall (below the roof tabs)
          for (p = TB_COLS) translate([p[0] + (p[0] > 0 ? 0 : -14), p[1] - 1.5, TB_ZP - 0.1]) cube([14, 3, tb_under(p[1]) - TB_TAB - 0.6 - TB_ZP]);
        }
      }
    }
    translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU - 1]) cylinder(d = 7.0, h = 40, $fn = 32);
    translate([-26, TB_NY0 - 0.1, TB_BRT + 2]) cube([52, 0.2, 40]);   // no zero-thickness sheet left at the beam slot face
    for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB0 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);     // M3 heat-set inserts
    for (p = TB_COLS) translate([p[0], p[1], tb_under(p[1]) - 6.5]) cylinder(d = 4.0, h = 7, $fn = 24);    // M3 heat-set inserts
    // module bolt: M4 flat head, countersunk in the rear floor (back L leg: plain 4.3 mm hole)
    translate([TB_MB[0], TB_MB[1], TB_ZP]) {
      cylinder(d = 4.4, h = 10, $fn = 20);
      translate([0, 0, TB_FLL - TB_ZP - 2.4]) cylinder(d1 = 4.4, d2 = 8.8, h = 2.41, $fn = 24);
    }
    // 12 V lead hole + label
    translate([TB_LEAD[0], TB_W - TB_T - 1, TB_LEAD[1]]) rotate([-90, 0, 0]) cylinder(d = TB_LEAD_D, h = TB_T + 2, $fn = 32);
    translate([TB_LEAD[0] + 6, TB_W + 0.01, TB_LEAD[1]]) rotate([90, 0, 180]) linear_extrude(0.6, convexity = 10) tb_text("12V", 2.6, "right");
  }
}

module tb_roof_tabs(front) {
  xi = TB_XB - TB_T / cos(TB_TILT) - 0.3;
  difference() {
    intersection() {
      difference() { tb_taper(xi); tb_taper(xi - TB_TABT); }
      tb_wide() tb_tab2d(front);
    }
    for (p = TB_COLS) translate([p[0], p[1], 0]) cylinder(d = 7.8, h = 100, $fn = 32);
  }
}
module tb_csk(p, d = 3.4, dk = 6.8, hk = 1.75) {   // countersunk screw hole from the roof top
  translate([p[0], p[1], tb_under(p[1]) - 30]) {
    cylinder(d = d, h = 60, $fn = 20);
    translate([0, 0, 30 + tb_top(p[1]) - tb_under(p[1]) - hk]) cylinder(d1 = d, d2 = dk, h = hk + 0.01, $fn = 24);
    translate([0, 0, 30 + tb_top(p[1]) - tb_under(p[1])]) cylinder(d = dk, h = 10, $fn = 24);
  }
}
module tb_froof() {
  difference() {
    union() {
      intersection() { tb_shell(); tb_wide() tb_froof2d(); }
      tb_roof_tabs(true);
      // panel posts (along the face normal, from the inner face to the PCB face)
      // panel posts: from the PCB face along the face normal up to the roof (top corners of the PCB: under the front top)
      intersection() {
        for (h = PN_HOLE) tb_slope(pnx(h[0]), PN_S + PN_ROW - h[1], -PN_DEPTH) cylinder(d = 5, h = PN_DEPTH + 6, $fn = 32);
        tb_outer();
      }
    }
    for (p = TB_COLS) tb_csk(p);
    for (h = PN_HOLE) tb_slope(pnx(h[0]), PN_S + PN_ROW - h[1], -PN_DEPTH - 0.5) cylinder(d = 2.5, h = 8.5, $fn = 16);   // M3 self-tapping pilot
    // face: button holes, LED windows (one column), legends (engraved 0.5 mm)
    for (b = PN_BTN) tb_slope(pnx(b[0]), PN_S + b[1], 1) translate([0, 0, -TB_T - 2]) linear_extrude(TB_T + 3) tb_diamond(TB_CAP_HOLE);
    for (x = PN_LEDW) tb_slope(pnx(x), PN_S + PN_LEDUP - PN_LEDWDN, 1) translate([0, 0, -TB_T - 2]) linear_extrude(TB_T + 3) tb_diamond(TB_LED_HOLE);
    for (i = [0 : 3]) tb_slope(pnx(PN_BTN[i][0]), PN_S + PN_BTN[i][1] - PN_BTN_LEG[i], -0.4) linear_extrude(1, convexity = 10) tb_text(PN_BTN_NAME[i], i < 2 ? 1.3 : 2.0);
    for (i = [0 : 1]) tb_slope(pnx(PN_LEDW[i]), PN_S + PN_LEDUP - PN_LEDWDN + 2.3, -0.4) linear_extrude(1, convexity = 10) tb_text(PN_LED_NAME[i], 1.05);
  }
}
module tb_rroof() {
  difference() {
    union() {
      intersection() { tb_shell(); tb_wide() tb_rroof2d(); }
      difference() { tb_roof_tabs(false); translate([-BR_X0 - 1, BR_Y0 - BR_KY - 1, BR_PCB1 + 0.3 - 50]) cube([BR_KX + 2, BR_KY + 2, 50]); }   // tabs stop 0.3 mm over the brain PCB (it is 0.5 mm from the wall)
      // bosses down to the brain PCB back (the roof clamps the brain onto its posts)
      for (p = TB_RSCR) translate([p[0], p[1], BR_PCB1]) cylinder(d = 6.5, h = tb_under(p[1]) - BR_PCB1 + 0.5, $fn = 32);
    }
    for (p = TB_RSCR) tb_csk(p);
    yn = (TB_NY1 + TB_W) / 2 + 6;
    translate([0, yn, tb_top(yn) - 0.5]) rotate([-TB_AR, 0, 0]) linear_extrude(2, convexity = 10) tb_text("AQUALIGHT", 5.5);
  }
}
TB_DR = 0.24;   // diamond corner round, as a part of the diagonal: soft, almost a squircle
module tb_diamond(d) { r = TB_DR * d; offset(r = r, $fn = 32) offset(delta = -r) rotate(45) square(d / sqrt(2), center = true); }
// button cap: diamond, black, 1.2 mm proud with beveled sides and a flat top; flange inside the face (the plunger pushes it)
module tb_cap() {
  linear_extrude(TB_CAP_FT) tb_diamond(TB_CAP_FL);
  linear_extrude(TB_CAP_FT + TB_T + 0.4) tb_diamond(TB_CAP_D);
  hull() {
    translate([0, 0, TB_CAP_FT + TB_T + 0.3]) linear_extrude(0.1) tb_diamond(TB_CAP_D);
    translate([0, 0, TB_CAP_FT + TB_T + TB_CAP_PROUD - 0.1]) linear_extrude(0.1) tb_diamond(TB_CAP_D - 2.0);
  }
}
// light pipe: clear PETG, 4.9 x 1.9 mm, from the LED tip to flush with the face; flange on the inner face
TB_PIPE_IN = PN_DEPTH - PN_LED_H - TB_T - 0.3;     // length inside the inner face
module tb_pipe() {   // diamond light pipe, flush with the face
  linear_extrude(TB_PIPE_IN + TB_T) tb_diamond(TB_LED_HOLE - 0.3);
  translate([0, 0, TB_PIPE_IN - 0.8]) linear_extrude(0.8) tb_diamond(TB_LED_HOLE + 2.4);
}

/* =====================================================================
   electronics and hardware (for the images)
   ===================================================================== */

/* =====================================================================
   electronics and hardware (for the images)
   ===================================================================== */
module tb_panel() {
  tb_slope(0, PN_S, -PN_DEPTH) {
    // board: panel (x, y-from-top) -> local (x - PN_CX, PN_ROW - y)
    color([0.20, 0.28, 0.14]) translate([-PN_CX, PN_ROW - PN_H, -PN_T]) difference() {
      cube([PN_W, PN_H, PN_T]);
      for (h = PN_HOLE) translate([h[0], PN_H - h[1], -1]) cylinder(d = 3.2, h = 4, $fn = 16);
    }
    for (b = PN_BTN) {
      color([0.80, 0.80, 0.80]) translate([pnx(b[0]) - 3, b[1] - 3, 0]) cube([6, 6, 3.5]);
      color([0.12, 0.12, 0.12]) translate([pnx(b[0]), b[1], 3.5]) cylinder(d = 3.5, h = PN_SW - 3.5, $fn = 16);
    }
    for (k = [0 : 1]) color(k == 0 ? [0.2, 1.0, 0.35] : [0.25, 0.55, 1.0]) translate([pnx(PN_LEDX[k]) - 2.5, PN_LEDUP - 1, 0]) cube([5, 2, PN_LED_H]);
    color([0.95, 0.95, 0.90]) translate([pnx(PN_XH[0]), PN_XH_UP - 2.9, -PN_T - PN_XH_ENV]) cube([PN_XH[1] - PN_XH[0], 5.8, PN_XH_ENV]);   // J1 XH 8 vertical + plug + bend
    color([0.70, 0.70, 0.72]) for (h = PN_HOLE) translate([pnx(h[0]), PN_ROW - h[1], -PN_T - 2.4]) cylinder(d = 5.5, h = 2.4, $fn = 6);  // M3 screw heads
  }
}
module tb_caps_fitted() {
  for (b = PN_BTN) color(TBC_CAP) tb_slope(pnx(b[0]), PN_S + b[1], -TB_T - TB_CAP_FT) tb_cap();
  for (x = PN_LEDW) color(TBC_PIPE) tb_slope(pnx(x), PN_S + PN_LEDUP - PN_LEDWDN, -TB_T - TB_PIPE_IN) tb_pipe();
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
  tb_bbox([15, 50], [24, 58], 3.3, [0.70, 0.70, 0.72]);         // USB-C
  tb_bbox([6, 32], [25, 48], 3.4, BK);                          // BT1
  tb_bbox([49, 43], [53.6, 49], 3.0, BK);                       // L1
}
// antenna keep-out zone (for the inside view)
module tb_antenna_zone() { a = bp([23, 0]); b = bp([41, 12]); color([0.2, 0.6, 1.0, 0.25]) translate([b[0], b[1], TB_FLL]) cube([a[0] - b[0], a[1] - b[1] - 0.2, TB_ZR - TB_FLL]); }
module tb_wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module tb_wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) tb_wire(pts[i], pts[i + 1], d); }
function tb_slope_pt(x, s, d) = [x, TB_YF + s * TB_SN - d * TB_CS, TB_Z0 + s * TB_CS + d * TB_SN];
module tb_wiring() {
  h = TB_HOLE;
  zl = TB_FLL + 2.5;
  // 12 V lead (2 x 16 AWG): back wall -> under the tie bar -> down the bushing to the driver J1
  for (k = [0, 1]) color(k == 0 ? [0.85, 0.10, 0.10] : [0.10, 0.10, 0.10])
    tb_wpath([[TB_LEAD[0] + (k - 0.5) * 2.6, TB_W + 8, TB_LEAD[1]], [TB_LEAD[0] + (k - 0.5) * 2.6, TB_W - TB_T - 1, TB_LEAD[1]], [TB_TIE_X + (k - 0.5) * 2.6, TB_W - 6, TB_FLL + 1.4],
              [h[0] - 1.5 + k * 3, h[1] + 3, zl], [h[0] - 1.5 + k * 3, h[1] + 1, TB_ZPU - 3]], 2.6);
  // bus: hole -> brain J4 (6-wire XH)
  j4 = bp([60, 35.6]);
  color([0.95, 0.80, 0.20]) tb_wpath([[h[0], h[1] - 2, TB_ZPU - 3], [h[0], h[1] - 2, zl + 1], [j4[0], j4[1] + 4, TB_FLP + 4], [j4[0], j4[1], BR_PCB0 - BR_XH - 1]], 2.4);
  // panel: brain J5 -> down -> forward through the tunnel under the beam -> up to panel J1 (8 x 28 AWG)
  j5 = bp([41.5, 53.8]);
  pj = tb_slope_pt(pnx((PN_XH[0] + PN_XH[1]) / 2), PN_S + PN_XH_UP, -PN_J1_D[1]);
  zt = TB_ZP + 4;
  color([0.60, 0.40, 0.90]) tb_wpath([[j5[0], j5[1], BR_PCB0 - BR_XH - 1], [j5[0], j5[1], TB_FLP + 3], [j5[0], TB_NY1 - 2, zt], [pj[0], TB_NY0 - 4, zt], [pj[0], pj[1] + 4, pj[2] - 4], [pj[0], pj[1], pj[2]]], 2.0);
}
module tb_screws() {
  // module bolt: M4 flat head flush in the rear floor, through the back L leg + plate into the window standoff
  color([0.30, 0.30, 0.32]) translate([TB_MB[0], TB_MB[1], TB_FLL - 2.3]) cylinder(d1 = 4.2, d2 = 8.0, h = 2.3, $fn = 24);
  color([0.66, 0.67, 0.70]) translate([TB_MB[0], TB_MB[1], TB_ZPU - 6]) cylinder(d = 4, h = TB_FLL - TB_ZPU + 4, $fn = 16);
}
module tb_roof_heads(pts) { color([0.30, 0.30, 0.32]) for (p = pts) translate([p[0], p[1], tb_top(p[1]) - 1.7]) cylinder(d1 = 3.2, d2 = 6.0, h = 1.7, $fn = 20); }
module tb_pad() { color([0.08, 0.08, 0.08]) translate([-TB_XB + 3, TB_BY0 + 0.3, TB_BRT]) cube([2 * TB_XB - 6, TB_BY1 - TB_BY0 - 0.6, TB_BZ0 - TB_BRT - 0.05]); }
module tb_lead() {   // outside: the lead goes on to an inline ATM fuse holder and an XT60
  color([0.12, 0.12, 0.12]) translate([TB_LEAD[0], TB_W, TB_LEAD[1]]) rotate([-90, 0, 0]) cylinder(d = 6, h = 25, $fn = 24);
}
module tb_ghost() {   // beam segment + legs + plate for standalone views
  color([0.80, 0.81, 0.83]) difference() {
    translate([-TB_L / 2 - 30, TB_BY0, TB_BZ0]) cube([TB_L + 60, TB_BY1 - TB_BY0, TB_BZ1 - TB_BZ0]);
    translate([-TB_L / 2 - 31, TB_BY0 + TB_TUBE_T, TB_BZ0 + TB_TUBE_T]) cube([TB_L + 62, TB_BY1 - TB_BY0 - 2 * TB_TUBE_T, TB_BZ1 - TB_BZ0 - 2 * TB_TUBE_T]);
  }
  color([0.80, 0.81, 0.83, 0.6]) for (y = [0, TB_W - TB_LEG]) translate([-TB_L / 2 - 30, y, TB_Z0 - 3.175]) cube([TB_L + 60, TB_LEG, 3.175]);
  color([0.13, 0.13, 0.14, 0.6]) translate([-TB_L / 2 - 30, 3.43, TB_ZPU]) cube([TB_L + 60, TB_W - 6.86, 2]);
}


// standalone views: CGAL-render the printed parts (clean preview); in hood_rib.scad (tb_view = "none") plain preview
module tb_r() { if (tb_view != "none") render(convexity = 6) children(); else children(); }
// whole module, as fitted; ex = explode distance (0 = assembled), roof_alpha < 1 = see-through roofs, 0 = roofs off
// part filter for per-part exports (-D part="name"; "all" = everything)
part = "all";
module S(n) { if (part == "all" || part == n) children(); }
module tb_assembled(ex = 0, roof_alpha = 1, parts = true) {
  S("module_base") color(TBC_BASE) tb_r() tb_base();
  S("module_pad") tb_pad();
  if (parts) {
    S("panel_pcb") translate([0, -0.4 * ex, 2.4 * ex]) tb_panel();
    S("brain_pcb") translate([0, 0, 1.2 * ex]) tb_brain();
    S("lead_12v") tb_lead();
    if (ex == 0) { S("module_cables") tb_wiring(); S("module_screws") tb_screws(); }
  }
  // roofs last: a see-through roof must not hide what is drawn after it
  if (roof_alpha > 0) {
    translate([0, -0.4 * ex, 3.2 * ex]) { S("button_caps_pipes") tb_caps_fitted(); S("roof_screws") tb_roof_heads(TB_COLS); S("module_front_roof") color([TBC_BODY[0], TBC_BODY[1], TBC_BODY[2], roof_alpha]) tb_r() tb_froof(); }
    translate([0, 0.4 * ex, 3.2 * ex]) { S("roof_screws") tb_roof_heads(TB_RSCR); S("module_rear_roof") color([TBC_BODY[0], TBC_BODY[1], TBC_BODY[2], roof_alpha]) tb_r() tb_rroof(); }
  }
}

/* =====================================================================
   view dispatcher (only when this file is the top level: hood_rib.scad sets tb_view = "none")
   ===================================================================== */
module tb_label(p, s, t, h = "center", c = [0.1, 0.1, 0.12]) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }
// print orientation: roofs top down (the tops are planes), base floor down
module tb_froof_print() { rotate([180, 0, 0]) rotate([-TB_AF, 0, 0]) translate([0, -TB_NY0, -TB_ZT]) tb_froof(); }
module tb_rroof_print() { rotate([180, 0, 0]) rotate([TB_AR, 0, 0]) translate([0, -TB_NY1, -TB_ZT]) tb_rroof(); }
module tb_base_print() { translate([0, -TB_YF, -TB_ZP]) tb_base(); }

if (tb_view == "assembly") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, tb_parts); }
else if (tb_view == "see") { if (tb_ghost) tb_ghost(); tb_assembled(0, 0.25, tb_parts); }
else if (tb_view == "exploded") { if (tb_ghost) tb_ghost(); tb_assembled(30, 1, tb_parts); }
else if (tb_view == "inside") {           // from above, roofs off
  if (tb_ghost) tb_ghost(); tb_assembled(0, 0, tb_parts); tb_antenna_zone();
  z = TB_TOP + 5;
  tb_label([0, TB_W + 34, z], 3.6, "CONTROL MODULE - roofs off, from above (front at the bottom)");
  tb_label([0, BR_Y0 - 30, z], 3.4, "BRAIN (parts down)", c = [1, 1, 1]);
  tb_label([10, TB_W + 8, z], 2.8, str("antenna end (", round(BR_PCB0 - 1 - TB_Z0), " mm over the leg)"));
  tb_label([TB_LEAD[0] - 5, TB_W + 16, z], 2.6, "12 V lead", "right");
  tb_label([0, TB_YF - 6, z], 3.0, "panel PCB rev H behind the 20 deg face (front roof)");
  tb_label([-TB_XB - 3, TB_HOLE[1], z], 2.6, "cable hole (under the brain) ->", "right");
  tb_label([0, TB_W / 2, z], 2.6, "beam on the bridge (pad)", c = [0.1, 0.1, 0.12]);
  tb_label([TB_XB + 4, 57, z], 2.8, "<- roof columns (M3)", "left");
  tb_label([TB_XB + 4, TB_W / 2, z], 2.8, "<- cable tunnel under the beam", "left");
  tb_label([TB_XB + 4, 115, z], 2.8, "<- rear roof screws go through the brain holes", "left");
}
else if (tb_view == "front") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, false); }
else if (tb_view == "base") tb_base_print();
else if (tb_view == "froof") tb_froof_print();
else if (tb_view == "rroof") tb_rroof_print();
else if (tb_view == "caps") {
  for (i = [0 : 3]) translate([i * 11, 0, 0]) tb_cap();
  for (i = [0 : 1]) translate([i * 10, 14, TB_PIPE_IN + TB_T]) rotate([180, 0, 0]) tb_pipe();
}
else if (tb_view == "print") {
  tb_base_print();
  translate([0, -60, 0]) tb_froof_print();
  translate([0, 210, 0]) tb_rroof_print();
}

function tb_r1(v) = round(v * 10) / 10;
function tb_r3(v) = round(v / TB_IN * 1000) / 1000;
echo(str("MODULE L=", TB_L, " (", tb_r3(TB_L), " in) at the plate, top width at the beam=", tb_r1(2 * tb_xout(TB_ZT)), " Y=[", TB_YF, ", ", TB_W, "] front edge=", tb_r3(TB_ZF), " in, top at the beam=", tb_r3(TB_ZT), " in, back=", tb_r3(TB_ZR), " in",
         " FACE=", TB_SLOPE, "deg TILT=", TB_TILT, "deg FLAT=", tb_r1(TB_SFLAT), " PANEL_S=", PN_S, " (J1 ", tb_r1(PN_S_J1), ", PCB ", tb_r1(PN_S_PCB), ") SEAM_Z=", tb_r1(tb_e(TB_SSEAM)[1]),
         " SLOPES front=", tb_r1(TB_AF), "deg back=", tb_r1(TB_AR), "deg BRIDGE=[", tb_r1(TB_BRB), ",", tb_r1(TB_BRT), "] TUNNEL_H=", tb_r1(TB_BRB - TB_ZP),
         " J1_LOW_Z=", tb_r1(tb_sz(PN_J1_S[0], PN_J1_D[1])), " PCB_LOW_Z=", tb_r1(tb_sz(PN_S - (PN_H - PN_ROW), PN_DEPTH + PN_T)), " PLATE=", TB_ZP, " FRONT_FLOOR_TOP=", TB_ZP + TB_FF,
         " PCB_TOP_EDGE_UNDER_ROOF=", tb_r1(tb_under(tb_sy(PN_S + PN_ROW, PN_DEPTH + PN_T)) - tb_sz(PN_S + PN_ROW, PN_DEPTH)),
         " PANEL_X=", [pnx(0), pnx(PN_W)], " PANEL_IN_AT_TOP_EDGE=", tb_r1(tb_xin(tb_sz(PN_S + PN_ROW, PN_DEPTH), tb_sy(PN_S + PN_ROW, PN_DEPTH))),
         " BRAIN_X=", [BR_X0 - BR_KX, BR_X0], " BRAIN_Y=", [BR_Y0 - BR_KY, BR_Y0], " PCB=", [tb_r1(BR_PCB0), tb_r1(BR_PCB1)], " IN_AT_PCB1=", tb_r1(tb_xin(BR_PCB1)),
         " ROOF_OVER_PCB(back edge)=", tb_r1(tb_under(BR_Y0) - BR_PCB1), " BOSS(back holes)=", tb_r1(tb_under(BR_Y0 - 3.6) - BR_PCB1),
         " RSCREW_LEN=", tb_r1(tb_top(BR_Y0 - 3.6) - BR_PCB0 + 5), "/", tb_r1(tb_top(BR_Y0 - 54.4) - BR_PCB0 + 5),
         " XH_OVER_PLATE_FLOOR=", tb_r1(BR_PCB0 - BR_XH - TB_FLP), " ENV_OVER_LEG_FLOOR=", tb_r1(BR_PCB0 - BR_ENV - TB_FLL),
         " ANT_Z_ABOVE_LEG=", tb_r1(BR_PCB0 - 1 - TB_Z0), " ANT_Z_ABOVE_PLATE=", tb_r1(BR_PCB0 - 1 - TB_ZP),
         " HOLE=", TB_HOLE, " MB=", TB_MB, " COLS=", TB_COLS, " LEAD=", TB_LEAD, " PIPE_IN=", TB_PIPE_IN));
