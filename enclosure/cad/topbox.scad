// =====================================================================
//  AquaLight rib-frame hood: 3D-printed TOP BOX (body + lid + caps)
//  Units: mm. Print in PETG or ASA (NOT PLA: the hood top runs ~50 C).
//
//  The box sits in the middle third of the rib-frame hood (hood_rib.scad)
//  on the two side L top legs (floor bottom 0.875 in), full 6.0 in deep,
//  and straddles the 1/2 in top beam: the beam passes through notches in
//  both end walls and runs on under the lid, so it stays continuous. Two
//  M4 screws from inside the beam pull the box up against the beam.
//
//  Coordinates (same as the hood): x = along the hood, 0 = box center
//  (hood x = L/2); y = from the hood FRONT face; z = up from the window
//  bottom.
//
//  Contents: front (in front of the beam): panel PCB rev D behind the
//  30 deg sloped front face, 10 A class ATM inline fuse holder on the floor.
//  Back (behind the beam): brain 64 x 58 mm, parts DOWN, hung high on 4
//  posts so the antenna is 20+ mm above any metal and under plastic only;
//  XT60E-M power input in the flat back face. Floor hole -> plate
//  grommet -> driver (8 wires: 2 x 16 AWG 12 V + 6-wire XH bus).
//
//  Views (-D 'tb_view="..."'):
//    assembly exploded inside front   (images)
//    body lid caps print              (STL: print orientation)
// =====================================================================

tb_view  = "assembly";
tb_parts = true;          // electronics in the box
tb_ghost = true;          // beam / legs / plate context (standalone views)

/* ---------------- hood interface (inches -> mm) ---------------- */
TB_IN  = 25.4;
TB_W   = 6.0 * TB_IN;          // full hood width, front face y = 0
TB_Z0  = 0.875 * TB_IN;        // floor bottom = L top legs (rib bottom)
TB_ZT  = 1.875 * TB_IN;        // wall top = lid underside = beam top
TB_BZ0 = 1.375 * TB_IN;        // beam bottom = rib top
TB_BY0 = TB_W / 2 - TB_IN / 4; // beam faces
TB_BY1 = TB_W / 2 + TB_IN / 4;
TB_LEG = 0.75 * TB_IN;         // L top leg width (box rests on it)
TB_TUBE_T = TB_IN / 16;

/* ---------------- box ---------------- */
TB_L    = 126;      // along the hood (fits the 18 in middle third: 5.5 in between rib faces)
TB_T    = 2.4;      // walls and floor
TB_LID  = 2.5;
TB_SLOPE = 30;      // front face, degrees from vertical, top edge set back
TB_CLR  = 0.4;      // beam notch clearance
TB_TOP  = TB_ZT + TB_LID;
function tb_yf(z) = (z - TB_Z0) * tan(TB_SLOPE);   // outer front face y at height z
TB_SMAX = (TB_ZT - TB_Z0) / cos(TB_SLOPE);         // slope length of the body face

// lid screws (M3 x 8 flat head into M3 heat-set inserts in corner columns)
TB_LX  = TB_L / 2 - TB_T - 3.0;
TB_LYF = 20.5;
TB_LIDS = [[-TB_LX, TB_LYF], [TB_LX, TB_LYF], [-TB_LX, TB_W - 6], [TB_LX, TB_W - 6]];
// box -> beam (M4 x 8 socket heads inside the beam, into M4 heat-set inserts)
TB_BB  = [[-40, TB_W / 2], [40, TB_W / 2]];
// cable hole (floor) over the plate grommet; hood_rib.scad puts the grommet here
TB_HOLE = [-12, 125.5];
TB_HOLE_D = 14;

/* ---------------- panel PCB rev D (hardware/panel/README.md) ---------------- */
// positions in mm from the panel's left edge seen from the front; row center 7 mm from the top edge
PN_W = 106;  PN_H = 14;  PN_T = 1.6;
PN_BTN = [39.5, 48.5, 57.5, 66.5];
PN_BTN_NAME = ["PWR", "MODE", "+", "\u2212"];
PN_LED = [10, 96];
PN_LED_NAME = ["STATUS", "NET"];
PN_HOLE = [3, 103];
PN_XH = [70.6, 93.0];                       // J1 body on the back, pin row center (81.8, 7.5)
PN_SW = 13.0;                               // switch height incl. plunger above the PCB face
PN_LED_H = 7.0;                             // 2 x 5 x 7 mm flat-top LED
TB_CAP_D = 6.0;  TB_CAP_HOLE = 6.4;  TB_CAP_FL = 8.0;  TB_CAP_FT = 1.0;  TB_CAP_PROUD = 1.0;
PN_DEPTH = TB_T + TB_CAP_FT + PN_SW;        // outer face -> PCB face (16.4 mm)
PN_S = 25.5;                                // row center, along the slope from the bottom front edge
function pnx(px) = px - PN_W / 2;           // panel x -> box x

