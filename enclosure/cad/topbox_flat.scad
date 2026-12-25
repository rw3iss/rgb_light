// =====================================================================
//  AquaLight FLAT control module (hood without a top beam): OpenSCAD model
//  Units: mm. Module frame: x along the hood (0 = hood center), y from the
//  hood's front face (0) to the back face (152.4), z from the window bottom.
//
//  One low printed module on the plate, in the open center bay between ribs:
//    lid    30 deg front and back slopes, 60 deg sides, flat top at the rib
//           top (1.375 in); elliptical nose at each end, cut off at the L
//           outer face; rounded lip and crest. The front slope is the I/O
//           face: PWR, MODE, (STATUS / NET LEDs), +, - on an equal 9 mm pitch.
//    base   1/8 in skirt on the front and back L top legs, walls on the
//           plate between them, 1.2 mm floor on the plate, 4 board posts,
//           cable bushing into the plate hole.
//    board  AquaLight Control rev A (brain + panel in one, parts UP), 0.8 mm
//           over the front L leg (insulation tape), tact switches under the
//           face, LEDs under the light pipes, U.FL antenna on the lid.
//  Base: one piece, floor down: plate floor + 1.2 mm floor over the back L leg
//  (step wall between them) + floor wings over the front L leg beside the
//  board (open under the board: it is 0.8 mm over the leg). Fixing: 4 columns.
//  Front (x = +-34, y = 40, between the strip lanes): M3 x 6 flat head from
//  under the plate, countersunk flush in the plate (plate only). Back (x = +-20, y = 112.75, on the back driver
//  holes): the driver's back M3 x 14 screws come up through the driver cover,
//  the driver and the plate (3.4 mm) into them, so one screw holds the cover,
//  the driver and the base. An M3 flat head from the top into each top insert
//  holds the lid. No bolt through
//  the L legs for the module (the center edge bolts are plain flush flat heads).
//  Lid: everything above the flat seam plane (prints on it, no support).
//  12 V lead: centered, straight back, on the back floor, in a smooth cowl
//  split at the seam (base: the low part, lid: the rest; they clamp the lead).
//
//  Views (-D 'tf_view="..."'): assembly see exploded inside face section
//    lid base caps print (STL print orientations)   none (when included)
// =====================================================================

tf_view  = "assembly";
tf_ghost = true;          // draw the hood around the module (L legs, plate)
part     = "all";
module tf_S(n) { if (part == "all" || part == n) children(); }

/* ---------------- hood references ---------------- */
TF_IN  = 25.4;
TF_W   = 6.0 * TF_IN;          // hood width
TF_LEG = 0.75 * TF_IN;         // L top leg width
TF_ZL  = 0.875 * TF_IN;        // L top (22.225)
TF_ZLU = 0.75 * TF_IN;         // L top-leg underside
TF_ZP  = TF_ZLU - 1.1;         // plate top (17.95)
TF_ZPU = TF_ZP - 2.0;          // plate underside
TF_EB  = 0.40 * TF_IN;         // edge-bolt line from the outer faces
TF_RIBTOP = TF_ZL + TF_IN / 2; // rib top (34.925)

/* ---------------- body ---------------- */
TF_ZF   = TF_ZL + TF_IN / 8;   // slope foot: 1/8 in over the L top (25.4)
TF_ZT   = TF_RIBTOP;           // flat top = rib top
TF_SL   = 30;                  // front / back slope, deg from horizontal
TF_SS   = 60;                  // side slope
TF_RUN  = (TF_ZT - TF_ZF) / tan(TF_SL);    // 16.45
TF_RUNS = (TF_ZT - TF_ZF) / tan(TF_SS);    // 5.48
TF_K    = TF_RUNS / TF_RUN;                // side inset per front inset (1/3)
TF_MX   = 47;                  // half-length at the foot
TF_CRX  = 22;  TF_CRY = 40;   // plan corners: superellipse semi-axes at the foot (x, y); the flat front / back stays +-25 mm at every height
TF_SE   = 2.6;                 // superellipse exponent (> 2: zero curvature where the corner meets the flat front and the straight side: no crease)
TF_NQ   = 48;                  // points per plan corner
TF_T    = 2.0;                 // lid wall (normal)
TF_TB   = 2.0;                 // base walls
// profile blends: quintic Bezier, 3 control points on each straight (curvature 0 at both ends: no visible edge).
// Distances along each straight from its corner; front and sides use the same z at each control point, so
// every slab of the hull is level.
TF_LIPV = [1.2, 0.75, 0.3];    // lip: up the vertical skirt (below the foot corner)
TF_LIPS = [0.5, 1.4, 2.6];     // lip: up the slope (front: along the 30 deg face; the I/O face is flat above s = 2.6)
TF_CRS  = [3.6, 2.2, 0.8];     // crest: down the front slope from the top corner (the I/O face is flat below s = 15.45)
TF_CRT  = [1.6, 5.0, 9.0];     // crest: along the top from the front / back corner (long: a soft roll onto the top)
TF_CRTS = [0.7, 2.0, 3.6];     // crest: along the top from the side corner (the front lid screws at x = +-34 stay on the flat top)
TF_NLIP = 24;  TF_NCR = 40;    // samples per blend
TF_SEAM = 23.9;                // lid / base seam
TF_LIP  = [1.2, 1.6, 0.6];     // base alignment lip inside the lid side walls (between the L legs): thickness, height over the seam, gap
TF_FL   = 1.2;                 // floor on the plate
TF_FLT  = TF_ZP + TF_FL;       // floor top (19.15)

