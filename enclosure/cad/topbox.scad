// =====================================================================
//  AquaLight rib-frame hood: 3D-printed CONTROL MODULE (rev 2)
//  Units: mm. Print in PETG or ASA (NOT PLA: the hood top runs ~50 C).
//
//  The module sits ON THE PLATE between the two side L top legs, in the
//  middle third of the hood (hood_rib.scad). It does not go under the beam:
//    front body  plate top -> beam top, from the inner edge of the front L
//                top leg (3/4 in in) to the beam front face. The 30 deg face
//                starts at the L top-leg edge, flush with the leg top, and
//                carries the panel PCB rev D (buttons centered on the face).
//    rear body   plate / back L top leg -> beam top, beam back face -> back
//                face (flush with the back L). Brain (parts down, antenna
//                to the back), ATM fuse, XT60E-M 12 V input in the back face.
//    lid         one piece over both bodies and OVER the beam (1/8 in over
//                the beam top). Front edge rounded, top slopes down from the
//                front to the beam level. 2 x M4 through the lid and the beam,
//                nyloc under the beam (in the open space under the beam).
//  The beam passes through the module between the two bodies; the space
//  under the beam stays open. The panel cable crosses over the beam in a
//  groove in the lid underside. Driver cable: up through the back L top leg.
//
//  Coordinates (same as the hood): x = along the hood, 0 = module center
//  (hood x = L/2); y = from the hood FRONT face; z = up from the window
//  bottom.
//
//  Views (-D 'tb_view="..."'):
//    assembly see exploded inside front   (images)
//    body lid caps print                  (STL: print orientation)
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
TB_BZ1 = 1.875 * TB_IN;        // beam top = body top = lid underside
TB_BY0 = TB_W / 2 - TB_IN / 4; // beam faces
TB_BY1 = TB_W / 2 + TB_IN / 4;
TB_TUBE_T = TB_IN / 16;

/* ---------------- module ---------------- */
TB_L     = 126;              // along the hood (fits the 18 in middle third: 5.5 in between rib faces)
TB_T     = 2.4;              // walls
TB_LT    = TB_IN / 8;        // lid over the beam (1/8 in)
TB_ZT    = TB_BZ1 + TB_LT;   // top over the beam and the rear body (2.000 in)
TB_ZF    = 2.25 * TB_IN;     // top at the front edge (2.25 in): room to center the panel on the face
TB_TOP   = TB_ZF;
TB_YF    = TB_LEG;           // face foot y (inner edge of the front L top leg)
TB_SLOPE = 30;               // front face, degrees from vertical, top edge set back
TB_R     = 5;                // front top edge radius
TB_RB    = 3;                // back top edge radius
TB_CLR   = 0.4;              // body -> beam clearance
TB_FY1   = TB_BY0 - TB_CLR;  // front body back face
TB_RY0   = TB_BY1 + TB_CLR;  // rear body front face
TB_YLB   = TB_W - TB_LEG;    // inner edge of the back L top leg
TB_RFL   = TB_Z0 + TB_T;     // rear floor top (flat; 2.4 mm over the back leg)
function tb_fy(z) = TB_YF + (z - TB_Z0) * tan(TB_SLOPE);   // outer front face y at height z
TB_YE  = tb_fy(TB_ZF);                                   // sharp front top edge
TB_TAN = TB_R * tan(TB_SLOPE);                           // tangent length of the front round (60 deg turn)
TB_YA  = TB_YE + TB_TAN;                                 // top starts to slope down here...
function tb_top(y) = y >= TB_BY0 ? TB_ZT : y <= TB_YA ? TB_ZF
  : let(u = (y - TB_YA) / (TB_BY0 - TB_YA)) TB_ZF - (TB_ZF - TB_ZT) * (3 * u * u - 2 * u * u * u);   // ...and meets the beam level at the beam front face
TB_SLEN  = (TB_ZF - TB_Z0) / cos(TB_SLOPE);              // face length, foot -> sharp edge
TB_SFLAT = TB_SLEN - TB_TAN;                             // flat (visible) face length