/* ---------------- brain (hardware/brain), parts DOWN ---------------- */
BR_KX = 64;  BR_KY = 58;
BR_X0 = 50.5;  BR_Y0 = TB_W - TB_T - 1.9;  // KiCad (0,0) corner -> box (BR_X0, BR_Y0); box = (X0 - kx, Y0 - ky)
BR_PCB1 = TB_ZT - 2.6;                     // PCB back (up), 2.6 mm under the lid
BR_PCB0 = BR_PCB1 - 1.6;                   // component face (down)
BR_HOLES = [[3.6, 3.6], [60.4, 3.6], [60.4, 54.4], [3.6, 25.0]];
function bp(k) = [BR_X0 - k[0], BR_Y0 - k[1]];
BR_ENV = 12.5;                             // design envelope below the PCB (10 x 12.5 can class); real tallest: XH 9.8 + plug

/* ---------------- power parts ---------------- */
TB_PX = -36;  TB_PZ = 36;                  // XT60E-M in the back face
XT_CUT = [16.4, 8.8];  XT_PITCH = 20.5;  XT_FL = [27.1, 12.1];
FU = [-57, 40, 52, 20, 14];                // fuse holder: x0, y0, length, width, height (ATM inline, 16 AWG)

/* ---------------- colors ---------------- */
TBC_BODY = [0.16, 0.17, 0.19];
TBC_LID  = [0.22, 0.23, 0.25];
TBC_CAP  = [0.85, 0.85, 0.82];
TBC_PIPE = [0.85, 0.95, 1.0, 0.7];
TBC_AL   = [0.80, 0.81, 0.83];
TBC_TXT  = [0.92, 0.92, 0.90];

/* =====================================================================
   helpers
   ===================================================================== */
module tb_along(x0, x1) { translate([x0, 0, 0]) rotate([90, 0, 90]) linear_extrude(x1 - x0, convexity = 8) children(); }
module tb_prof(top) { polygon([[0, TB_Z0], [TB_W, TB_Z0], [TB_W, top], [tb_yf(top), top]]); }
// local frame on the outer sloped face: X = hood x, Y = up the slope, Z = outward normal; s = slope distance from the bottom edge
module tb_slope(x, s, d = 0) {
  c = cos(TB_SLOPE);  sn = sin(TB_SLOPE);
  multmatrix([[1, 0, 0, x], [0, sn, -c, s * sn - d * c], [0, c, sn, TB_Z0 + s * c + d * sn], [0, 0, 0, 1]]) children();
}
module tb_text(t, s, h = "center") { text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }

/* =====================================================================
   printed parts
   ===================================================================== */