/* ---------------- bolts, board, cables ---------------- */
TF_COL   = [[-34, 40], [-20, 112.75], [34, 40], [20, 112.75]];   // base columns. Front: between the strip lanes, outside the driver cover. Back: ON the back driver holes (driver rev E bx 100.75, by 3 / 43): the driver screw goes up into them
TF_COL_D = 7;                  // column diameter
TF_INS   = [4.0, 4.5];         // M3 x 4 heat-set insert: hole diameter, depth (one at each end of a column)
TF_LSCR  = 6;                  // lid screws: M3 x 6 flat head (countersunk in the 2 mm top)
TF_BSCR  = 6;                  // front base screws: M3 x 6 flat head from under the plate, countersunk flush in the plate (plate only)
TF_PCB0 = 23.0;  TF_PCB1 = TF_PCB0 + 1.6;   // board (parts up), 0.8 mm over the front L leg
// board (KiCad coords, mm: origin top-left, y = 0 front edge), parts UP, front edge toward the user: the KiCad view
// turned 180 deg -> module: x = 28 - bx (the user's left is high board x), y = by + 4
TF_BW = 56;  TF_BD = 76;  TF_BY0 = 4;
function tf_b(p) = [TF_BW / 2 - p[0], p[1] + TF_BY0];
TF_BOUT = [[6, 0], [50, 0], [50, 12.5], [56, 18.5], [56, 76], [0, 76], [0, 18.5], [6, 12.5]];
TF_BHOLE = [[4, 24], [52, 24], [4, 72], [52, 72]];     // M3, posts with heat-set inserts
TF_POST = 6.5;
TF_HOLE = [0, TF_W - TF_LEG - 0.375 * TF_IN / 2 - 0.4];    // plate cable hole (3/8 in), centered: over the driver rev E back notch (same as the rib hood)
TF_HOLE_D = 0.375 * TF_IN;
TF_LFL   = 1.2;                                // floors over the L legs (back: full; front: beside the board)
TF_LFT   = TF_ZL + TF_LFL;                     // L floor top (23.4)
TF_LEADZ = TF_LFT + 3.2;  TF_LEAD_D = 6.0;    // 12 V lead (~6 mm OD): straight back, center 26.6 mm, 0.2 mm over the back floor; the flat seam splits the cowl: lid + base clamp the lead
TF_LEADY = TF_W;                               // exit at the back face
TF_COWL = [8.0, 9.0, 5.0];                     // cowl around the entry: semi-axes (x, y, z) of the blend, centered 9 mm in from the back face
TF_COWL_OUT = 1.2;                             // the cowl ends 1.2 mm behind the back face (exit ring d = lead + 3.6)
TF_ANT = [[-20, 97], [20, 107]];                               // FPC antenna on the lid underside (plan rectangle)

/* ---------------- I/O face: x across, s up the slope from the lip edge ---------------- */
TF_P    = 9.0;                                    // equal pitch: PWR, MODE, LEDs, +, -
TF_BSIDE = 3.0;                                   // caps: regular hexagons, point up / down
TF_BTN  = [[-2 * TF_P, 9.5], [-TF_P, 11.0], [TF_P, 11.0], [2 * TF_P, 9.5]];     // POWER, MODE, UP (+), DOWN (-): 3 mm lower than rev 1 (PWR / - switch gap 0.3 mm: the lowest)
TF_BTN_NAME = ["PWR", "MODE", "+", "\u2212"];
TF_LED  = [[0, 12.0], [0, 7.1]];                   // STATUS (top), NET (below): NET 1.9 mm lower, its label baseline on the PWR / - label baseline
TF_LED_NAME = ["STATUS", "NET"];
TF_LW = 3.6;  TF_LH = 1.3;  TF_LP = 0.75;         // LED windows (flat, pointed left / right)
TF_RND = 0.8;                                     // corner round on caps and windows
TF_SW_H = 1.5;                                    // TS-1187A switch height (plunger top over the PCB)
TF_CAP_UP = 0.5;                                  // cap top over the face (switch travel 0.25 + 0.25)
TF_CAP_CL = 0.12;                                 // cap / hole clearance per side: tight, no wobble (resin; FDM: 0.15-0.2)
TF_CAP_R  = 0.4;                                  // round on the cap top edge
TF_CAP_FL = 1.2;  TF_CAP_FT = 0.7;                // cap flange: tabs on the 2 vertical sides only (width, thickness): no tab up / down the slope, so the caps go lower
TF_LED_TOP = TF_PCB1 + 0.7;                       // 0603 LED top
function tf_fy(s) = s * cos(TF_SL);
function tf_fz(s) = TF_ZF + s * sin(TF_SL);
function tf_face_z(y) = TF_ZF + y * tan(TF_SL);   // front slope plane (outer)
function tf_in_z(y) = tf_face_z(y) - TF_T / cos(TF_SL);   // front slope plane (inner)