// lid screws: M3 x 8 flat head into M3 heat-set inserts in columns (2 front body, 4 rear body)
TB_LX   = TB_L / 2 - TB_T - 3.0;
TB_LIDS = [[-TB_LX, 46], [TB_LX, 46], [-TB_LX, TB_RY0 + TB_T + 3.2], [TB_LX, TB_RY0 + TB_T + 3.2], [-TB_LX, TB_W - TB_T - 3.2], [TB_LX, TB_W - TB_T - 3.2]];
// lid -> beam: M4 x 25 flat head through the lid and both beam walls, M4 nyloc under the beam
TB_BB   = [[-53, TB_W / 2], [53, TB_W / 2]];
// panel cable groove in the lid underside, over the beam (8 x 28 AWG flat)
TB_GRV  = [3, 15];           // x range
TB_GRV_D = 1.6;
// cable hole: through the back L top leg + VHB + plate (driver 12 V + bus); hood_rib.scad drills it here
TB_HOLE = [-18, TB_W - 12.4];       // clear of the center edge bolt (x 0), the brain post and the strip runs
TB_HOLE_D = 0.375 * TB_IN;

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
PN_S = TB_SFLAT / 2;                        // row center: middle of the flat face (vertical center)
function pnx(px) = px - PN_W / 2;           // panel x -> module x (buttons and LEDs are symmetric: horizontal center)
// J1 envelope (for the floor pocket): slope range and depth range behind the face
PN_J1_S = [PN_S - 2.9, PN_S + 2.9];
PN_J1_D = [PN_DEPTH + PN_T, PN_DEPTH + PN_T + PN_XH_ENV];
function tb_sy(s, d) = TB_YF + s * sin(TB_SLOPE) + d * cos(TB_SLOPE);   // point s up the face, d behind it
function tb_sz(s, d) = TB_Z0 + s * cos(TB_SLOPE) - d * sin(TB_SLOPE);
TB_POCKET = [pnx(PN_XH[0]) - 2, pnx(PN_XH[1]) + 2, tb_sy(PN_J1_S[0], PN_J1_D[0]) - 2, tb_sy(PN_J1_S[1], PN_J1_D[1]) + 2];   // x0 x1 y0 y1
TB_POCKET_Z = TB_ZP + 1.0;                  // 1 mm of floor left over the plate

/* ---------------- brain (hardware/brain), parts DOWN, in the rear body ---------------- */
BR_KX = 64;  BR_KY = 58;
BR_X0 = 50.5;  BR_Y0 = TB_W - TB_T - 1.9;  // KiCad (0,0) corner -> module (BR_X0, BR_Y0); module = (X0 - kx, Y0 - ky)
BR_PCB1 = TB_BZ1 - 2.6;                    // PCB back (up), 2.6 mm under the lid
BR_PCB0 = BR_PCB1 - 1.6;                   // component face (down)
BR_HOLES = [[3.6, 3.6], [60.4, 3.6], [60.4, 54.4], [3.6, 25.0]];
function bp(k) = [BR_X0 - k[0], BR_Y0 - k[1]];
BR_ENV = 12.5;                             // design envelope below the PCB (10 x 12.5 can class); real tallest: XH 9.8 + plug

/* ---------------- power parts (rear body) ---------------- */
TB_PX = -22;  TB_PZ = 36;                  // XT60E-M in the back face
XT_CUT = [16.4, 8.8];  XT_PITCH = 20.5;  XT_FL = [27.1, 12.1];
FU = [-52, 93, 20, 52, 14];         // ATM inline fuse holder along y: x0, y0, width (x), length (y), height

/* ---------------- colors ---------------- */
TBC_BODY = [0.16, 0.17, 0.19];
TBC_LID  = [0.22, 0.23, 0.25];
TBC_CAP  = [0.85, 0.85, 0.82];
TBC_PIPE = [0.85, 0.95, 1.0, 0.7];
TBC_TXT  = [0.92, 0.92, 0.90];