module tb_body() {
  difference() {
    union() {
      difference() {
        tb_along(-TB_L / 2, TB_L / 2) tb_prof(TB_ZT);
        tb_along(-TB_L / 2 + TB_T, TB_L / 2 - TB_T) offset(delta = -TB_T) tb_prof(TB_ZT + 40);
      }
      // lid columns (merge into the walls)
      for (p = TB_LIDS) translate([p[0], p[1], TB_Z0]) cylinder(d = 7, h = TB_ZT - TB_Z0, $fn = 32);
      // beam bosses: top touches the beam bottom (12.7 mm above the floor bottom)
      for (p = TB_BB) translate([p[0], p[1], TB_Z0]) cylinder(d = 11, h = TB_BZ0 - TB_Z0, $fn = 40);
      // brain posts
      for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], TB_Z0]) cylinder(d = 7, h = BR_PCB0 - TB_Z0, $fn = 32);
      // panel posts (along the face normal, from the inner face to the PCB face)
      for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH) cylinder(d = 5, h = PN_DEPTH - TB_T + 0.5, $fn = 32);   // 5 mm OD, as the panel's standoffs
      // cable-hole collar
      translate([TB_HOLE[0], TB_HOLE[1], TB_Z0]) cylinder(d = TB_HOLE_D + 4, h = TB_T + 2, $fn = 48);
      // fuse holder cradle rails
      for (dy = [-1.2, FU[3] + 1.2]) translate([FU[0] + 6, FU[1] + dy - 1.2, TB_Z0]) cube([FU[2] - 12, 2.4, TB_T + 4]);
    }
    // beam notches in both end walls (open at the top; the lid closes them)
    for (sx = [-1, 1]) translate([sx > 0 ? TB_L / 2 - TB_T - 1 : -TB_L / 2 - 1, TB_BY0 - TB_CLR, TB_BZ0 - TB_CLR])
      cube([TB_T + 2, TB_BY1 - TB_BY0 + 2 * TB_CLR, 40]);
    // insert holes
    for (p = TB_LIDS) translate([p[0], p[1], TB_ZT - 6]) cylinder(d = 4.0, h = 7, $fn = 24);
    for (p = TB_BB) translate([p[0], p[1], TB_BZ0 - 8]) cylinder(d = 5.6, h = 9, $fn = 24);
    for (h = BR_HOLES) translate([bp(h)[0], bp(h)[1], BR_PCB0 - 6]) cylinder(d = 4.0, h = 7, $fn = 24);
    for (px = PN_HOLE) tb_slope(pnx(px), PN_S, -PN_DEPTH - 0.5) cylinder(d = 2.5, h = 8.5, $fn = 16);   // M3 self-tapping pilot
    // floor: cable hole
    translate([TB_HOLE[0], TB_HOLE[1], TB_Z0 - 1]) cylinder(d = TB_HOLE_D, h = TB_T + 4, $fn = 48);
    // front face: button holes, LED slots, legends (engraved 0.5 mm)
    for (b = PN_BTN) tb_slope(pnx(b), PN_S, 1) translate([0, 0, -TB_T - 2]) cylinder(d = TB_CAP_HOLE, h = TB_T + 3, $fn = 40);
    for (l = PN_LED) tb_slope(pnx(l), PN_S, 1) translate([-3.0, -1.5, -TB_T - 2]) cube([6.0, 3.0, TB_T + 3]);   // 6 x 3 mm LED window
    for (i = [0 : 3]) tb_slope(pnx(PN_BTN[i]), PN_S - 6.4, -0.5) linear_extrude(1) tb_text(PN_BTN_NAME[i], i < 2 ? 1.7 : 3.2);
    for (i = [0 : 1]) tb_slope(pnx(PN_LED[i]), PN_S - 5.4, -0.5) linear_extrude(1) tb_text(PN_LED_NAME[i], 2.0);
    // back face: XT60E-M cut-out + 2 x M2.5 holes
    translate([TB_PX - XT_CUT[0] / 2, TB_W - TB_T - 1, TB_PZ - XT_CUT[1] / 2]) cube([XT_CUT[0], TB_T + 2, XT_CUT[1]]);
    for (sx = [-1, 1]) translate([TB_PX + sx * XT_PITCH / 2, TB_W - TB_T - 1, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 2.7, h = TB_T + 2, $fn = 20);
    // shallow label above the input
    translate([TB_PX, TB_W + 0.01, TB_PZ + 8.6]) rotate([90, 0, 180]) translate([0, 0, 0]) linear_extrude(0.6) tb_text("12V IN", 3.2);
  }
}