/* ---------------- colors ---------------- */
TFC_BODY = [0.15, 0.16, 0.18];
TFC_BASE = [0.22, 0.23, 0.25];
TFC_CAP  = [0.08, 0.08, 0.09];
TFC_PIPE = [0.85, 0.95, 1.0, 0.75];
TFC_TEXT = [0.92, 0.92, 0.90];
TFC_PCB  = [0.08, 0.36, 0.17];
TFC_AL   = [0.80, 0.81, 0.83];

/* =====================================================================
   plan outlines
   ===================================================================== */
// footprint inset by ax (sides) and by (front / back)
// footprint inset by ax (sides) and by (front / back): flat front and back, straight sides, superellipse corners
function tf_q(cx, cy, rx, ry, sx, sy, t0, t1) = [for (i = [0 : TF_NQ]) let(t = t0 + (t1 - t0) * i / TF_NQ, c = cos(t), q = sin(t))
                                                  [cx + sx * rx * pow(abs(c), 2 / TF_SE), cy + sy * ry * pow(abs(q), 2 / TF_SE)]];
function tf_fp_pts(ax, by) = let(mx = TF_MX - ax, rx = max(1, TF_CRX - ax), ry = max(1, TF_CRY - by), cx = mx - rx, yf = by + ry, yb = TF_W - by - ry)
  concat(tf_q(cx, yf, rx, ry, 1, -1, 90, 0), tf_q(cx, yb, rx, ry, 1, 1, 0, 90), tf_q(-cx, yb, rx, ry, -1, 1, 90, 0), tf_q(-cx, yf, rx, ry, -1, -1, 0, 90));
module tf_fp(ax, by) { polygon(tf_fp_pts(ax, by)); }
module tf_slab(ax, by, z) { translate([0, 0, z]) linear_extrude(0.01) tf_fp(ax, by); }

// outer profile (front direction): [by, z] from the seam up; sides use ax = by * TF_K
function tf_bz(P, t) = let(u = 1 - t) P[0] * pow(u, 5) + P[1] * 5 * pow(u, 4) * t + P[2] * 10 * pow(u, 3) * t * t
                                    + P[3] * 10 * u * u * pow(t, 3) + P[4] * 5 * u * pow(t, 4) + P[5] * pow(t, 5);
// control points [by (front inset), ax (side inset), z]
TF_LIPP = concat([for (v = TF_LIPV) [0, 0, TF_ZF - v]], [for (g = TF_LIPS) [g * cos(TF_SL), g * sin(TF_SL) / tan(TF_SS), TF_ZF + g * sin(TF_SL)]]);
TF_CRP  = concat([for (d = TF_CRS) [TF_RUN - d * cos(TF_SL), TF_RUNS - d * sin(TF_SL) / tan(TF_SS), TF_ZT - d * sin(TF_SL)]],
                 [for (k = [0 : 2]) [TF_RUN + TF_CRT[k], TF_RUNS + TF_CRTS[k], TF_ZT]]);
TF_PROF = concat([[0, 0, TF_SEAM]], [for (i = [0 : TF_NLIP]) tf_bz(TF_LIPP, i / TF_NLIP)], [for (i = [0 : TF_NCR]) tf_bz(TF_CRP, i / TF_NCR)]);
module tf_outer() { hull() for (p = TF_PROF) tf_slab(p[1], p[0], p[2]); }
// inner surface: the outer profile offset TF_T along its normal (front and sides separately), same plan family
function tf_tan(i, j) = let(n = len(TF_PROF), a = TF_PROF[max(0, i - 1)], b = TF_PROF[min(n - 1, i + 1)], dh = b[j] - a[j], dz = b[2] - a[2], l = max(1e-6, norm([dh, dz]))) [dh / l, dz / l];
function tf_inpt(i) = let(p = TF_PROF[i], tf = tf_tan(i, 0), ts = tf_tan(i, 1),
                          zf = p[2] - TF_T * tf[0], zs = p[2] - TF_T * ts[0],
                          bf = p[0] + TF_T * tf[1], as = p[1] + TF_T * ts[1] + (abs(ts[1]) > 1e-3 ? (zf - zs) * ts[0] / ts[1] : 0))
                     [bf, max(TF_T, as), zf];
TF_INPROF = [for (i = [0 : len(TF_PROF) - 1]) tf_inpt(i)];
module tf_inner() {
  hull() {
    tf_slab(TF_T, TF_T, TF_SEAM - 1);
    for (q = TF_INPROF) tf_slab(q[1], q[0], q[2] - 0.01);
  }
}

/* =====================================================================
   face helpers
   ===================================================================== */