/* =====================================================================
   helpers
   ===================================================================== */
module tb_along(x0, x1) { translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(x1 - x0, convexity = 8) children(); }
// local frame on the outer sloped face: X = hood x, Y = up the slope, Z = outward normal; s = slope distance from the foot
module tb_slope(x, s, d = 0) {
  c = cos(TB_SLOPE);  sn = sin(TB_SLOPE);
  multmatrix([[1, 0, 0, x], [0, sn, -c, TB_YF + s * sn - d * c], [0, c, sn, TB_Z0 + s * c + d * sn], [0, 0, 0, 1]]) children();
}
module tb_text(t, s, h = "center") { text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }

/* ---------------- 2D profiles (y, z) ---------------- */
// front body: floor on the plate, vertical floor front against the L top-leg edge, 30 deg face, flat top at the beam top
function tb_front_pts(ztop) = [[TB_YF, TB_ZP], [TB_FY1, TB_ZP], [TB_FY1, ztop], [tb_fy(ztop), ztop], [TB_YF, TB_Z0]];
// rear body: floor on the plate, steps up over the back L top leg, back face flush with the L
function tb_rear_pts(ztop) = [[TB_RY0, TB_ZP], [TB_YLB, TB_ZP], [TB_YLB, TB_Z0], [TB_W, TB_Z0], [TB_W, ztop], [TB_RY0, ztop]];
// lid: everything above the beam top, from the face to the back face; rounded front and back top edges
TB_NS = 40;
function tb_lid_pts() = let(
    cf = [TB_YA, TB_ZF - TB_R],                 // front round center
    cb = [TB_W - TB_RB, TB_ZT - TB_RB])         // back round center
  concat(
    [[tb_fy(TB_BZ1), TB_BZ1]],
    [for (a = [150 : -5 : 90]) [cf[0] + TB_R * cos(a), cf[1] + TB_R * sin(a)]],
    [for (i = [1 : TB_NS]) let(y = TB_YA + (TB_BY0 - TB_YA) * i / TB_NS) [y, tb_top(y)]],
    [for (a = [90 : -10 : 0]) [cb[0] + TB_RB * cos(a), cb[1] + TB_RB * sin(a)]],
    [[TB_W, TB_BZ1]]);

/* =====================================================================
   printed parts
   ===================================================================== */
module tb_front_body() {
  difference() {
    union() {
      difference() {
        tb_along(-TB_L / 2, TB_L / 2) polygon(tb_front_pts(TB_BZ1));
        tb_along(-TB_L / 2 + TB_T, TB_L / 2 - TB_T) intersection() {
          offset(delta = -TB_T) polygon(tb_front_pts(TB_BZ1 + 40));
          translate([0, TB_Z0]) square([TB_W, 100]);
        }
      }
      // lid columns
      for (p = TB_LIDS) if (p[1] < TB_BY0) translate([p[0], p[1], TB_Z0]) cylinder(d = 7, h = TB_BZ1 - TB_Z0, $fn = 32);
      // panel posts (along the face normal, from the inner face to the PCB face)
      for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH) cylinder(d = 5, h = PN_DEPTH - TB_T + 0.5, $fn = 32);   // 5 mm OD, as the panel's standoffs
    }
    // floor pocket under the panel J1 plug
    translate([TB_POCKET[0], TB_POCKET[2], TB_POCKET_Z]) cube([TB_POCKET[1] - TB_POCKET[0], TB_POCKET[3] - TB_POCKET[2], 10]);
    // insert holes
    for (p = TB_LIDS) if (p[1] < TB_BY0) translate([p[0], p[1], TB_BZ1 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);
    for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH - 0.5) cylinder(d = 2.5, h = 8.5, $fn = 16);   // M3 self-tapping pilot
    // front face: button holes, LED slots, legends (engraved 0.5 mm)
    for (b = PN_BTN) tb_slope(pnx(b), PN_S, 1) translate([0, 0, -TB_T - 2]) cylinder(d = TB_CAP_HOLE, h = TB_T + 3, $fn = 40);
    for (l = PN_LED) tb_slope(pnx(l), PN_S, 1) translate([-3.0, -1.5, -TB_T - 2]) cube([6.0, 3.0, TB_T + 3]);   // 6 x 3 mm LED window
    for (i = [0 : 3]) tb_slope(pnx(PN_BTN[i]), PN_S - 6.4, -0.5) linear_extrude(1) tb_text(PN_BTN_NAME[i], i < 2 ? 1.7 : 3.2);
    for (i = [0 : 1]) tb_slope(pnx(PN_LED[i]), PN_S - 5.4, -0.5) linear_extrude(1) tb_text(PN_LED_NAME[i], 2.0);
  }
}