module tb_lid() {
  difference() {
    tb_along(-TB_L / 2, TB_L / 2) polygon([[tb_yf(TB_ZT), TB_ZT], [TB_W, TB_ZT], [TB_W, TB_TOP], [tb_yf(TB_TOP), TB_TOP]]);
    for (p = TB_LIDS) translate([p[0], p[1], TB_ZT - 1]) {
      cylinder(d = 3.4, h = TB_LID + 2, $fn = 20);
      translate([0, 0, 1 + TB_LID - 1.7]) cylinder(d1 = 3.4, d2 = 6.6, h = 1.71, $fn = 24);
    }
    translate([0, TB_W * 0.62, TB_TOP - 0.5]) linear_extrude(1) tb_text("AQUALIGHT", 7);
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
    color([0.95, 0.95, 0.90]) translate([pnx(PN_XH[0]), -2.4, -PN_T - 15]) cube([PN_XH[1] - PN_XH[0], 5.8, 15]);   // J1 XH 8 vertical + plug + bend (~15 mm)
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
module tb_antenna_zone() { a = bp([23, 0]); b = bp([41, 12]); color([0.2, 0.6, 1.0, 0.25]) translate([b[0], b[1], TB_Z0 + TB_T]) cube([a[0] - b[0], a[1] - b[1] - TB_T - 0.2, TB_TOP - TB_Z0 - TB_T]); }

module tb_xt60() {
  color([0.95, 0.80, 0.15]) {
    translate([TB_PX - XT_FL[0] / 2, TB_W, TB_PZ - XT_FL[1] / 2]) cube([XT_FL[0], 2.0, XT_FL[1]]);           // flange outside
    translate([TB_PX - 7.8, TB_W - 16.7 + 2, TB_PZ - 4.1]) cube([15.6, 16.7 - 2, 8.2]);                      // body through the wall
  }
  color([0.8, 0.65, 0.2]) for (dx = [-3.6, 3.6]) translate([TB_PX + dx, TB_W - 22, TB_PZ]) rotate([-90, 0, 0]) cylinder(d = 4.5, h = 7.5, $fn = 16);   // solder cups
}
module tb_fuse() {
  color([0.85, 0.10, 0.10]) translate([FU[0], FU[1], TB_Z0 + TB_T]) {
    hull() for (x = [FU[3] / 2, FU[2] - FU[3] / 2]) translate([x, FU[3] / 2, 0]) cylinder(d = FU[3], h = FU[4], $fn = 32);
  }
  color([0.95, 0.80, 0.10]) translate([FU[0] + FU[2] / 2 - 9.5, FU[1] + FU[3] / 2 - 2.5, TB_Z0 + TB_T + FU[4]]) cube([19, 5, 1.5]);
}
module tb_wire(a, b, d = 2.5) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module tb_wpath(pts, d = 2.5) { for (i = [0 : len(pts) - 2]) tb_wire(pts[i], pts[i + 1], d); }
module tb_wiring() {
  zf = TB_Z0 + TB_T + 2.5;
  h = TB_HOLE;
  fa = [FU[0] - 3, FU[1] + FU[3] / 2, zf + 5];  fb = [FU[0] + FU[2] + 3, FU[1] + FU[3] / 2, zf + 5];
  // 12 V +: XT60 -> fuse -> down the hole; 12 V -: XT60 -> down the hole (16 AWG)
  color([0.85, 0.10, 0.10]) {
    tb_wpath([[TB_PX + 3.6, TB_W - 20, TB_PZ], [TB_PX + 3.6, TB_W - 30, zf + 3], [FU[0] - 3, 100, zf + 3], fa], 2.8);
    tb_wpath([fb, [h[0] + 2, FU[1] + 10, zf + 1], [h[0] + 2, h[1], zf], [h[0] + 2, h[1], TB_Z0 - 4]], 2.8);
  }
  color([0.10, 0.10, 0.10]) tb_wpath([[TB_PX - 3.6, TB_W - 20, TB_PZ], [TB_PX - 3.6, TB_W - 30, zf], [h[0] - 2, h[1] + 3, zf], [h[0] - 2, h[1], TB_Z0 - 4]], 2.8);
  // bus: hole -> brain J3 (6-wire XH)
  j3 = bp([60, 15.6]);
  color([0.95, 0.80, 0.20]) tb_wpath([[h[0], h[1] - 2, TB_Z0 - 4], [h[0], h[1] - 2, zf + 2], [j3[0], j3[1], zf + 6], [j3[0], j3[1], BR_PCB0 - 10]], 2.4);
  // panel: brain J5 -> under the beam -> panel J1 (8-wire XH)
  j5 = bp([41.5, 53.8]);
  pj = [pnx((PN_XH[0] + PN_XH[1]) / 2), 0];
  color([0.60, 0.40, 0.90]) tb_wpath([[j5[0], j5[1], BR_PCB0 - 10], [j5[0], j5[1], zf + 1], [pj[0], TB_BY0 - 8, zf + 1], [pj[0], 34, zf + 4], [pj[0], 33, 31]], 2.4);
}
module tb_screws() {   // box -> beam screw heads inside the beam
  color([0.30, 0.30, 0.32]) for (p = TB_BB) translate([p[0], p[1], TB_BZ0 + TB_TUBE_T]) cylinder(d = 7, h = 4, $fn = 20);
}

module tb_ghost() {   // beam segment + legs + plate for standalone views
  color([0.80, 0.81, 0.83]) difference() {
    translate([-TB_L / 2 - 30, TB_BY0, TB_BZ0]) cube([TB_L + 60, TB_BY1 - TB_BY0, TB_ZT - TB_BZ0]);
    translate([-TB_L / 2 - 31, TB_BY0 + TB_TUBE_T, TB_BZ0 + TB_TUBE_T]) cube([TB_L + 62, TB_BY1 - TB_BY0 - 2 * TB_TUBE_T, TB_ZT - TB_BZ0 - 2 * TB_TUBE_T]);
  }
  color([0.80, 0.81, 0.83, 0.6]) for (y = [0, TB_W - TB_LEG]) translate([-TB_L / 2 - 30, y, TB_Z0 - 3.175]) cube([TB_L + 60, TB_LEG, 3.175]);
  color([0.13, 0.13, 0.14, 0.6]) translate([-TB_L / 2 - 30, TB_LEG, TB_Z0 - 3.175 - 1.1]) cube([TB_L + 60, TB_W - 2 * TB_LEG, 2]);
}

// whole box, as fitted; ex = explode distance (0 = assembled), lid_alpha < 1 = see-through lid
module tb_assembled(ex = 0, lid_alpha = 1, parts = true) {
  color(TBC_BODY) tb_body();
  translate([0, -0.5 * ex, 0.3 * ex]) tb_caps_fitted();
  if (parts) {
    translate([0, -0.9 * ex, 0.5 * ex]) tb_panel();
    translate([0, 0, 1.6 * ex]) tb_brain();
    translate([0, 0.6 * ex, 0]) tb_xt60();
    translate([0, 0, 0.4 * ex]) tb_fuse();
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
  tb_label([0, TB_W + 12, z], 5, "TOP BOX - lid off, from above (front of the hood at the bottom)");
  tb_label([BR_X0 - 32, BR_Y0 - 30, z], 4, "BRAIN (parts down)", c = [1, 1, 1]);
  tb_label([bp([32, 3])[0], TB_W + 4, z], 3, "antenna end (plastic above, 20+ mm to metal)");
  tb_label([TB_PX, TB_W + 4, z], 3, "XT60E-M 12 V in");
  tb_label([FU[0] + FU[2] / 2, FU[1] + FU[3] + 4, z], 3, "ATM fuse holder", c = [1, 1, 1]);
  tb_label([0, -6, z], 3.2, "panel PCB rev D behind the 30 deg front face");
  tb_label([TB_HOLE[0] - 22, TB_HOLE[1], z], 3, "cable hole", "center", c = [1, 1, 1]);
  tb_label([0, TB_W / 2 + 10.5, z], 3, "beam runs through (box bolted to it, 2 x M4)", c = [1, 1, 1]);
}
else if (tb_view == "front") { if (tb_ghost) tb_ghost(); tb_assembled(0, 1, false); }
else if (tb_view == "body") tb_body();
else if (tb_view == "lid") translate([0, 0, TB_TOP]) rotate([180, 0, 0]) tb_lid();
else if (tb_view == "caps") {
  for (i = [0 : 3]) translate([i * 11, 0, 0]) tb_cap();
  for (i = [0 : 1]) translate([i * 10, 14, TB_PIPE_IN + TB_T]) rotate([180, 0, 0]) tb_pipe();
}
else if (tb_view == "print") {
  tb_body();
  translate([0, -20, TB_TOP]) rotate([180, 0, 0]) tb_lid();
}

echo(str("TOPBOX L=", TB_L, " W=", TB_W, " H=", TB_TOP - TB_Z0, "mm (floor ", TB_Z0 / TB_IN, " in -> top ", round(TB_TOP / TB_IN * 1000) / 1000, " in)",
         " SLOPE_SETBACK=", round(tb_yf(TB_TOP) * 10) / 10, " PANEL_S=", PN_S, " PANEL_DEPTH=", PN_DEPTH,
         " BTN_X=", [for (b = PN_BTN) pnx(b)], " LED_X=", [for (l = PN_LED) pnx(l)],
         " BRAIN_X=", [BR_X0 - BR_KX, BR_X0], " BRAIN_Y=", [BR_Y0 - BR_KY, BR_Y0], " BRAIN_PCB_Z=", BR_PCB0,
         " BRAIN_UNDER_CLEAR=", round((BR_PCB0 - BR_ENV - TB_Z0 - TB_T) * 10) / 10,
         " ANT_Y=", [bp([0, 12])[1], bp([0, 5.7])[1]], " ANT_Z_ABOVE_LEG=", round((BR_PCB0 - TB_Z0) * 10) / 10,
         " J1_PLUG_TO_FLOOR=", round(((PN_S - 2.4) * cos(TB_SLOPE) - (PN_DEPTH + PN_T + 15) * sin(TB_SLOPE) - TB_T) * 10) / 10, " HOLE=", TB_HOLE, " PIPE_IN=", TB_PIPE_IN));