module tf_hexv(rr = 0) {   // cap shape in face coords (x, s): regular hexagon, point up / down, rounded corners
  w = TF_BSIDE * sqrt(3);  h = 2 * TF_BSIDE;
  offset(r = TF_RND + rr) offset(delta = -TF_RND)
    polygon([[0, -h / 2], [w / 2, -h / 4], [w / 2, h / 4], [0, h / 2], [-w / 2, h / 4], [-w / 2, -h / 4]]);
}
module tf_hexh(rr = 0) {   // LED window in face coords
  offset(r = min(TF_RND, 0.3) + rr) offset(delta = -min(TF_RND, 0.3))
    polygon([[-TF_LW / 2, 0], [-TF_LW / 2 + TF_LP, -TF_LH / 2], [TF_LW / 2 - TF_LP, -TF_LH / 2], [TF_LW / 2, 0], [TF_LW / 2 - TF_LP, TF_LH / 2], [-TF_LW / 2 + TF_LP, TF_LH / 2]]);
}
module tf_plan(s) { translate([0, tf_fy(s)]) scale([1, cos(TF_SL)]) translate([0, -s]) children(); }   // face (x, s) shape -> plan, centered at s
module tf_on_face(x, s, dz = 0) {   // children in face coords (2D/3D, z = out of the face) at face point (x, s)
  translate([x, tf_fy(s), tf_fz(s)]) rotate([TF_SL, 0, 0]) translate([0, 0, dz]) children();
}
// cap cut plane: everything under z = face + up (parallel to the face)
module tf_under_face(up) { translate([0, 0, TF_ZF + up / cos(TF_SL)]) rotate([TF_SL, 0, 0]) translate([-60, -10, -40]) cube([120, 60, 40]); }

/* =====================================================================
   lid
   ===================================================================== */