module tb_rear_body() {
  difference() {
    union() {
      difference() {
        tb_along(-TB_L / 2, TB_L / 2) polygon(tb_rear_pts(TB_BZ1));
        tb_along(-TB_L / 2 + TB_T, TB_L / 2 - TB_T) intersection() {
          offset(delta = -TB_T) polygon([[TB_RY0, TB_ZP], [TB_W, TB_ZP], [TB_W, TB_BZ1 + 40], [TB_RY0, TB_BZ1 + 40]]);
          translate([0, TB_RFL]) square([TB_W, 100]);
        }
      }
      for (p = TB_LIDS) if (p[1] > TB_BY1) translate([p[0], p[1], TB_Z0]) cylinder(d = 7, h = TB_BZ1 - TB_Z0, $fn = 32);
      // brain posts
      for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], TB_Z0]) cylinder(d = 7, h = BR_PCB0 - TB_Z0, $fn = 32);
      // cable bushing: down through the back L top leg + VHB + plate (protects the wires from the hole edges)
      translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU + 0.2]) cylinder(d = TB_HOLE_D - 0.4, h = TB_RFL - TB_ZPU + 1.5, $fn = 48);
      // fuse holder cradle rails
      for (dx = [-1.2, FU[2] + 1.2]) translate([FU[0] + dx - 1.2, FU[1] + 6, TB_RFL - 0.1]) cube([2.4, FU[3] - 12, 4]);
    }
    translate([TB_HOLE[0], TB_HOLE[1], TB_ZPU - 1]) cylinder(d = 7.0, h = 40, $fn = 32);
    for (p = TB_LIDS) if (p[1] > TB_BY1) translate([p[0], p[1], TB_BZ1 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);
    for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB0 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);
    // back face: XT60E-M cut-out + 2 x M2.5 holes + label
    translate([TB_PX - XT_CUT[0] / 2, TB_W - TB_T - 1, TB_PZ - XT_CUT[1] / 2]) cube([XT_CUT[0], TB_T + 2, XT_CUT[1]]);
    for (sx = [-1, 1]) translate([TB_PX + sx * XT_PITCH / 2, TB_W - TB_T - 1, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 2.7, h = TB_T + 2, $fn = 20);
    translate([TB_PX, TB_W + 0.01, TB_PZ - 9.0]) rotate([90, 0, 180]) linear_extrude(0.6) tb_text("12V IN", 3.2);
  }
}
module tb_body() { tb_front_body(); tb_rear_body(); }