module tf_lid() {
  difference() {
    union() {
      difference() { tf_outer(); tf_inner(); translate([-100, -1, TF_SEAM - 20]) cube([200, TF_W + 2, 20]); }
      intersection() { tf_cowl(); translate([-50, 0, TF_SEAM]) cube([100, TF_W + 10, 30]); }   // cowl: upper part (above the seam)
    }
    for (c = TF_COL) translate([c[0], c[1], TF_ZT - TF_T - 1]) {         // lid screws: M3 flat heads, flush
      cylinder(d = 3.4, h = 5, $fn = 24);
      translate([0, 0, 1 + TF_T - 1.75]) cylinder(d1 = 3.4, d2 = 6.4, h = 1.76, $fn = 32);
    }
    for (i = [0 : 3]) translate([TF_BTN[i][0], 0, 0]) linear_extrude(TF_ZT + 5) tf_plan(TF_BTN[i][1]) translate([0, TF_BTN[i][1]]) tf_hexv(TF_CAP_CL);
    for (l = TF_LED) translate([l[0], 0, 0]) linear_extrude(TF_ZT + 5) tf_plan(l[1]) translate([0, l[1]]) tf_hexh(0.1);
    tf_lead_axis() translate([0, 0, -10]) cylinder(d = TF_LEAD_D, h = 30, $fn = 32);
    tf_labels(0.45);
  }
}
module tf_lead_axis() {   // z axis along the lead, origin at the back face, pointing in (forward, level)
  translate([0, TF_LEADY, TF_LEADZ]) rotate([90, 0, 0]) children();
}
module tf_cowl() {   // smooth blend from the rear slope to a ring around the lead, 1.2 mm behind the back face
  intersection() {
    hull() {
      translate([0, TF_W - TF_COWL[1], TF_LEADZ]) scale(TF_COWL) sphere(r = 1, $fn = 64);
      translate([0, TF_W + TF_COWL_OUT - 1.0, TF_LEADZ]) scale([(TF_LEAD_D + 3.6) / 2, 1.0, (TF_LEAD_D + 3.6) / 2]) sphere(r = 1, $fn = 64);   // rounded end ring
    }
    translate([-50, TF_W - 30, TF_ZL]) cube([100, 30 + TF_COWL_OUT, 30]);
  }
}
module tf_label_shapes() {
  for (i = [0 : 3]) translate([TF_BTN[i][0], TF_BTN[i][1] - TF_BSIDE - (i == 2 || i == 3 ? 1.75 : 1.55)])
    text(TF_BTN_NAME[i], size = len(TF_BTN_NAME[i]) == 1 ? 2.4 : 1.35, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
  translate([0, TF_LED[0][1] + 2.25]) text(TF_LED_NAME[0], size = 1.05, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
  translate([0, TF_LED[1][1] - 2.25]) text(TF_LED_NAME[1], size = 1.05, font = "Liberation Sans:style=Bold", halign = "center", valign = "center");
}
module tf_labels(d) {   // engraved d deep into the face (2D face coords: x, s)
  translate([0, 0, TF_ZF]) rotate([TF_SL, 0, 0]) translate([0, 0, -d]) linear_extrude(d + 1) tf_label_shapes();
}
module tf_label_fill() { color(TFC_TEXT) translate([0, 0, TF_ZF]) rotate([TF_SL, 0, 0]) translate([0, 0, -0.45]) linear_extrude(0.38) tf_label_shapes(); }

/* =====================================================================
   base
   ===================================================================== */
TF_STEP = 1.3;   // step wall from the plate floor up to an L floor (at the L top-leg inner edge)
module tf_lfloors() {   // floors over the L legs, each with a step wall down to the plate floor
  intersection() {
    translate([0, 0, TF_ZP - 1]) linear_extrude(TF_SEAM - TF_ZP + 2) tf_fp(0, 0);
    union() {
      translate([-100, TF_W - TF_LEG - 0.3 - TF_STEP, TF_ZL]) cube([200, TF_LEG + 0.3 + TF_STEP + 1, TF_LFL]);                 // back: full floor
      translate([-100, TF_W - TF_LEG - 0.3 - TF_STEP, TF_ZP]) cube([200, TF_STEP, TF_ZL - TF_ZP]);                            // back step wall
      difference() {                                                                                                         // front: beside the board only
        union() {
          translate([-100, -1, TF_ZL]) cube([200, TF_LEG + 1.3 + TF_STEP, TF_LFL]);
          translate([-100, TF_LEG + 0.3, TF_ZP]) cube([200, TF_STEP, TF_ZL - TF_ZP]);
        }
        translate([0, 0, TF_ZP - 1]) linear_extrude(10) offset(r = 0.6) polygon([for (q = TF_BOUT) tf_b(q)]);
      }
    }
  }
}
module tf_base() {
  difference() {
    union() {
      difference() {   // skirt: on the L legs (front, back) and on the plate (sides)
        union() {
          translate([0, 0, TF_ZP]) linear_extrude(TF_SEAM - TF_ZP) intersection() { tf_fp(0, 0); translate([-100, TF_LEG]) square([200, TF_W - 2 * TF_LEG]); }
          translate([0, 0, TF_ZL]) linear_extrude(TF_SEAM - TF_ZL) tf_fp(0, 0);
        }
        translate([0, 0, TF_ZP - 1]) linear_extrude(TF_SEAM + 2 - TF_ZP) tf_fp(TF_T + TF_LIP[2] + TF_LIP[0], TF_TB);   // side walls carry the lip
      }
      translate([0, 0, TF_ZP]) linear_extrude(TF_FL) intersection() { tf_fp(1, 1); translate([-100, TF_LEG + 0.3]) square([200, TF_W - 2 * TF_LEG - 0.6]); }   // floor
      translate([0, 0, TF_SEAM - 0.01]) linear_extrude(TF_LIP[1]) intersection() {   // alignment lip: side walls only (the front / back walls lean in at once)
        difference() { tf_fp(TF_T + TF_LIP[2], TF_T + TF_LIP[2]); tf_fp(TF_T + TF_LIP[2] + TF_LIP[0], TF_T + TF_LIP[2] + TF_LIP[0]); }
        translate([-100, TF_LEG + 4]) square([200, TF_W - 2 * TF_LEG - 8]);
      }
      for (c = TF_COL) translate([c[0], c[1], TF_ZP]) cylinder(d = TF_COL_D, h = TF_ZT - TF_T - TF_ZP, $fn = 40);   // columns: plate -> lid underside
      for (h = TF_BHOLE) { p = tf_b(h); translate([p[0], p[1], TF_ZP]) cylinder(d = TF_POST, h = TF_PCB0 - TF_ZP, $fn = 32); }   // board posts
      translate([TF_HOLE[0], TF_HOLE[1], TF_ZPU + 0.2]) cylinder(d = TF_HOLE_D - 0.4, h = TF_FLT + 2.5 - TF_ZPU - 0.2, $fn = 40);   // bushing into the plate hole
      intersection() { tf_cowl(); translate([-50, 0, TF_ZL]) cube([100, TF_W + 10, TF_SEAM - TF_ZL]); }   // cowl: lower part (on the back floor)
      tf_lfloors();
    }
    for (c = TF_COL) translate([c[0], c[1], 0]) {
      translate([0, 0, TF_ZP - 1]) cylinder(d = TF_INS[0], h = TF_INS[1] + 1, $fn = 24);                  // bottom insert (base screw from below)
      translate([0, 0, TF_ZT - TF_T - TF_INS[1] - 1]) cylinder(d = TF_INS[0], h = TF_INS[1] + 2, $fn = 24); // top insert (lid screw)
    }
    for (h = TF_BHOLE) { p = tf_b(h); translate([p[0], p[1], TF_PCB0 - 4.5]) cylinder(d = 4.0, h = 5, $fn = 24); }   // M3 x 4 heat-set inserts
    translate([TF_HOLE[0], TF_HOLE[1], TF_ZPU - 1]) cylinder(d = 7.0, h = 10, $fn = 32);
    tf_lead_axis() translate([0, 0, -10]) cylinder(d = TF_LEAD_D, h = 30, $fn = 32);   // lead (lower half of the clamp)
  }
}

/* =====================================================================
   caps, light pipes
   ===================================================================== */
module tf_cap(i) {   // in place
  x = TF_BTN[i][0];  s = TF_BTN[i][1];
  z0 = TF_PCB1 + TF_SW_H;
  translate([x, 0, 0]) union() {
    hull() {                                                                     // body, top edge rounded (TF_CAP_R)
      intersection() { translate([0, 0, z0]) linear_extrude(15) tf_plan(s) translate([0, s]) tf_hexv(); translate([-x, 0, 0]) tf_under_face(TF_CAP_UP - TF_CAP_R); }
      for (a = [0 : 10 : 90]) let(dz = TF_CAP_UP - TF_CAP_R + TF_CAP_R * sin(a))
        tf_on_face(0, s + dz * tan(TF_SL), dz) linear_extrude(0.01) offset(delta = -TF_CAP_R * (1 - cos(a))) tf_hexv();
    }
    translate([0, 0, z0]) linear_extrude(TF_CAP_FT) tf_plan(s) translate([0, s]) intersection() { tf_hexv(TF_CAP_FL); square([20, TF_BSIDE], center = true); }
  }
}
function tf_cap_fl_gap(i) = let(s = TF_BTN[i][1], ylo = tf_fy(s) - TF_BSIDE / 2 * cos(TF_SL)) tf_in_z(ylo) - (TF_PCB1 + TF_SW_H + TF_CAP_FT);
function tf_sw_gap(i) = tf_in_z(tf_fy(TF_BTN[i][1]) - 2.55) - (TF_PCB1 + TF_SW_H);   // switch body front-top edge under the lid
module tf_pipe(k) {   // in place: window prism from the LED to the face, flange under the lid
  s = TF_LED[k][1];  ylo = tf_fy(s) - (TF_LH / 2 + 0.6) * cos(TF_SL);
  zf = tf_in_z(ylo) - 0.25;
  intersection() {
    union() {
      translate([0, 0, TF_LED_TOP + 0.1]) linear_extrude(15) tf_plan(s) translate([0, s]) tf_hexh();
      translate([0, 0, TF_LED_TOP + 0.1]) linear_extrude(zf - TF_LED_TOP - 0.1) tf_plan(s) translate([0, s]) tf_hexh(0.6);
    }
    tf_under_face(0);
  }
}
module tf_caps_pipes() {
  color(TFC_CAP) for (i = [0 : 3]) tf_cap(i);
  color(TFC_PIPE) for (k = [0 : 1]) tf_pipe(k);
}

/* =====================================================================
   board (AquaLight Control rev A, parts up) + cables
   ===================================================================== */
// parts (board coords: x0, y0, x1, y1, height, color) -- outline boxes for the model; from hardware/control
TF_BPARTS = [   // hardware/control rev A (courtyards from the KiCad board)
  [43.45, 1.677, 48.55, 6.777, TF_SW_H, [0.85, 0.85, 0.85]], [34.45, 2.976, 39.55, 8.076, TF_SW_H, [0.85, 0.85, 0.85]],  // SW3 POWER, SW4 MODE
  [16.45, 2.976, 21.55, 8.076, TF_SW_H, [0.85, 0.85, 0.85]], [7.45, 1.677, 12.55, 6.777, TF_SW_H, [0.85, 0.85, 0.85]],   // SW5 UP, SW6 DOWN
  [27.2, 5.992, 28.8, 6.792, 0.7, [0.4, 1, 0.5]], [27.2, 1.749, 28.8, 2.549, 0.7, [0.4, 0.6, 1]],                         // D7 STATUS, D8 NET (1.9 mm lower on the face)
  [28.5, 52.1, 47.6, 66.6, 3.2, [0.75, 0.75, 0.78]],                                                                    // U3 ESP32-C3-WROOM-02U (U.FL)
  [8.55, 70.5, 25.95, 76.3, 6.1, [0.95, 0.95, 0.90]],                                                                   // J4 bus, side entry (opens back)
  [35.0, 68.9, 45.0, 76.6, 3.3, [0.70, 0.70, 0.72]],                                                                    // J2 USB-C
  [29.6, 28.4, 49.5, 42.1, 4.2, [0.12, 0.12, 0.14]],                                                                    // BT1 CR1220 holder
  [12.6, 30.0, 15.7, 33.7, 1.0, [0.12, 0.12, 0.14]], [16.3, 30.0, 20.4, 34.1, 3.0, [0.12, 0.12, 0.14]],                 // U1 buck, L1
  [22.9, 43.2, 31.2, 49.9, 1.8, [0.12, 0.12, 0.14]], [27.0, 19.0, 34.1, 24.1, 1.75, [0.12, 0.12, 0.14]],                // U2 LDO, U4 RTC
  [12.4, 23.0, 15.9, 28.5, 1.6, [0.5, 0.4, 0.2]],                                                                       // F1
  [36.5, 44.1, 43.6, 49.2, 1.5, [0.85, 0.85, 0.85]], [44.9, 44.1, 52.0, 49.2, 1.5, [0.85, 0.85, 0.85]]];                // SW1 RESET, SW2 BOOT
TF_UFL = [31.7, 64.0];         // U.FL connector (board coords)
module tf_board() {
  color(TFC_PCB) difference() {
    translate([0, 0, TF_PCB0]) linear_extrude(1.6) polygon([for (q = TF_BOUT) tf_b(q)]);
    for (h = TF_BHOLE) { p = tf_b(h); translate([p[0], p[1], TF_PCB0 - 1]) cylinder(d = 3.2, h = 4, $fn = 20); }
  }
  for (q = TF_BPARTS) { a = tf_b([q[0], q[1]]); b = tf_b([q[2], q[3]]);
    color(q[5]) translate([min(a[0], b[0]), min(a[1], b[1]), TF_PCB1]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), q[4]]); }
  color([0.75, 0.6, 0.2]) for (h = TF_BHOLE) { p = tf_b(h); translate([p[0], p[1], TF_PCB1]) cylinder(d = 5.5, h = 1.8, $fn = 20); }   // M3 x 6 pan heads
}
module tf_wire(a, b, d) { hull() { translate(a) sphere(d = d, $fn = 10); translate(b) sphere(d = d, $fn = 10); } }
module tf_wpath(pts, d) { for (i = [0 : len(pts) - 2]) tf_wire(pts[i], pts[i + 1], d); }
module tf_lead() {   // 12 V lead (2-core 16 AWG, ~6 mm): outside -> rear slope -> down the bushing to the driver
  p0 = [0, TF_LEADY, TF_LEADZ];
  pe = p0 + [0, -20, 0];                             // jacket ends past the cowl; 2 cores (2.4 mm) down the bushing
  color([0.10, 0.10, 0.10]) tf_wpath([[0, TF_W + 45, 8], [0, TF_W + 22, TF_LEADZ - 1], p0, pe], 6.0);
  for (k = [0, 1]) { c = [TF_HOLE[0] + (k == 0 ? -1.05 : 1.05), TF_HOLE[1] + 1.2];
    color(k == 0 ? [0.85, 0.12, 0.10] : [0.12, 0.12, 0.12])
      tf_wpath([pe + [k == 0 ? -1.4 : 1.4, 0, 0], [c[0], TF_W - TF_LEG - 3.2, TF_LEADZ - 0.5], [c[0], c[1], TF_FLT + 3], [c[0], c[1], TF_ZPU - 2]], 2.4); }
}
module tf_cables() {
  j4 = tf_b([17.25, 76.0]);  // bus cable from J4 (side entry, opens back) to the bushing
  color([0.95, 0.80, 0.20]) tf_wpath([[j4[0], j4[1] + 3, TF_PCB1 + 3], [j4[0], j4[1] + 14, TF_FLT + 2], [TF_HOLE[0] + 7, TF_HOLE[1] - 6, TF_FLT + 4.2], [TF_HOLE[0] + 1.4, TF_HOLE[1] - 1.4, TF_FLT + 4.2], [TF_HOLE[0] + 1.4, TF_HOLE[1] - 1.4, TF_ZPU - 2]], 2.6);
  u = tf_b(TF_UFL);          // U.FL antenna cable up to the FPC antenna on the lid
  color([0.25, 0.25, 0.28]) tf_wpath([[u[0], u[1], TF_PCB1 + 1.5], [u[0], u[1] + 8, TF_PCB1 + 5], [8, TF_ANT[0][1] + 2, TF_ZT - TF_T - 1.5], [4, (TF_ANT[0][1] + TF_ANT[1][1]) / 2, TF_ZT - TF_T - 0.5]], 1.1);
  color([0.90, 0.62, 0.20]) translate([TF_ANT[0][0], TF_ANT[0][1], TF_ZT - TF_T - 0.2]) cube([TF_ANT[1][0] - TF_ANT[0][0], TF_ANT[1][1] - TF_ANT[0][1], 0.2]);
}
module tf_screws() {   // M3 x 6 flat heads in the lid top (4); front columns: M3 x 6 pan heads + nylon washers under the plate (the back columns take the back driver screws: hood_rib.scad)
  color([0.08, 0.08, 0.09]) for (c = TF_COL) translate([c[0], c[1], 0]) {
    translate([0, 0, TF_ZT - 1.75]) cylinder(d1 = 3, d2 = 6, h = 1.75, $fn = 24);
    translate([0, 0, TF_ZT - TF_LSCR]) cylinder(d = 3, h = TF_LSCR - 1.75, $fn = 16);
    if (c[1] < TF_W / 2) {   // M3 x 6 flat head, countersunk flush in the plate underside (the wider driver cover passes under it)
      translate([0, 0, TF_ZPU]) cylinder(d1 = 6, d2 = 3, h = 1.7, $fn = 24);
      translate([0, 0, TF_ZPU]) cylinder(d = 3, h = TF_BSCR, $fn = 16);
    }
  }
}

/* =====================================================================
   assembly + ghost hood
   ===================================================================== */
module tf_ghost(len = 150) {
  color([0.80, 0.81, 0.83, 0.55]) for (y = [0, TF_W - TF_LEG]) translate([-len / 2, y, TF_ZLU]) cube([len, TF_LEG, TF_ZL - TF_ZLU]);
  color([0.80, 0.81, 0.83, 0.55]) for (y = [0, TF_W - 3.175]) translate([-len / 2, y, 3.175]) cube([len, 3.175, TF_ZL - 3.175]);
  color([0.13, 0.13, 0.14, 0.6]) translate([-len / 2, 3.43, TF_ZPU]) cube([len, TF_W - 6.86, 2]);
}
module tf_r() { if (tf_view != "none") render(convexity = 8) children(); else children(); }
module tf_assembled(ex = 0, lid_alpha = 1, inner = true) {
  tf_S("module_base") color(TFC_BASE) tf_r() tf_base();
  if (inner) {
    tf_S("control_pcb") translate([0, 0, 1.0 * ex]) tf_board();
    tf_S("lead_12v") tf_lead();
    tf_S("module_cables") tf_cables();
  }
  if (lid_alpha > 0) translate([0, 0, 3.0 * ex]) {
    tf_S("button_caps_pipes") translate([0, 0, -0.8 * ex]) tf_caps_pipes();
    tf_S("module_lid") { color([TFC_BODY[0], TFC_BODY[1], TFC_BODY[2], lid_alpha]) tf_r() tf_lid(); if (lid_alpha == 1) tf_label_fill(); }
    tf_S("module_screws") translate([0, 0, 0.6 * ex]) tf_screws();
  }
}