module tb_lid() {
  difference() {
    tb_along(-TB_L / 2, TB_L / 2) polygon(tb_lid_pts());
    for (p = TB_LIDS) translate([p[0], p[1], TB_BZ1 - 1]) {
      cylinder(d = 3.4, h = 20, $fn = 20);
      translate([0, 0, tb_top(p[1]) - TB_BZ1 + 1 - 1.7]) cylinder(d1 = 3.4, d2 = 6.6, h = 1.71, $fn = 24);
      translate([0, 0, tb_top(p[1]) - TB_BZ1 + 1]) cylinder(d = 6.6, h = 10, $fn = 24);
    }
    for (p = TB_BB) translate([p[0], p[1], TB_BZ1 - 1]) {
      cylinder(d = 4.4, h = 10, $fn = 20);
      translate([0, 0, 1 + TB_LT - 2.4]) cylinder(d1 = 4.4, d2 = 8.8, h = 2.41, $fn = 24);
    }
    // panel cable groove over the beam (and over both body walls next to it)
    translate([TB_GRV[0], TB_FY1 - TB_T - 3, TB_BZ1 - 1]) cube([TB_GRV[1] - TB_GRV[0], TB_RY0 - TB_FY1 + 2 * TB_T + 6, 1 + TB_GRV_D]);
    translate([0, (TB_BY1 + TB_W) / 2 + 4, TB_ZT - 0.5]) linear_extrude(1) tb_text("AQUALIGHT", 7);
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
  for (ky = [23.3, 43.3]) tb_bbox([57.1, ky - 14.9], [62.9, ky + 2.5], 9.8, CR);   // J3, J4 bus
  tb_bbox([30.3, 50.9], [52.7, 56.7], 9.8, CR);                 // J5 panel
  tb_bbox([2.9, 48], [11.7, 55.6], 9.2, [0.10, 0.55, 0.25]);    // J1 (unused: brain is fed from the bus)
  tb_bbox([15, 50], [24, 58], 3.3, [0.70, 0.70, 0.72]);         // USB-C
  tb_bbox([6, 32], [25, 48], 3.4, BK);                          // BT1
  tb_bbox([49, 43], [53.6, 49], 3.0, BK);                       // L1
  color([0.70, 0.70, 0.72]) for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB1]) cylinder(d = 5.5, h = 1.8, $fn = 20);   // M3 x 6 pan heads
}
// antenna keep-out zone (for the inside view)
module tb_antenna_zone() { a = bp([23, 0]); b = bp([41, 12]); color([0.2, 0.6, 1.0, 0.25]) translate([b[0], b[1], TB_RFL]) cube([a[0] - b[0], a[1] - b[1] - 0.2, TB_ZT - TB_RFL]); }