/* =====================================================================
   print orientations
   ===================================================================== */
module tf_lid_print() { translate([0, 0, -TF_SEAM]) tf_lid(); }               // right side up on the seam; tree supports inside only
module tf_base_print() { translate([0, 0, -TF_ZP]) tf_base(); }                // floor down
module tf_caps_print() {
  for (i = [0 : 3]) translate([i * 9 - 13.5, -tf_fy(TF_BTN[i][1]), -(TF_PCB1 + TF_SW_H)]) translate([-TF_BTN[i][0], 0, 0]) tf_cap(i);
  for (k = [0 : 1]) translate([k * 9 - 4.5, 14 - tf_fy(TF_LED[k][1]), -(TF_LED_TOP + 0.1)]) tf_pipe(k);
}

/* =====================================================================
   view dispatcher (hood_rib.scad sets tf_view = "none")
   ===================================================================== */
module tf_t(p, s, t, h = "center", c = [0.1, 0.1, 0.12]) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = "Liberation Sans:style=Bold", halign = h, valign = "center"); }
if (tf_view == "assembly") { if (tf_ghost) tf_ghost(); tf_assembled(); }
else if (tf_view == "see") { if (tf_ghost) tf_ghost(); tf_assembled(0, 0.3); }
else if (tf_view == "exploded") { if (tf_ghost) tf_ghost(); tf_assembled(14); }
else if (tf_view == "inside") {
  if (tf_ghost) tf_ghost(); tf_assembled(0, 0); tf_caps_pipes();
  z = TF_ZT + 4;
  tf_t([0, TF_W + 12, z], 4.0, "FLAT CONTROL MODULE - lid off, from above (front at the bottom)");
  tf_t([0, 45, z], 3.0, "CONTROL rev A (parts up)", c = [1, 1, 1]);
  tf_t([0, 105, z], 2.6, "FPC antenna (on the lid)");
  tf_t([4, TF_W + 4, z], 2.6, "12 V lead", "left");
  tf_t([TF_HOLE[0] - 6, TF_HOLE[1], z], 2.4, "plate cable hole", "right");
}
else if (tf_view == "face") { tf_assembled(0, 1, true); }
else if (tf_view == "section") { intersection() { union() { if (tf_ghost) tf_ghost(); tf_assembled(); } translate([-100, -10, -10]) cube([100 + 0.01, TF_W + 20, 80]); } }
else if (tf_view == "lid") tf_lid_print();
else if (tf_view == "base") tf_base_print();
else if (tf_view == "caps") tf_caps_print();
else if (tf_view == "print") { tf_base_print(); translate([0, 175, 0]) tf_lid_print(); translate([0, -20, 0]) tf_caps_print(); }

function tf_r1(v) = round(v * 10) / 10;
echo(str("FLATMODULE foot=", tf_r1(2 * TF_MX), "x", TF_W, " top=", tf_r1(2 * (TF_MX - TF_RUNS - TF_CRTS[2])), "x", tf_r1(TF_W - 2 * (TF_RUN + TF_CRT[2])), " z: foot=", TF_ZF, " top=", TF_ZT,
         " RUN=", tf_r1(TF_RUN), " RUNS=", tf_r1(TF_RUNS), " board=", [TF_PCB0, TF_PCB1], " LEAD_Y=", tf_r1(TF_LEADY),
         " cap_flange_gap=", [for (i = [0 : 3]) tf_r1(tf_cap_fl_gap(i))], " switch_gap=", [for (i = [0 : 3]) tf_r1(tf_sw_gap(i))], " inner_over_board_front=", tf_r1(tf_in_z(TF_BY0) - TF_PCB1),
         " columns=", TF_COL, " lead_z=", tf_r1(TF_LEADZ), " lead_over_floor=", tf_r1(TF_LEADZ - TF_LEAD_D / 2 - TF_LFT), " lid_screw_engage=", tf_r1(TF_LSCR - TF_T), " base_screw_engage=", tf_r1(TF_BSCR - 2.0), " ant_over_plate=", tf_r1(TF_ZT - TF_T - TF_ZP)));