module tb_xt60() {
  color([0.95, 0.80, 0.15]) {
    translate([TB_PX - XT_FL[0] / 2, TB_W, TB_PZ - XT_FL[1] / 2]) cube([XT_FL[0], 2.0, XT_FL[1]]);           // flange outside
    translate([TB_PX - 7.8, TB_W - 16.7 + 2, TB_PZ - 4.1]) cube([15.6, 16.7 - 2, 8.2]);                      // body through the wall
  }
  color([0.8, 0.65, 0.2]) for (dx = [-3.6, 3.6]) translate([TB_PX + dx, TB_W - 22, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 4.5, h = 7.5, $fn = 16);   // solder cups
}
module tb_fuse() {
  color([0.85, 0.10, 0.10]) translate([FU[0], FU[1], TB_RFL]) {
    hull() for (y = [FU[2] / 2, FU[3] - FU[2] / 2]) translate([FU[2] / 2, y, 0]) cylinder(d = FU[2], h = FU[4], $fn = 32);
  }
  color([0.95, 0.80, 0.10]) translate([FU[0] + FU[2] / 2 - 2.5, FU[1] + FU[3] / 2 - 9.5, TB_RFL + FU[4]]) cube([5, 19, 1.5]);
}
module tb_wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module tb_wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) tb_wire(pts[i], pts[i + 1], d); }
module tb_wiring() {
  zf = TB_RFL + 2.5;
  h = TB_HOLE;
  fx = FU[0] + FU[2] / 2;
  fa = [fx, FU[1] + FU[3] + 3, zf + 5];  fb = [fx, FU[1] - 3, zf + 5];
  // 12 V +: XT60 -> fuse (back end) ... fuse (front end) -> hole; 12 V -: XT60 -> hole (16 AWG)
  color([0.85, 0.10, 0.10]) {
    tb_wpath([[TB_PX + 3.6, TB_W - 20, TB_PZ], [TB_PX + 3.6, TB_W - 26, zf + 3], [fx, TB_W - 12, zf + 3], fa], 2.8);
    tb_wpath([fb, [fx + 12, FU[1] - 1, zf + 1], [h[0] - 2, h[1] - 10, zf], [h[0] - 2, h[1], zf], [h[0] - 2, h[1], TB_ZPU - 3]], 2.8);
  }
  color([0.10, 0.10, 0.10]) tb_wpath([[TB_PX - 3.6, TB_W - 20, TB_PZ], [TB_PX - 3.6, TB_W - 26, zf], [h[0] + 2, h[1] - 1, zf], [h[0] + 2, h[1], TB_ZPU - 3]], 2.8);
  // bus: hole -> brain J3 (6-wire XH), straight up
  j3 = bp([60, 15.6]);
  color([0.95, 0.80, 0.20]) tb_wpath([[h[0], h[1] + 2, TB_ZPU - 3], [h[0], h[1] + 2, zf + 2], [j3[0], j3[1], zf + 4], [j3[0], j3[1], BR_PCB0 - 10]], 2.4);
  // panel: brain J5 -> up the rear front wall -> groove over the beam -> down to panel J1 (8 x 28 AWG)
  j5 = bp([41.5, 53.8]);
  gx = (TB_GRV[0] + TB_GRV[1]) / 2;  gz = TB_BZ1 + TB_GRV_D / 2;
  pj = tb_slope_pt(pnx((PN_XH[0] + PN_XH[1]) / 2), PN_S, -PN_J1_D[1]);
  color([0.60, 0.40, 0.90]) tb_wpath([[j5[0], j5[1], BR_PCB0 - 10], [j5[0], TB_RY0 + TB_T + 1.5, BR_PCB0 - 10], [gx, TB_RY0 + TB_T + 1.5, gz - 2],
                                      [gx, TB_RY0, gz], [gx, TB_FY1, gz], [gx, TB_FY1 - TB_T - 1.5, gz - 2], [gx, TB_FY1 - TB_T - 1.5, TB_Z0 + 6], [pj[0], pj[1], pj[2]]], 2.0);
}
function tb_slope_pt(x, s, d) = [x, TB_YF + s * sin(TB_SLOPE) - d * cos(TB_SLOPE), TB_Z0 + s * cos(TB_SLOPE) + d * sin(TB_SLOPE)];
module tb_screws() {   // lid -> beam: flat heads flush in the lid, shank through both beam walls, nyloc under the beam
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

// whole module, as fitted; ex = explode distance (0 = assembled), lid_alpha < 1 = see-through lid
module tb_assembled(ex = 0, lid_alpha = 1, parts = true) {
  color(TBC_BODY) { translate([0, -0.6 * ex, 0]) tb_front_body(); translate([0, 0.6 * ex, 0]) tb_rear_body(); }
  translate([0, -1.1 * ex, 0.3 * ex]) tb_caps_fitted();
  if (parts) {
    translate([0, -1.5 * ex, 0.5 * ex]) tb_panel();
    translate([0, 0.6 * ex, 1.6 * ex]) tb_brain();
    translate([0, 1.2 * ex, 0]) tb_xt60();
    translate([0, 0.6 * ex, 0.4 * ex]) tb_fuse();
    if (ex == 0) { tb_wiring(); tb_screws(); }
  }
  // lid last: a see-through lid must not hide what is drawn after it
  if (lid_alpha > 0) color([TBC_LID[0], TBC_LID[1], TBC_LID[2], lid_alpha]) translate([0, 0, 3.0 * ex]) tb_lid();
}

/* =====================================================================
   view dispatcher (only when this file is the top level: hood_rib.scad sets tb_view = "none")
   ===================================================================== */
module tb_label(p, s, t, h = "center", c = [0.1, 0.1, 0.12]) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }

if (tb_view == "assembly") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, tb_parts); }
else if (tb_view == "see") { if (tb_ghost) tb_ghost(); tb_assembled(0, 0.25, tb_parts); }
else if (tb_view == "exploded") { if (tb_ghost) tb_ghost(); tb_assembled(30, 1, tb_parts); }
else if (tb_view == "inside") {           // from above, lid off
  if (tb_ghost) tb_ghost(); tb_assembled(0, 0, tb_parts); tb_antenna_zone();
  z = TB_TOP + 5;
  tb_label([0, TB_W + 12, z], 5, "CONTROL MODULE - lid off, from above (front of the hood at the bottom)");
  tb_label([BR_X0 - 32, BR_Y0 - 30, z], 4, "BRAIN (parts down)", c = [1, 1, 1]);
  tb_label([bp([32, 3])[0], TB_W + 4, z], 3, "antenna end (plastic above, 20+ mm to metal)");
  tb_label([TB_PX - 12, TB_W + 4, z], 3, "XT60E-M 12 V in", "right");
  tb_label([FU[0] + FU[2] / 2, FU[1] - 4, z], 2.6, "ATM fuse", c = [0.1, 0.1, 0.12]);
  tb_label([0, TB_YF - 6, z], 3.2, "panel PCB rev D behind the 30 deg face (front body)");
  tb_label([-TB_L / 2 - 4, TB_HOLE[1], z], 3, "cable hole (back L leg) ->", "right");
  tb_label([-30, TB_W / 2, z], 3, "beam (lid over it, 2 x M4 + nyloc under)", c = [0.1, 0.1, 0.12]);
}
else if (tb_view == "front") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, false); }
else if (tb_view == "body") {             // print orientation: floors down, side by side (rear body: support under the back-leg step)
  translate([0, -TB_YF, -TB_ZP]) tb_front_body();
  translate([0, 60 - TB_RY0, -TB_ZP]) tb_rear_body();
}
else if (tb_view == "lid") translate([0, 0, -TB_BZ1]) tb_lid();   // flat underside down
else if (tb_view == "caps") {
  for (i = [0 : 3]) translate([i * 11, 0, 0]) tb_cap();
  for (i = [0 : 1]) translate([i * 10, 14, TB_PIPE_IN + TB_T]) rotate([180, 0, 0]) tb_pipe();
}
else if (tb_view == "print") {
  translate([0, -TB_YF, -TB_ZP]) tb_front_body();
  translate([0, 60 - TB_RY0, -TB_ZP]) tb_rear_body();
  translate([0, 140, -TB_BZ1]) tb_lid();
}

echo(str("MODULE L=", TB_L, " Y=[", TB_YF, ", ", TB_W, "] top front=", round(TB_ZF / TB_IN * 1000) / 1000, " in, top over beam/rear=", round(TB_ZT / TB_IN * 1000) / 1000, " in",
         " FACE_LEN=", round(TB_SLEN * 10) / 10, " FLAT=", round(TB_SFLAT * 10) / 10, " PANEL_S=", round(PN_S * 10) / 10, " PANEL_DEPTH=", PN_DEPTH,
         " J1_LOW_Z=", round(tb_sz(PN_J1_S[0], PN_J1_D[1]) * 10) / 10, " POCKET_Z=", round(TB_POCKET_Z * 10) / 10, " POCKET=", TB_POCKET,
         " FRONT_INNER_Y=[", round((TB_YF + TB_T) * 10) / 10, ",", TB_FY1 - TB_T, "] REAR_INNER_Y=[", TB_RY0 + TB_T, ",", TB_W - TB_T, "]",
         " BRAIN_X=", [BR_X0 - BR_KX, BR_X0], " BRAIN_Y=", [BR_Y0 - BR_KY, BR_Y0], " BRAIN_UNDER_CLEAR=", round((BR_PCB0 - BR_ENV - TB_RFL) * 10) / 10,
         " ANT_Z_ABOVE_LEG=", round((BR_PCB0 - TB_Z0) * 10) / 10, " FUSE=", FU, " HOLE=", TB_HOLE, " PIPE_IN=", TB_PIPE_IN));
