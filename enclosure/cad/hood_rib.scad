// =====================================================================
//  AquaLight RIB-FRAME hood: parametric OpenSCAD model
//  Units: millimeters internally; user inputs are in inches.
//
//  Section, front -> back (heights from the window bottom):
//    window   1/8 in clear acrylic, full 6 in x L, under every L bottom edge
//    side L   3/4 x 3/4 x 1/8 in, L - 1/4 in long, vertical leg outside,
//             top leg inward at the top (0.125 - 0.875 in)
//    plate    2 mm aluminum, 5.73 in wide, inside the L legs, pressed up
//             under both top legs with 3M VHB 5952 (1.1 mm) + M4 bolts
//    strips   4 x 10 mm on the plate underside, 1.4375 in pitch, half a
//             pitch from each wall
//    ribs     4 x 1/2 in square tube, full 6 in, ON the L top legs, ends
//             mitered 45 deg from the outer top corner of the L; end ribs
//             1/8 in in from the end face (on the cap tab, behind the cap leg)
//    beam     1/2 in square tube lengthwise on the MIDDLE ribs only (outer face
//             to outer face; top 1.875 in): eye bolts + module clamp
//    caps     3/4 x 3/4 x 1/8 in L, 6.0 in, top leg notched 3/4 in at each
//             end; the tab sits under the end rib, over the plate
//  Edge bolts: one row per side, lined up with the ribs (end ribs, middle
//  ribs), one at the hood center (bridges the gap), then fill so no gap
//  > 8 in. At a rib: M4 button head inside the mitered rib end, down through
//  the rib bottom wall + L top leg + VHB + plate; elsewhere: M4 flat head
//  through the L top leg. Both into an M4 x 12 hex F-F standoff; M4 button
//  head + nylon washer up through a 6 mm hole in the window into the same
//  standoff: the window comes off alone. Electronics: driver under the
//  plate in the LED-free center gap, hidden by a printed driver cover
//  (4 x M3 through the cover + board into tapped plate holes); brain + panel + fuse + 12 V input in the printed control module
//  on the plate (topbox.scad).
//
//  Views (-D 'view="..."'):
//    assembled exploded breakout section center endcap top bottom elec
//    cutsheet (2D, dimensioned SVG)  cutparts / cuttext (SVG layers)
//    cutdxf   (2D outlines only, DXF)   drvcover (driver cover STL, print orientation)
//    ribcap   (rib-end cap STL, print orientation; print 8)   ribcapd (rib-end cap close-up)
// =====================================================================

include <topbox.scad>
include <topbox_flat.scad>

/* ---------------- user parameters ---------------- */
L_in        = 48;      // overall length, outer end-cap face to outer end-cap face (any length >= 12 in; 1/16 in steps, e.g. 46.375)
gap_in      = 2.75;    // LED-free center gap (driver + its cover with the PH strip plugs), at least
min_end_in  = 0.75;    // strip end to the outer end face, at least
max_end_in  = 2.0;     // more than this at the ends: the strips move out (the center gap gets wider)
plate_black = true;    // plate top painted flat black (thermal, see README)
view        = "assembled";
flat        = false;   // true: FLAT design (hood_flat.scad): 4 ribs at equal pitch, no top beam, low control module (topbox_flat.scad)
show_elec   = true;
show_box    = true;
tb_view     = "none";  // keep topbox.scad's own dispatcher quiet
tf_view     = "none";  // ... and topbox_flat.scad's

/* ---------------- driver rev E (hardware/driver) / rev F (hardware/driver15), parts DOWN; same outline ----------------
   Board coords (mm): bx = 0 FRONT short edge -> 128.4 BACK; by = 0 RIGHT-half long edge -> 46 LEFT-half edge
   (seen from the tank front). Hood: x = L/2 + 23 - by, y = DRV_Y0 + bx.
   Rev E: 12 mm from both outer faces; the 8 PH sockets sit on the strip lane centers; a front notch and the back
   cable notch keep the two center standoffs clear (d 11, plate to window); J2 opens into the back notch.       */
DRV_LX  = 46;          // along the hood (by)
DRV_LY  = 128.4;       // across (bx)
DRV_H   = 6.1;         // tallest part below the PCB face (J2/J3 side-entry XH; caps 5.7)
DRV_Y0  = 12;          // front edge, 12 mm from the front face (back edge 12 mm from the back face)
DRV_HOLES = [[27.65, 3], [27.65, 43], [100.75, 3], [100.75, 43]];   // (bx, by): middle of the A-B / C-D socket gaps, symmetric (20.6 mm from each L leg)
SO_CL   = 5.5;         // center standoff clearance radius (M4 hex 7 AF: corners 4.04) through the board and the cover
DRV_NF  = 7.1;         // front notch radius around the front standoff (cover wrap 6.7 + 0.4)
DRV_NB  = [13.5, 32.5, 104.5];   // back cable notch: by from, by to, bx from (open to the back edge)
DRV_J2  = 104.5;       // J2 opening (bx), into the back notch
DRV_PLUG = 7;          // J2 mated plug beyond its opening
J3_X0   = 6.3;         // J3 opening (bx), behind the front notch
DRV_REV = "F";         // "E" = 12 V (hardware/driver), "F" = 15 V buck-boost (hardware/driver15): same outline, holes and sockets
DRV_CAPS_E = [[59, 5.35], [70, 5.35], [59, 40.65], [70, 40.65]];        // 4 x 100 uF in the B-C socket gaps (bx, by)
DRV_CAPS_F = [[56.2, 5.35], [70, 5.35], [56.2, 40.65], [63.8, 40.65]];
DRV_CAPS = DRV_REV == "F" ? DRV_CAPS_F : DRV_CAPS_E;
DRV_J1  = [[112.6, 35.0], [106.6, 35.0]];             // J1 12 V pads (bx, by): pin 1 +12V_IN, pin 2 GND; beside the back notch
// rev E part boxes from the KiCad board (bx0, by0, bx1, by1, height below the board)
DRV_PARTS_E = [[18.8, 16.8, 32.8, 20.7, 1.2], [40.7, 11.5, 54.7, 15.4, 1.2], [77.3, 11.5, 91.3, 15.4, 1.2], [91.8, 8.9, 108.3, 12.8, 1.2],   // 16 MOSFETs (4 groups)
             [55.1, 18.8, 62.8, 29.2, 1.2], [55.6, 10.6, 59.2, 17.1, 1.2], [65.1, 28.4, 74.0, 35.7, 1.8], [66.0, 21.8, 73.1, 25.3, 2.3],  // U1, U3, U2, D2
             [89.5, 0.8, 96.9, 5.3, 2.4], [104.9, 37.2, 112.4, 40.9, 1.6], [6.5, 9.2, 13.6, 12.7, 2.3]];                                // D1 TVS, F1, D4
// rev F part boxes (courtyards from hardware/driver15): same MOSFETs, U1, U3, F1; adds the TPS55289 regulator, its inductor and the INA226s
DRV_PARTS_F = [[18.8, 16.8, 32.8, 20.7, 1.2], [40.7, 11.5, 54.7, 15.4, 1.2], [77.3, 11.5, 91.3, 15.4, 1.2], [91.8, 8.9, 108.3, 12.8, 1.2],   // 16 MOSFETs (4 groups)
               [55.1, 18.9, 62.8, 29.2, 1.2], [55.7, 10.6, 59.2, 17.1, 1.2], [104.9, 37.2, 112.4, 40.9, 1.6],                             // U1, U3, F1
               [72.6, 28.3, 76.3, 34.0, 1.0], [77.4, 25.2, 88.1, 37.1, 4.0],                                                              // U4 TPS55289, L1 11 x 10
               [32.3, 21.4, 35.8, 27.7, 1.1], [36.9, 27.1, 40.4, 33.4, 1.1],                                                              // U5 / U6 INA226
               [88.2, 25.1, 92.1, 32.8, 0.7], [67.5, 34.5, 71.5, 42.2, 0.7],                                                              // RS1 / RS2 5 mOhm shunts
               [64.9, 24.3, 71.3, 28.9, 1.8], [63.6, 29.6, 70.9, 34.3, 1.8],                                                              // input / output ceramics
               [89.0, 34.2, 94.1, 39.3, 1.6], [94.5, 34.4, 96.8, 39.1, 1.8], [97.2, 34.2, 104.5, 38.7, 2.4], [89.1, 40.9, 96.2, 44.4, 2.4]]; // U2 HT7533, C4, D1 SMBJ24A, D4
DRV_PARTS = DRV_REV == "F" ? DRV_PARTS_F : DRV_PARTS_E;

/* ---------------- stock / design constants ---------------- */
IN      = 25.4;
L       = L_in * IN;
W       = 6.0 * IN;
WIN_T   = IN / 8;          // 1/8 in acrylic (nominal; extruded sheet is ~3.0 mm)
LA      = 0.75 * IN;       // L leg
TA      = IN / 8;          // L wall
VHB     = 1.1;             // 3M VHB 5952
PL_T    = 2.0;             // 2 mm (0.080 in) 5052 / 6061
STRIP_T = 2.0;
STRIP_W = 10.0;
TUBE    = IN / 2;
TUBE_T  = IN / 16;
PAD     = 0.5;             // thermal pad under the driver
PCB_T   = 1.6;

Z_W   = WIN_T;             // window top = L bottom edge
Z_LT  = Z_W + LA;          // L top = rib bottom = box floor bottom (0.875 in)
Z_LU  = Z_LT - TA;         // top-leg underside (0.75 in)
Z_P1  = Z_LU - VHB;        // plate top
Z_P0  = Z_P1 - PL_T;       // plate underside (ceiling)
LED_Z = Z_P0 - STRIP_T;    // LED face
Z_R1  = Z_LT + TUBE;       // rib top = beam bottom
Z_B1  = Z_R1 + TUBE;       // beam top
GAP_R = Z_LT - Z_P1;       // rib bottom -> plate top (spacers)
SO_L  = Z_P0 - Z_W;        // standoff space: plate underside -> window top

PL_W  = 5.73 * IN;
PL_Y0 = (W - PL_W) / 2;  PL_Y1 = W - PL_Y0;
PL_X0 = TA;              PL_X1 = L - TA;

PITCH = (W - 2 * TA) / 4;                     // 1.4375 in
function sy(i) = TA + PITCH / 2 + i * PITCH;  // 0.844, 2.281, 3.719, 5.156 in
STRIPS = [["WHITE",      [1.00, 0.95, 0.80], 1],     // all strips 1 LED/in (RGBW = RGB + W chips side by side)
          ["RGB",        [1.00, 0.35, 0.35], 1],
          ["RGBW front", [0.55, 0.75, 1.00], 1],
          ["RGBW back",  [0.65, 1.00, 0.65], 1]];

// strips: whole 3 in cut segments per side, with the narrowest center gap (gap_in). If the strip ends are then
// more than max_end_in from the end faces, the strips move out by the same amount and the center gap gets wider.
CUT   = 3 * IN;
G0    = gap_in * IN;
RUN   = floor((L / 2 - G0 / 2 - min_end_in * IN) / CUT + 1e-6) * CUT;
END0  = L / 2 - G0 / 2 - RUN;
G     = END0 > max_end_in * IN + 0.01 ? L - 2 * RUN - 2 * max_end_in * IN : G0;
END   = L / 2 - G / 2 - RUN;                 // strip end -> outer end face
RUNS  = [[L / 2 - G / 2 - RUN, L / 2 - G / 2], [L / 2 + G / 2, L / 2 + G / 2 + RUN]];

/* ---------------- ribs and bolts ---------------- */
RIBX   = flat ? [for (i = [0 : 3]) TA + TUBE / 2 + i * (L - 2 * TA - TUBE) / 3]   // flat: 4 ribs at equal pitch (ends behind the cap leg)
              : [TA + TUBE / 2, L / 3, 2 * L / 3, L - TA - TUBE / 2];               // rib centers: ends (behind the 1/8 in cap leg) + thirds
NR     = len(RIBX);
RPITCH = RIBX[1] - RIBX[0];
MAXG   = 8 * IN;                                      // edge-bolt fill: no gap over this (not used by flat)
EB_U   = 0.40 * IN;                                   // edge bolts from the outer face
CAP_X  = [RIBX[0], RIBX[NR - 1]];                          // end-rib bolts: centered in the end rib, 3/8 in from the end face
// edge bolts: ONE row per side. Anchors: end ribs, middle ribs, hood center (one column across the gap); fill so no gap > 8 in
RIB_EX = RIBX;                                        // these go through the rib ends
// flat: edge bolts (L-duct + window) at the 4 ribs + one in the middle of each rib bay (7 per side; the middle one at L / 2)
ANCH   = flat ? RIBX
              : [CAP_X[0], RIBX[1], L / 2, RIBX[2], CAP_X[1]];
function fillx(a, b) = let(n = max(1, ceil((b - a) / MAXG - 1e-6))) [for (i = [0 : n - 1]) a + i * (b - a) / n];
EDGE_X = flat ? concat([for (k = [0 : NR - 2]) each [RIBX[k], (RIBX[k] + RIBX[k + 1]) / 2]], [RIBX[NR - 1]])
              : concat([for (k = [0 : len(ANCH) - 2]) each fillx(ANCH[k], ANCH[k + 1])], [ANCH[len(ANCH) - 1]]);
function at_rib(x) = len([for (r = RIB_EX) if (abs(r - x) < 0.1) 1]) > 0;
function maxgap(v, i = 0) = i >= len(v) - 1 ? 0 : max(v[i + 1] - v[i], maxgap(v, i + 1));
EDGE_P = [for (x = EDGE_X, y = [EB_U, W - EB_U]) [x, y]];
CAP_P  = [];                                          // (no extra window screws at the ends: the corner edge bolts do it)
WIN_P  = EDGE_P;                                      // every window screw (6 mm holes)
// end cap: held ONLY by the end-rib center bolt: M4 button head on the rib top, through both rib walls + cap tab + 1 mm shim + plate, nyloc under
BM_X   = flat ? [] : [RIBX[1] - TUBE / 2, RIBX[2] + TUBE / 2];    // beam: middle ribs only, outer face to outer face (flat: no beam)
EYE_P  = flat ? [[RIBX[1], W / 2], [RIBX[2], W / 2]]   // flat: M5 eye bolts in ribs 2 and 3 (L / 3 from the ends): rib + spacer + plate
              : [[RIBX[1], W / 2], [RIBX[2], W / 2]];  // M5 eye bolts = the ONLY middle-rib bolt: beam + rib + spacer + plate, nyloc under
Z_EYE  = flat ? Z_R1 : Z_B1;                           // eye-bolt collar seat (rib top / beam top)
function is_eye(x) = len([for (p = EYE_P) if (abs(p[0] - x) < 0.1) 1]) > 0;
ENDB_P = [[CAP_X[0], W / 2], [CAP_X[1], W / 2]];       // end-rib center bolts (M4 button head on the rib top, nyloc under the plate)
BOXB_P = [for (p = TB_BB) [L / 2 + p[0], p[1]]];       // (none: the beam clamps the module base)
MOD_P  = [L / 2 + TB_MB[0], TB_MB[1]];                 // back center edge bolt = module bolt (flat head in the module floor)
MODB_P = flat ? [] : [MOD_P];                          // module bolts through the L (flat: none; the center edge bolts are plain flush flat heads)
MODC_P = flat ? [for (c = TF_COL) if (c[1] < W / 2) [L / 2 + c[0], c[1]]] : [];   // flat: 2 front module columns, M3 through the plate only (the back columns are on the back driver screws)
function at_mod(p) = len([for (m = MODB_P) if (norm(m - p) < 0.1) 1]) > 0;
MOD_HL = flat ? TF_MX : TB_L / 2;                      // module half-length at the plate

/* ---------------- electronics ---------------- */
DRV_X0 = L / 2 - DRV_LX / 2;
DRV_Z1 = Z_P0 - PAD;  DRV_Z0 = DRV_Z1 - PCB_T;
function dp(b) = [L / 2 + DRV_LX / 2 - b[1], DRV_Y0 + b[0]];   // driver board (bx, by) -> hood (x, y)
DRV_HP = [for (h = DRV_HOLES) dp(h)];                         // M3 pan heads from below through the cover posts + board (+ 0.5 mm washer) into the plate
// flat: the back pair is shared with the module: 3.4 mm through the plate, M3 x 14 into the back column inserts (clamps cover + driver + module)
function drv_tie(i) = flat && i >= 2;
function drv_scr(i) = drv_tie(i) ? 14 : DC_SCR;
GROM   = flat ? [L / 2 + TF_HOLE[0], TF_HOLE[1]] : [L / 2 + TB_HOLE[0], TB_HOLE[1]];             // cable hole 3/8 in through the plate only, just in front of the back L leg, behind the driver (module bushing)
GROM_D = 0.375 * IN;

/* ---------------- length checks ---------------- */
assert(L_in >= 12, "L_in: 12 in minimum (one 3 in strip segment per side, the control module between the middle ribs)");
assert(RUN >= CUT, "no room for one 3 in strip segment per side");
assert(G >= DRV_LX + 4, "center gap too narrow for the driver");
assert(flat || RIBX[2] - RIBX[1] - TUBE >= TB_L + 10, "middle ribs too close for the control module");
assert(!flat || RIBX[2] - RIBX[1] - TUBE >= 2 * TF_MX + 10, "flat: center rib bay too narrow for the control module (L_in >= 15)");
assert(GROM[0] - GROM_D / 2 - RUNS[0][1] >= 2, "cable hole on the left strip run");
assert(G / 2 >= DC_XO + 0.4, "center gap too narrow for the driver cover");
assert(DC_ZB + DC_HEAD + DC_SCR <= Z_P1 - 0.2, "driver screw tip above the plate top");
assert(!flat || len([for (c = TF_COL) if (c[1] > W / 2) for (i = [2 : 3]) if (norm([L / 2 + c[0], c[1]] - DRV_HP[i]) < 0.05) 1]) == 2, "flat: back module columns must sit on the back driver holes");
assert(len([for (x = EDGE_X) if (!at_mod([x, W - EB_U]) && abs(x - L / 2) > 0.1 && abs(x - L / 2) < MOD_HL + 6) 1]) == 0, "a fill edge bolt lands under the control module");
function gcd(a, b) = b == 0 ? a : gcd(b, a % b);
function frac16(x) = let(t = round(x * 16), w = floor(t / 16), n = t - w * 16, g = gcd(n, 16)) n == 0 ? str(w) : str(w, " ", n / g, "/", 16 / g);
LTXT = str(frac16(L_in), " in");                      // length for the labels, e.g. "46 3/8 in"
// driver cover: printed black tray under the driver, the cable hole and the J2 plug, in the center gap. Flat bottom,
// 45 deg chamfers up to the long sides (low side walls), U slots at the strip rows for the strip leads. Held only by the
// 4 driver screws (M3 x 10 through its posts + the board into the tapped plate). Print flat bottom down, no supports.
DC_T   = 1.2;                                  // bottom and walls
DC_XO  = 33.7;                                 // outer half-width: PH plugs + the cable rise to the slots; 1.2 mm to the strip ends so the cable can bend down onto the strip pads
// strip sockets: JST PH 5-pin side entry, opening flush with each long edge; plug sticks out PH_OUT past the edge
PH_W = 11.9;  PH_D = 7.6;  PH_H = 4.8;  PH_OUT = 4.5;
function ph_c(k) = sy(k) - DRV_Y0;              // rev E: socket center (bx) = strip lane k center
PH_RET = 0.4;                                   // retainer post behind each plug (gap)
DC_Y   = [DRV_Y0 - 0.3 - DC_T, DRV_Y0 + DRV_LY + 0.3 + DC_T];   // 0.3 mm round the board ends; the walls wrap the center standoffs
DC_ZB  = DRV_Z0 - DRV_H - 0.5 - DC_T;          // outer bottom: 0.5 mm under the tallest driver part
DC_CH  = 2.6;                                  // 45 deg chamfer along each long side
DC_ZE  = DC_ZB + DC_CH;                        // outer bottom edge at the side walls
CAB_OD = 1.4;  CAB_N = 5;                      // strip cable: 5 wires side by side (24 AWG UL1007, OD 1.4; 26 AWG: set 1.3)
DC_SLOT = [CAB_N * CAB_OD + 0.5, CAB_OD];      // strip-cable slots in the wall edge on the plate: cable width + 0.25 each side, depth = the wire OD exactly, so the wall presses the row lightly onto the plate
DC_HEAD = 1.5;                                 // pan head recess in the bottom (M3 pan head 1.8 mm: 0.3 mm proud)
// strip-cable slot centers (y): on the strip lanes, in line with the sockets
function dc_sy(i) = sy(i);
SO_P = [[L / 2, EB_U], [L / 2, W - EB_U]];     // the two center edge-bolt standoffs the board and the cover clear
DC_SCR  = 10;                                  // M3 x 10: the tip stays 0.4 mm under the plate top (the module floor is on it)

/* ---------------- colors ---------------- */
C_AL    = [0.80, 0.81, 0.83];
C_AL2   = [0.72, 0.73, 0.76];
C_TOP   = plate_black ? [0.13, 0.13, 0.14] : [0.84, 0.85, 0.87];
C_WIN   = view == "bottom" ? [0.75, 0.90, 1.0, 0.18] : [0.70, 0.88, 1.00, 0.30];
C_STEEL = [0.66, 0.67, 0.70];
C_DARK  = [0.30, 0.30, 0.32];
C_NYL   = [0.93, 0.93, 0.88];
C_BRASS = [0.80, 0.65, 0.25];
C_VHB   = [0.55, 0.60, 0.70];
C_TEXT  = [0.10, 0.10, 0.12];
C_CAP   = [0.09, 0.09, 0.10];   // printed rib-end caps (matte black ASA)
C_RED   = [0.85, 0.15, 0.10];
C_BEAM  = [1.00, 0.85, 0.20, 0.30];

/* =====================================================================
   helpers
   ===================================================================== */
module along(s0, s1) { translate([s0, 0, 0]) rotate([90, 0, 90]) linear_extrude(s1 - s0, convexity = 6) children(); }
module hole_v(x, y, z1, t, d, cs = 0) {     // vertical hole through a part with its top at z1, countersunk on top
  translate([x, y, z1 - t - 1]) cylinder(d = d, h = t + 2, $fn = 20);
  if (cs > 0) translate([x, y, z1 - (cs - d) / 2 + 0.01]) cylinder(d1 = d, d2 = cs, h = (cs - d) / 2, $fn = 20);
}
module hexc(af, h) { cylinder(d = af / cos(30), h = h, $fn = 6); }

/* =====================================================================
   3D parts
   ===================================================================== */
module sideL(k) {   // 0 front, 1 back (mirror)
  module m() { if (k == 0) children(); else translate([0, W, 0]) mirror([0, 1, 0]) children(); }
  difference() {
    m() along(TA, L - TA) polygon([[0, Z_W], [TA, Z_W], [TA, Z_LU], [LA, Z_LU], [LA, Z_LT], [0, Z_LT]]);
    for (x = EDGE_X) m() hole_v(x, EB_U, Z_LT, TA, 4.3, at_rib(x) || at_mod([x, k == 0 ? EB_U : W - EB_U]) ? 0 : 8.6);   // no countersink under a rib end or under the module (its flat head is in the module floor)
  }
}
module endcap(k) {  // 0 left (x = 0), 1 right
  module m() { if (k == 0) children(); else translate([L, 0, 0]) mirror([1, 0, 0]) children(); }
  m() difference() {
    union() {
      translate([0, 0, Z_W]) cube([TA, W, LA]);                 // face: covers the side L ends
      translate([0, LA, Z_LU]) cube([LA, W - 2 * LA, TA]);      // tab: top leg notched 3/4 in at each end
    }
    hole_v(CAP_X[0], W / 2, Z_LT, TA, 4.3);                                   // end-rib center bolt: the only cap fixing
  }
}
module plate2d() {
  difference() {
    translate([PL_X0, PL_Y0]) square([PL_X1 - PL_X0, PL_W]);
    for (p = concat(EDGE_P, ENDB_P)) translate(p) circle(d = 4.3, $fn = 16);
    for (p = EYE_P) translate(p) circle(d = 5.3, $fn = 16);
    for (i = [0 : 3]) translate(DRV_HP[i]) circle(d = drv_tie(i) ? 3.4 : 2.5, $fn = 16);   // M3 tap (flat: back pair 3.4 mm clearance)
    for (p = MODC_P) translate(p) circle(d = 3.4, $fn = 16);   // flat: module columns, M3 clearance
    translate(GROM) circle(d = GROM_D, $fn = 32);
  }
}
module plate() {
  difference() {
    translate([0, 0, Z_P0]) linear_extrude(PL_T, convexity = 8) plate2d();
    for (p = MODC_P) translate([p[0], p[1], Z_P0 - 0.01]) cylinder(d1 = 6.6, d2 = 3.1, h = 1.75, $fn = 24);   // flat: module front screws, countersunk from below
  }
}
module plate_under() {   // bare / white underside between the strips
  color([0.94, 0.94, 0.93]) translate([PL_X0, PL_Y0, Z_P0 - 0.05]) cube([PL_X1 - PL_X0, PL_W, 0.1]);
}
module vhb() {   // tape under both top legs (NOT under the end-cap tabs: the caps come off)
  color(C_VHB) for (y = [TA + 0.5, W - LA + 1]) translate([TA, y, Z_P1]) cube([L - 2 * TA, LA - TA - 1.5, VHB]);

}

module rib(i) {
  xc = RIBX[i];  endr = i == 0 || i == NR - 1;
  hx = endr ? (i == 0 ? CAP_X[0] : CAP_X[1]) : xc;
  difference() {
    intersection() {
      difference() {
        translate([xc - TUBE / 2, 0, Z_LT]) cube([TUBE, W, TUBE]);
        translate([xc - TUBE / 2 + TUBE_T, -1, Z_LT + TUBE_T]) cube([TUBE - 2 * TUBE_T, W + 2, TUBE - 2 * TUBE_T]);
      }
      along(xc - TUBE, xc + TUBE) polygon([[0, Z_LT], [W, Z_LT], [W - TUBE, Z_R1], [TUBE, Z_R1]]);
    }
    if (endr || is_eye(xc)) translate([hx, W / 2, Z_LT - 1]) cylinder(d = endr ? 4.3 : 5.3, h = TUBE + 2, $fn = 16);
    for (y = [EB_U, W - EB_U]) translate([hx, y, Z_LT - 1]) cylinder(d = 4.3, h = TUBE_T + 2, $fn = 16);   // edge bolts: bottom wall only (open miter above)
  }
}
module ribs() { for (i = [0 : NR - 1]) rib(i); }

/* ---------------- printed rib-end caps (8, all the same) ----------------
   Local frame at the FRONT end of a rib: u = along the hood (from the rib center), v = into the rib (from the outer
   face of the L), w = up from the rib bottom. The miter is the plane w = v. A 1.2 mm face covers the whole 45 deg cut
   (the tube walls and the open end); it is cut flush with the L outer face (v = 0) and the rib top (w = TUBE).
   A plug goes into the tube over the edge-bolt button head (top of the head + 0.5 mm), 2 crush ribs on each side.
   Push in along the tube; pull out with a thin blade under the top edge to reach the bolt.                          */
RC_T   = 1.2;                         // face thickness (normal to the miter)
RC_F   = RC_T * sqrt(2);              // the same, along v or w
RC_IN  = TUBE - 2 * TUBE_T;           // tube inside (9.525)
RC_ZB  = TUBE_T + 2.2 + 0.5;          // plug underside: 0.5 mm over the M4 button head
RC_ZT  = TUBE - TUBE_T - 0.15;        // plug top: 0.15 mm under the top wall
RC_L   = 22;                          // plug end (v) in the tube
RC_PW  = RC_IN - 0.3;                 // plug width (0.15 mm each side)
RC_CR  = 0.30;                        // crush rib height each side (0.15 mm interference)
RC_CH  = 0.8;                         // plug lead-in / corner chamfers
module rc_prof_face() { polygon([[0, 0], [0, RC_F], [TUBE - RC_F, TUBE], [TUBE, TUBE]]); }
module rc_prof_plug() { polygon([[RC_ZB - 0.6, RC_ZB], [RC_L - RC_CH, RC_ZB], [RC_L, RC_ZB + RC_CH], [RC_L, RC_ZT - RC_CH],
                                 [RC_L - RC_CH, RC_ZT], [RC_ZT - 0.6, RC_ZT]]); }
module rc_x(w) { rotate([90, 0, 90]) linear_extrude(w, center = true, convexity = 4) children(); }   // 2D (v, w) -> 3D, width w along u
module rib_cap_local() {
  rc_x(TUBE - 0.2) rc_prof_face();                                                    // face: 0.1 mm inside the tube sides
  intersection() {                                                                    // plug, top corners chamfered for the tube's inside radius
    rc_x(RC_PW) rc_prof_plug();
    translate([0, 30, 0]) rotate([90, 0, 0]) linear_extrude(40, convexity = 4)
      polygon([[-RC_PW / 2, RC_ZB], [RC_PW / 2, RC_ZB], [RC_PW / 2, RC_ZT - RC_CH], [RC_PW / 2 - RC_CH, RC_ZT], [-RC_PW / 2 + RC_CH, RC_ZT], [-RC_PW / 2, RC_ZT - RC_CH]]);
  }
  intersection() {                                                                    // crush ribs: 2 per side, along the tube
    rc_x(RC_PW + 2 * RC_CR) offset(delta = -0.01) polygon([[RC_ZB + 2.5, RC_ZB], [RC_L - 2, RC_ZB], [RC_L - 2, RC_ZT], [RC_ZT + 2.5, RC_ZT]]);
    for (z = [RC_ZB + 1.6, RC_ZT - 2.0]) translate([-10, 0, z]) cube([20, 40, 0.9]);
  }
}
module rib_caps(i) {   // both ends of rib i, in place
  xc = RIBX[i];
  translate([xc, 0, Z_LT]) rib_cap_local();
  translate([xc, W, Z_LT]) mirror([0, 1, 0]) rib_cap_local();
}
module ribcap_detail() {   // rib-end cap close-up: in place, pulled out, and cut through the middle
  xc = RIBX[1];
  module scene(cap = true) {
    color(C_AL) sideL(0); color(C_AL) rib(1); color(C_TOP) plate(); color(C_VHB) vhb();
    for (p = EDGE_P) if (abs(p[0] - xc) < 1 && p[1] < W / 2) edge_hw(p);
    if (cap) color(C_CAP) translate([xc, 0, Z_LT]) rib_cap_local();
  }
  module clip(x0, x1) { intersection() { children(); translate([x0, -20, -10]) cube([x1 - x0, 60, 60]); } }
  translate([-xc, 0, 0]) {
    clip(xc - 30, xc + 22) scene();                                                         // in place
    translate([0, 0, 0]) translate([75, 0, 0]) { clip(xc - 30, xc + 22) scene(false);       // pulled out along the tube
      color(C_CAP) translate([xc, -26, Z_LT]) rib_cap_local(); }
    translate([xc + 150, 10, 0]) rotate([0, 0, -65]) translate([-xc, -10, 0]) clip(xc - 30, xc) scene();   // cut at the rib center, turned to show the cut
  }
  module lf(x, t) { color(C_TEXT) translate([x, -8, -6]) rotate([90, 0, 0]) linear_extrude(0.4) text(t, size = 3.4, font = FONT, halign = "center", valign = "center"); }
  lf(-4, "in place"); lf(71, "pulled out: M4 head inside"); lf(146, "cut at the rib center");
}
module rib_cap_print() { translate([0, 0, RC_T]) rotate([135, 0, 0]) rib_cap_local(); }   // face down on the bed, plug up at 45 deg, no supports

module beam() {
  if (!flat) difference() {
    translate([BM_X[0], W / 2 - TUBE / 2, Z_R1]) cube([BM_X[1] - BM_X[0], TUBE, TUBE]);
    translate([BM_X[0] - 1, W / 2 - TUBE / 2 + TUBE_T, Z_R1 + TUBE_T]) cube([BM_X[1] - BM_X[0] + 2, TUBE - 2 * TUBE_T, TUBE - 2 * TUBE_T]);
    for (p = BOXB_P) translate([p[0], p[1], Z_R1 - 1]) cylinder(d = 4.3, h = TUBE + 2, $fn = 16);   // module bolts: through both walls
    for (p = EYE_P) translate([p[0], p[1], Z_R1 - 1]) cylinder(d = 5.3, h = TUBE + 2, $fn = 16);
  }
}
module beam_plugs() { if (!flat) color([0.08, 0.08, 0.09]) for (x = [BM_X[0] - 1.0, BM_X[1]]) translate([x, W / 2 - TUBE / 2, Z_R1]) cube([1.0, TUBE, TUBE]); }

module window() {
  color(C_WIN) difference() {
    cube([L, W, WIN_T]);
    for (p = WIN_P) translate([p[0], p[1], -1]) cylinder(d = 6.0, h = WIN_T + 2, $fn = 24);
  }
}
function dc_prof(o) = [[-DC_XO + o, Z_P0 + (o > 0 ? 1 : 0)], [-DC_XO + o, DC_ZE + o * 0.41], [-DC_XO + DC_CH + o * 0.414, DC_ZB + o],
                        [DC_XO - DC_CH - o * 0.414, DC_ZB + o], [DC_XO - o, DC_ZE + o * 0.41], [DC_XO - o, Z_P0 + (o > 0 ? 1 : 0)]];
module dc_body(o, y0, y1) { translate([L / 2, y1, 0]) rotate([90, 0, 0]) linear_extrude(y1 - y0, convexity = 4) polygon(dc_prof(o)); }
module driver_cover(a = 1) {
  color([0.10, 0.10, 0.11, a]) difference() {
    union() {
      difference() {
        dc_body(0, DC_Y[0], DC_Y[1]);
        dc_body(DC_T, DC_Y[0] + DC_T, DC_Y[1] - DC_T);
      }
      intersection() {                                                                                   // walls round the center standoffs
        dc_body(0, DC_Y[0], DC_Y[1]);
        for (p = SO_P) translate([p[0], p[1], 0]) cylinder(r = SO_CL + DC_T, h = 40, $fn = 48);
      }
      for (p = DRV_HP) translate([p[0], p[1], DC_ZB + 0.1]) cylinder(d = 5.8, h = DRV_Z0 - DC_ZB - 0.1, $fn = 32);   // posts up to the board
      // plug retainers: 2 posts behind each PH plug (at the housing ends, clear of the wires), so a plug cannot back out
      for (k = [0 : 3], sx = [-1, 1], e = [-1, 1]) {
        y = DRV_Y0 + ph_c(k) + e * (PH_W / 2 - 0.6);
        x = L / 2 + sx * (DRV_LX / 2 + PH_OUT + PH_RET + 0.8);
        translate([x - 0.8, y - 0.6, DC_ZB + 0.1]) cube([1.6, 1.2, DRV_Z0 - PH_H / 2 - DC_ZB - 0.1]);
      }
    }
    for (p = SO_P) translate([p[0], p[1], -1]) cylinder(r = SO_CL, h = 40, $fn = 48);                 // d 11 standoff clearance, plate to window
    for (p = DRV_HP) translate([p[0], p[1], DC_ZB - 1]) {
      cylinder(d = 3.4, h = 30, $fn = 20);
      cylinder(d = 6.2, h = DC_HEAD + 1, $fn = 32);                                                      // pan head recess
    }
    for (i = [0 : 3], sx = [-1, 1]) translate([L / 2 + (sx > 0 ? DC_XO - DC_T - 0.3 : -DC_XO - 1), dc_sy(i) - DC_SLOT[0] / 2, Z_P0 - DC_SLOT[1]]) cube([DC_T + 1.3, DC_SLOT[0], DC_SLOT[1] + 1]);   // strip-cable slots (wall edge on the plate, in line with the sockets)
  }
}
module driver_cover_print() { translate([-L / 2, 0, -DC_ZB]) driver_cover(); }

module strips() {
  for (r = RUNS, i = [0 : 3]) {
    st = STRIPS[i];
    color([0.96, 0.96, 0.94]) translate([r[0], sy(i) - STRIP_W / 2, LED_Z + 1.2]) cube([r[1] - r[0], STRIP_W, STRIP_T - 1.2]);
    n = round((r[1] - r[0]) / IN * st[2]);
    color(st[1]) for (k = [0 : n - 1]) translate([r[0] + (k + 0.5) * (r[1] - r[0]) / n - 2.5, sy(i) - 2.5, LED_Z]) cube([5, 5, 1.2]);
  }
}

/* ---------------- fasteners ---------------- */
// window feet: TPU 95A cups pushed over the M4 button heads under the window (the hood stands on them on the tank rim)
FT_D = 11;  FT_BORE = 7.3;  FT_WP = 9.4;  FT_H = 4.4;  FT_R = 1.5;   // outer d, head bore (7.6 head: 0.15 mm grip per side), washer pocket d, height, bottom round
module window_foot(bore = FT_BORE) {   // top (window side) at z = 0, hangs down; pockets: washer 1.0, head 2.2, floor 1.2
  rotate_extrude($fn = 64) polygon(concat([[0, -FT_H]], [for (a = [270 : 15 : 360]) [FT_D / 2 - FT_R + FT_R * cos(a), -FT_H + FT_R + FT_R * sin(a)]],
                                          [[FT_D / 2, 0], [FT_WP / 2, 0], [FT_WP / 2, -1.0], [bore / 2 + 0.3, -1.0], [bore / 2, -1.3], [bore / 2, -3.2], [0, -3.2]]));
}
module window_foot_print() { translate([0, 0, FT_H]) window_foot(); }   // flat bottom down, cup up, no supports
module edge_hw(p, cap = false) {   // standoff stack at one window screw
  x = p[0];  y = p[1];
  color(C_STEEL) {
    if (cap) translate([x, y, Z_R1]) cylinder(d = 7.6, h = 2.2, $fn = 24);                           // button head on the end rib
    else if (at_rib(x)) translate([x, y, Z_LT + TUBE_T]) cylinder(d = 7.6, h = 2.2, $fn = 24);       // button head inside the mitered rib end
    else if (p == MOD_P) translate([x, y, TB_FLL - 2.3]) cylinder(d1 = 4.2, d2 = 8.0, h = 2.3, $fn = 24);   // module bolt: flat head in the module floor
    else translate([x, y, Z_LT - 2.3]) cylinder(d1 = 4.2, d2 = 8.0, h = 2.3, $fn = 24);              // M4 flat head, flush
  }
  color(C_BRASS) translate([x, y, Z_W + 0.8]) hexc(7, 12);                                          // M4 x 12 hex F-F standoff
  color(C_STEEL) translate([x, y, Z_W]) cylinder(d = 9, h = 0.8, $fn = 24);                         // shim washer (fill to 12.8 mm)
  color(C_NYL) translate([x, y, -1.0]) cylinder(d = 9, h = 1.0, $fn = 24);                           // nylon washer
  color(C_DARK) { translate([x, y, -3.2]) cylinder(d = 7.6, h = 2.2, $fn = 24);                     // M4 x 10 button head, under the window
                 translate([x, y, -1.0]) cylinder(d = 4, h = 10, $fn = 16); }                       // its shank, up through the window into the standoff
}
module rib_hw() {
  for (p = EYE_P) {
    color(C_NYL) translate([p[0], p[1], Z_P1]) cylinder(d = 9, h = GAP_R, $fn = 24);
    color(C_DARK) translate([p[0], p[1], Z_P0 - 5.5]) hexc(8, 5.5);                                  // M5 nyloc
    color(C_STEEL) {
      translate([p[0], p[1], Z_P0 - 5.5]) cylinder(d = 5, h = Z_EYE - Z_P0 + 5.5, $fn = 16);
      translate([p[0], p[1], Z_EYE]) cylinder(d = 10, h = 3, $fn = 24);                               // collar
      translate([p[0], p[1], Z_EYE + 3 + 9]) rotate([0, 90, 0]) rotate_extrude($fn = 40) translate([7, 0]) circle(d = 4, $fn = 16);
    }
  }
  for (p = ENDB_P) {
    color(C_STEEL) translate([p[0], p[1], Z_R1]) cylinder(d = 7.6, h = 2.2, $fn = 24);              // M4 button head on the rib top
    color(C_STEEL) translate([p[0], p[1], Z_P0 - 6]) cylinder(d = 4, h = Z_R1 - Z_P0 + 6, $fn = 16);  // shank
    color(C_NYL) translate([p[0], p[1], Z_P1]) cylinder(d = 9, h = Z_LU - Z_P1, $fn = 24);           // 1 mm shim washer in the gap under the tab
    color(C_DARK) translate([p[0], p[1], Z_P0 - 4.8]) hexc(7, 4.8);                                  // M4 nyloc under the plate
  }
}
module fasteners() {
  for (p = EDGE_P) edge_hw(p);
  rib_hw();

}

// broken-out fasteners: each piece on its own axis, between the parts it joins (view "breakout")
module bolt(d, hd, hh, len) { cylinder(d = hd, h = hh, $fn = 24); translate([0, 0, -len]) cylinder(d = d, h = len, $fn = 16); }
module fasteners_brk() {
  f = EXF;
  for (p = EDGE_P) {
    x = p[0];  sy = p[1] < W / 2 ? -70 * f : 70 * f;
    S("edge_top_bolts") color(C_STEEL) translate([x, p[1] + sy, Z_LT + 45]) {   // top bolt, above its L leg
      if (at_rib(x)) bolt(4, 7.6, 2.2, 12);                                          // button head (in the rib miter)
      else { translate([0, 0, -2.3]) cylinder(d1 = 4.2, d2 = 8.0, h = 2.3, $fn = 24);   // flat head (countersunk leg, or the module floor at the back center)
             translate([0, 0, -2.3 - 10]) cylinder(d = 4, h = 10, $fn = 16); }
    }
    S("standoffs") color(C_BRASS) translate([x, p[1] + sy, Z_W - 40]) hexc(7, 12);                                  // standoff, under its L leg
    S("washers") color(C_STEEL) translate([x, p[1] + sy, Z_W - 46]) cylinder(d = 9, h = 0.8, $fn = 24);          // shim washer
    S("washers") color(C_NYL) translate([x, p[1], -55 * f - 22]) cylinder(d = 9, h = 1.0, $fn = 24);              // nylon washer, under the window hole
    S("window_screws") color(C_DARK) translate([x, p[1], -55 * f - 42]) rotate([180, 0, 0]) bolt(4, 7.6, 2.2, 10);   // bottom M4 x 10 button head: head down, shank up into the standoff
    S("window_feet") color([0.12, 0.12, 0.13]) translate([x, p[1], -55 * f - 62]) window_foot();                    // TPU foot, below its screw
  }
  for (p = EYE_P) {
    S("eye_bolts") color(C_STEEL) translate([p[0], p[1], Z_EYE + 115 * f + 45]) {
      translate([0, 0, -(Z_EYE - Z_P0 + 5.5)]) cylinder(d = 5, h = Z_EYE - Z_P0 + 5.5, $fn = 16);
      cylinder(d = 10, h = 3, $fn = 24);
      translate([0, 0, 12]) rotate([0, 90, 0]) rotate_extrude($fn = 40) translate([7, 0]) circle(d = 4, $fn = 16);
    }
    S("washers") color(C_NYL) translate([p[0], p[1], Z_P1 + 30 * f + 25]) cylinder(d = 9, h = GAP_R, $fn = 24);   // spacer, between plate and rib
    S("nuts") color(C_DARK) translate([p[0], p[1], Z_P0 + 30 * f - 30]) hexc(8, 5.5);                          // M5 nyloc, under the plate
  }
  for (p = ENDB_P) {
    S("end_rib_bolts") color(C_STEEL) translate([p[0], p[1], Z_R1 + 75 * f + 40]) bolt(4, 7.6, 2.2, 25);               // end-rib center bolt
    S("washers") color(C_NYL) translate([p[0], p[1], Z_P1 + 30 * f + 25]) cylinder(d = 9, h = 1.0, $fn = 24);     // shim washer under the cap tab
    S("nuts") color(C_DARK) translate([p[0], p[1], Z_P0 + 30 * f - 30]) hexc(7, 4.8);                          // nyloc
  }
  for (i = [0 : 3]) S("driver_screws") color(C_STEEL) translate([DRV_HP[i][0], DRV_HP[i][1], DC_ZB - 190 - 30]) rotate([180, 0, 0]) bolt(3, 5.5, 1.8, drv_scr(i));   // driver M3 x 10 (flat back pair M3 x 14) screws, below the cover
}

/* ---------------- electronics under the plate ---------------- */
module dbox(b0, b1, h, c) { a = dp(b0); b = dp(b1); color(c) translate([min(a[0], b[0]), min(a[1], b[1]), DRV_Z0 - h]) cube([abs(b[0] - a[0]), abs(b[1] - a[1]), h]); }
module drv_outline() {   // rev E board plan (hood x, y), with the front standoff notch and the back cable notch
  difference() {
    translate([DRV_X0, DRV_Y0]) square([DRV_LX, DRV_LY]);
    translate([SO_P[0][0], SO_P[0][1]]) circle(r = DRV_NF, $fn = 48);
    a = dp([DRV_NB[2], DRV_NB[0]]);  b = dp([DRV_LY + 1, DRV_NB[1]]);
    translate([b[0], a[1]]) square([a[0] - b[0], b[1] - a[1]]);
  }
}
module driver() {
  color([0.08, 0.38, 0.16]) difference() {
    translate([0, 0, DRV_Z0]) linear_extrude(PCB_T) drv_outline();
    for (p = DRV_HP) translate([p[0], p[1], DRV_Z0 - 1]) cylinder(d = 3.2, h = 4, $fn = 16);
  }
  pa = dp([108, 21]);  pb = dp([18, 9]);
  color([0.55, 0.62, 0.75]) translate([pa[0], pb[1], DRV_Z1]) cube([pb[0] - pa[0], pa[1] - pb[1], PAD]);   // thermal pad behind the MOSFET rows
  BK = [0.12, 0.12, 0.14];  CR = [0.95, 0.95, 0.90];
  dbox([DRV_J2 - 12.5, 23 - 9.25], [DRV_J2, 23 + 9.25], 6.1, CR);                          // J2 BUS IN, side entry, opens into the back notch
  dbox([DRV_J2, 23 - 7.5], [DRV_J2 + DRV_PLUG, 23 + 7.5], 5.5, [0.90, 0.90, 0.85]);         // mated plug
  dbox([J3_X0, 23 - 9.25], [J3_X0 + 12.5, 23 + 9.25], 6.1, CR);                            // J3 BUS OUT (front, behind the notch)
  for (c = DRV_CAPS) color(BK) translate([dp(c)[0], dp(c)[1], DRV_Z0 - 5.7]) cylinder(d = 6.3, h = 5.7, $fn = 24);   // 4 x 100 uF
  for (q = DRV_PARTS) dbox([q[0], q[1]], [q[2], q[3]], q[4], BK);  // MOSFETs, ICs, diodes, fuse
  for (k = [0 : 3]) {                                                 // J4-J11: JST PH 5-pin side entry sockets (white) + plugs (black)
    dbox([ph_c(k) - PH_W / 2, 0.05], [ph_c(k) + PH_W / 2, PH_D], PH_H, CR);
    dbox([ph_c(k) - PH_W / 2, DRV_LX - PH_D], [ph_c(k) + PH_W / 2, DRV_LX - 0.05], PH_H, CR);
    dbox([ph_c(k) - PH_W / 2 + 0.3, -PH_OUT], [ph_c(k) + PH_W / 2 - 0.3, 0.05], PH_H - 0.3, BK);
    dbox([ph_c(k) - PH_W / 2 + 0.3, DRV_LX - 0.05], [ph_c(k) + PH_W / 2 - 0.3, DRV_LX + PH_OUT], PH_H - 0.3, BK);
  }
  color([0.85, 0.72, 0.30]) for (q = DRV_J1) { p = dp(q); translate([p[0], p[1], DRV_Z0 - 0.15]) cylinder(d = 3.2, h = 0.15, $fn = 16); }   // J1 12 V
  color(C_STEEL) for (p = DRV_HP) translate([p[0], p[1], DC_ZB + DC_HEAD - 1.8]) cylinder(d = 5.5, h = 1.8, $fn = 20);   // M3 pan heads in the cover recesses
  color(C_STEEL) for (i = [2 : 3]) if (drv_tie(i)) translate([DRV_HP[i][0], DRV_HP[i][1], Z_P1 - 0.2]) cylinder(d = 3, h = DC_ZB + DC_HEAD + drv_scr(i) - Z_P1 + 0.2, $fn = 16);   // flat: shank up into the back column insert
}
module grommet() {   // end of the module's printed bushing, flush with the plate underside (drawn for the views from below)
  color([0.08, 0.08, 0.08]) translate([GROM[0], GROM[1], Z_P0 + 0.2]) difference() {
    cylinder(d = GROM_D - 0.4, h = 0.6, $fn = 32);
    translate([0, 0, -1]) cylinder(d = 7.0, h = 3, $fn = 24);
  }
}
module wire(a, b, d = 2.2) { hull() { translate(a) sphere(d = d, $fn = 8); translate(b) sphere(d = d, $fn = 8); } }
module wpath(pts, d = 2.2) { for (i = [0 : len(pts) - 2]) wire(pts[i], pts[i + 1], d); }
module under_wiring() {
  zw = DRV_Z0 - 2;
  // strip feeds: PH cables (5 x 24 AWG) straight out: plug -> rise inside the cover -> flat row through the wall slot
  // on the plate (pressed lightly by the wall) -> under the strip end onto its pads. Group k = strip A-D (front -> back)
  r = CAB_OD / 2 - 0.01;
  for (k = [0 : 3], sx = [0, 1]) {
    sg = sx == 0 ? -1 : 1;
    p = dp([ph_c(k), sx == 0 ? DRV_LX + PH_OUT + 0.8 : -PH_OUT - 0.8]);
    zp = DRV_Z0 - PH_H / 2;
    xi = L / 2 + sg * (DC_XO - DC_T - 0.3);    // level with the slot before the wall
    xo = L / 2 + sg * DC_XO;                    // out of the slot
    xs = sx == 0 ? RUNS[0][1] : RUNS[1][0];     // strip end
    zc = Z_P0 - CAB_OD / 2;
    zu = LED_Z + 1.2 - r - 0.02;                // under the strip PCB, on the end pads
    for (w = [-2 : 2]) color([0.30, 0.30, 0.32]) wpath([[p[0], sy(k) + w * 2.0, zp], [xi - sg * 1.2, sy(k) + w * CAB_OD, zc - 0.5], [xi, sy(k) + w * CAB_OD, zc], [xo + sg * 0.35, sy(k) + w * CAB_OD, zc],
                                                         [xs - sg * 0.15, sy(k) + w * CAB_OD, zu], [xs + sg * 2.6, sy(k) + w * CAB_OD, zu]], 2 * r);
  }
  // 12 V (16 AWG) from the J1 holes and the bus cable from J2's plug -> plate cable hole (in the back notch) -> up into the module
  j1p = dp(DRV_J1[0]);  j1g = dp(DRV_J1[1]);  pe = dp([DRV_J2 + DRV_PLUG + 1.3, 23]);
  yb = DRV_Y0 + DRV_J2 + DRV_PLUG + 1.4;       // behind the J2 plug
  color([0.85, 0.10, 0.10]) wpath([[j1p[0], j1p[1], zw], [j1p[0] + 1.0, yb, zw], [GROM[0] - 2.4, GROM[1] - 0.5, zw], [GROM[0] - 2.4, GROM[1] - 0.5, Z_LT + 3]], 2.4);
  color([0.10, 0.10, 0.10]) wpath([[j1g[0], j1g[1], zw - 1], [j1g[0] + 1.5, yb + 1.5, zw - 1], [GROM[0] - 0.6, GROM[1] + 1.9, zw - 1], [GROM[0] - 0.6, GROM[1] + 1.9, Z_LT + 3]], 2.4);
  color([0.95, 0.80, 0.20]) wpath([[pe[0], pe[1], DRV_Z0 - 3], [GROM[0] + 2.0, GROM[1] - 1.5, zw + 1], [GROM[0] + 2.0, GROM[1] - 1.5, Z_LT + 3]], 2.2);
}
module topbox(ex = 0) { translate([L / 2, 0, 0]) if (flat) tf_assembled(ex, 1, show_elec); else tb_assembled(ex, 1, show_elec); }

/* =====================================================================
   assembly, explode, section
   ===================================================================== */
BRK = view == "breakout";                 // fully broken-out view: every part apart, fasteners on their axes
EXP = view == "exploded" || BRK;
EXF = BRK ? 1.8 : 1;                      // explode distance factor
SEC = view == "section" || view == "center";
SEC_X = view == "center" ? L / 2 + 0.3 : RIBX[2];
module keep() { translate([-50, -500, -500]) cube([SEC_X + 50, W + 1000, 1000]); }
module P(c, ex = [0, 0, 0], sc = [0.5, 0.5, 0.5]) {
  translate(EXP ? EXF * ex : [0, 0, 0])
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
ECAP = view == "endcap";
module assembly() {
  S("side_L_front") P(C_AL, [0, -70, 0]) sideL(0);
  S("side_L_back") P(C_AL, [0, 70, 0]) sideL(1);
  if (!SEC) {
    S("end_cap_left") translate(ECAP ? [-28, 0, 0] : [0, 0, 0]) P(C_AL2, [-70, 0, 0]) endcap(0);
    S("end_cap_right") P(C_AL2, [70, 0, 0]) endcap(1);
  }
  if (!HIDE_TOP) {
    S("plate") P(C_TOP, [0, 0, 30]) plate();
    if (!SEC) { if (part == "all") P(undef, [0, 0, 30]) plate_under(); S("vhb_tape") P(undef, [0, 0, 45]) vhb(); }
    if (SEC) P(undef, sc = C_VHB) vhb();
    for (i = [0 : NR - 1]) S(str("rib_", i)) translate(ECAP && i == 0 ? [0, 0, 30] : [0, 0, 0]) P(C_AL, [0, 0, 75]) rib(i);
    if (!SEC) for (i = [0 : NR - 1]) S("rib_caps") translate(ECAP && i == 0 ? [0, 0, 30] : [0, 0, 0]) {
      xc = RIBX[i];
      P(C_CAP, [0, -28, 75]) translate([xc, 0, Z_LT]) rib_cap_local();
      P(C_CAP, [0, 28, 75]) translate([xc, W, Z_LT]) mirror([0, 1, 0]) rib_cap_local();
    }
    if (SEC) color(C_CAP) intersection() { for (i = [0 : NR - 1]) rib_caps(i); keep(); }
    if (!flat) S("beam") P(C_AL, [0, 0, 115]) beam();
    if (!SEC && !flat) S("beam_plugs") P(undef, [0, 0, 115]) beam_plugs();
    if (show_box && !ECAP && view != "section") {
      if (SEC) P(undef, sc = [0.2, 0.2, 0.22]) topbox();
      else translate(EXP ? [0, 0, BRK ? 330 : 150] : [0, 0, 0]) topbox(EXP ? (BRK ? 42 : 25) : 0);
    }
  }
  if (!SEC) S("led_strips") P(undef, [0, 0, 18]) strips();
  else intersection() { strips(); keep(); }
  if (!EXP) S("fasteners") P(undef, sc = [0.6, 0.55, 0.4]) fasteners();
  if (!EXP) S("window_feet") color([0.12, 0.12, 0.13]) for (p = WIN_P) translate([p[0], p[1], 0]) window_foot(7.6);   // TPU feet (drawn at the head size)
  if (show_elec && !EXP && !ECAP && view != "section") P(undef, sc = [0.1, 0.4, 0.2]) {
    S("driver_pcb") driver(); S("module_base") grommet(); S("wiring") under_wiring(); S("driver_cover") driver_cover(view == "elec" ? 0.22 : 1); }
  if (show_elec && EXP) translate([0, 0, BRK ? -150 : -22]) { S("driver_pcb") driver(); S("module_base") grommet(); }
  if (show_elec && EXP) translate([0, 0, BRK ? -190 : -40]) S("driver_cover") driver_cover();
  // the see-through window last: OpenCSG hides what is drawn after a transparent part
  if (BRK) fasteners_brk();
  if (view != "elec") P(undef, [0, 0, -55], sc = [0.55, 0.75, 0.95]) S("window") window();
}

/* =====================================================================
   labels
   ===================================================================== */
FONT = "Liberation Sans:style=Bold";
module ltx(p, s, t, h = "left") { color(C_TEXT) translate(p) rotate([90, 0, 90]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltz(p, s, t, h = "center", c = C_TEXT) { color(c) translate(p) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ltb(p, s, t, h = "center", c = C_TEXT) { color(c) translate(p) mirror([0, 1, 0]) linear_extrude(0.4) text(t, size = s, font = FONT, halign = h, valign = "center"); }
module ln(a, b, d = 0.6, c = C_RED) { color(c) hull() { translate(a) cube(d, center = true); translate(b) cube(d, center = true); } }
function f3(v) = round(v * 1000) / 1000;
function f2(v) = round(v * 100) / 100;
function f1(v) = round(v * 10) / 10;
function fin(mm) = str(f3(mm / IN), " in (", round(mm * 10) / 10, " mm)");
function jn(v, i = 0) = i >= len(v) ? "" : str(f3(v[i] / IN), i < len(v) - 1 ? ", " : "", jn(v, i + 1));
function th(d) = atan(d / (LED_Z - Z_W));
function direct(y) = (sin(min(90, th(y - TA))) + sin(min(90, th(W - TA - y)))) / 2;

module beams() {
  d = LED_Z - Z_W;
  X = SEC_X + 1.5;
  for (i = [0 : 3]) {
    y = sy(i);
    color(C_BEAM) translate([X, 0, 0]) rotate([90, 0, 90]) linear_extrude(0.3)
      polygon([[y - 2.5, LED_Z], [y + 2.5, LED_Z], [min(W - TA, y + 2.5 + d * tan(60)), Z_W], [max(TA, y - 2.5 - d * tan(60)), Z_W]]);
  }
  for (i = [0, 3]) { y = sy(i);  sg = i == 0 ? -1 : 1;  ln([X + 1, y + sg * 2.5, LED_Z], [X + 1, y + sg * (2.5 + d * tan(60)), Z_W], 0.4); }
}

module section_labels() {
  X = SEC_X + 3;  s = 2.5;
  ltx([X, W / 2 + 10, Z_B1 + 40], 4.2, str("CROSS-SECTION  ", LTXT, flat ? " flat hood, through the eye-bolt rib (rib 3) at " : " rib-frame hood, through the middle rib at ", f2(SEC_X / IN), " in, seen from the right"), "center");
  ltx([X, W / 2 + 10, Z_B1 + 33], 2.9, "(edge bolts in the cut: through the mitered rib ends; control module and driver not drawn)", "center");
  L0 = -16;
  co = concat(flat ? [[[W / 2 - 4, Z_EYE + 16], 66, "M5 eye bolt in the rib (hang point; no top beam)"],
                      [[TUBE + 8, Z_R1 - 2], 50, str("rib 1/2 in sq. tube, 6.0 in, 45 deg miters; 4 ribs at ", f2(RPITCH / IN), " in")],
                      [[W / 2 - 3, Z_P1 + 1], 42, "eye bolt: rib + spacer + plate, M5 nyloc under"]]
                    : [[[W / 2 - 4, Z_B1 + 16], 66, "M5 eye bolt = beam-rib bolt (hang point)"],
                      [[W / 2 - TUBE / 2 + 1, Z_R1 + TUBE / 2], 58, "top beam 1/2 in sq. tube, top 1.875 in"],
                      [[TUBE + 8, Z_R1 - 2], 50, "rib 1/2 in sq. tube, 6.0 in, 45 deg miters"],
                      [[W / 2 - 3, Z_P1 + 1], 42, "eye bolt: beam + rib + spacer + plate, M5 nyloc under"]], [
        [[EB_U, Z_LT + 3], 34, "edge bolt: M4 button head in the miter, rib + L leg + plate"],
        [[0.6 * IN, Z_P1 + 0.5], 26, "VHB 5952 between top leg and plate"],
        [[1.5 * IN, Z_P0 + 1], 18, "plate 2 mm aluminum, 5.73 in, black top"],
        [[sy(0) - 3, LED_Z + 0.5], 10, "strips on the plate underside, 1.4375 in pitch"],
        [[EB_U, Z_W + 7], 2, "M4 x 12 hex F-F standoff + shim washer"],
        [[TA / 2, Z_W + 15], -6, "side L 3/4 x 3/4 x 1/8 in"],
        [[0.8 * IN, Z_W / 2], -14, "window 1/8 in acrylic, flush, M4 button heads up"]]);
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = concat([[[W / 2 + 4, Z_EYE + 22], 66, str("eye top ~", f2((Z_EYE + 25) / IN), " in")]],
        flat ? [] : [[[W / 2 + TUBE / 2, Z_B1 - 1], 56, str("beam top ", f3(Z_B1 / IN), " in")]], [
        [[W - TUBE - 1, Z_R1 - 1], 48, str("rib top ", f3(Z_R1 / IN), " in, bottom ", f3(Z_LT / IN), " in")],
        [[W / 2 + 4.5, Z_P1 + GAP_R / 2], 40, str("rib-plate gap ", f1(GAP_R), " mm: eye-bolt spacer 1/8 in + 1 mm washer")],
        [[W - 0.6 * IN, Z_P1], 32, str("plate top ", f3(Z_P1 / IN), " in / underside ", f3(Z_P0 / IN), " in")],
        [[sy(3), LED_Z], 24, str("LED face ", f3(LED_Z / IN), " in = ", f3((LED_Z - Z_W) / IN), " in above the window")],
        [[W - EB_U, Z_W + 4], 10, str("standoff space ", f1(SO_L), " mm (12 mm + 0.8 mm washer)")],
        [[W - 0.4 * IN, 0.5], 0, str("window top ", f3(Z_W / IN), " in; 6 mm holes (thermal growth)")]]);
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  for (i = [0 : 3]) ltx([X + 1, sy(i), LED_Z - 4 - (i % 2) * 3.0], 1.8, STRIPS[i][0], "center");
  zz = -12;
  for (i = [0 : 2]) {
    ln([X, sy(i), zz], [X, sy(i + 1), zz], 0.4, C_TEXT);
    for (yy = [sy(i), sy(i + 1)]) ln([X, yy, zz + 2.5], [X, yy, zz - 2.5], 0.4, C_TEXT);
    ltx([X, (sy(i) + sy(i + 1)) / 2, zz - 4.5], 2.3, str(f3(PITCH / IN), " in"), "center");
  }
  ltx([X, W / 2, zz - 12], 2.5, str("strip centers ", jn([for (i = [0 : 3]) sy(i)]), " in from the front face; 120 deg beams (yellow) overlap at the window; outer beam edge (red) ",
      round(th(sy(0) - TA)), " deg to the L foot; direct (Lambertian): outer ", round(direct(sy(0)) * 100), " %, inner ", round(direct(sy(1)) * 100), " %"), "center");
  if (flat) ltx([X, W / 2, zz - 19], 3.2, str("body 6.0 in wide x ", f3(Z_LT / IN), " in at the L, ", f3(Z_R1 / IN), " in over the ribs (the highest point: no top beam), control module ",
      f3(TF_ZF / IN), " in at the lips / ", f3(TF_ZT / IN), " in flat top"), "center");
  else ltx([X, W / 2, zz - 19], 3.2, str("body 6.0 in wide x ", f3(Z_LT / IN), " in at the L, ", f3(Z_R1 / IN), " in over the ribs, ", f3(Z_B1 / IN),
      " in over the beam, control module ", f3(TB_ZF / IN), " / ", f3(TB_ZT / IN), " / ", f3(TB_ZR / IN), " in (front / ridge / back)"), "center");
}

module center_labels_flat() {
  X = SEC_X + 3;  s = 2.5;
  ltx([X, W / 2 + 10, TF_ZT + 42], 4.2, str("CENTER SECTION  ", LTXT, " flat hood, through the control module and the driver (x = ", f2(L / 2 / IN), " in), seen from the right"), "center");
  L0 = -16;
  co = [[[3, TF_ZF + 1.5], 62, str("front: 1/8 in lip on the L, then the ", TF_SL, " deg I/O face (rounded)")],
        [[tf_fy(13), tf_fz(13)], 54, "PWR / MODE / STATUS + NET / + / - (hexagon caps, light pipes)"],
        [[tf_fy(13), TF_PCB1 + 0.5], 46, "tact switches + LEDs on the CONTROL board (parts up)"],
        [[8, TF_PCB0 - 0.2], 38, "board 0.8 mm over the front L leg (insulation tape)"],
        [[30, TF_FLT - 0.6], 30, "base: 1.2 mm floor on the plate, 4 board posts"],
        [[30, DRV_Z0 - 2], 12, "DRIVER under the plate, PCB back on 0.5 mm pad"],
        [[40, DC_ZB + 0.5], 2, "driver cover (printed), on the 4 driver screws"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = [[[W / 2, TF_ZT - 0.5], 62, str("flat top ", f3(TF_ZT / IN), " in = rib top (no top beam)")],
        [[(TF_ANT[0][1] + TF_ANT[1][1]) / 2, TF_ZT - TF_T - 0.3], 54, str("FPC antenna under the top, ", round(TF_ZT - TF_T - TF_ZP), " mm over the plate (U.FL)")],
        [[TF_LEADY - 4, TF_LEADZ - 1], 46, "12 V lead: centered, straight back, on the back floor, clamped in the cowl"],
        [[GROM[1], TF_FLT + 1], 38, "cable bushing in the plate hole: 12 V + bus to the driver"],
        [[W - 3, TF_ZF - 0.5], 30, str("back: ", TF_SL, " deg slope to the 1/8 in lip on the L")],
        [[DRV_Y0 + DRV_LY, DRV_Z0 - 4], 10, str("driver face -> window ", f1(DRV_Z0 - Z_W), " mm (parts <= ", DRV_H, " mm)")]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  ltx([X, W / 2, -10], 3.0, str("module ", 2 * TF_MX, " x ", f1(W), " mm at the foot (", f2(2 * TF_MX / IN), " x 6.0 in), ", f3(TF_ZF / IN), " in lips / ", f3(TF_ZT / IN),
      " in top; held by 4 x M3 from under the plate (the back 2 = the back driver screws); PETG / ASA; driver rev ", DRV_REV, " ", DRV_LY, " x ", DRV_LX, " mm"), "center");
}
module center_labels() {
  X = SEC_X + 3;  s = 2.5;
  ltx([X, W / 2 + 10, TB_TOP + 22], 4.2, str("CENTER SECTION  ", LTXT, ", through the control module and the driver (x = ", f2(L / 2 / IN), " in), seen from the right"), "center");
  L0 = -16;
  co = [[[TB_YF + 8, TB_ZF - 1], 62, str("front roof: edge ", f3(TB_ZF / IN), " in, rounded, top rises to the beam top")],
        [[tb_sy(PN_S, 0) - 1, tb_sz(PN_S, 0)], 54, str(TB_SLOPE, " deg face (front roof): STATUS + 4 staggered diamond buttons + NET")],
        [[tb_sy(PN_S, PN_DEPTH), tb_sz(PN_S, PN_DEPTH)], 46, "panel PCB rev H on 2 posts of the front roof"],
        [[tb_e(TB_SSEAM)[0], tb_e(TB_SSEAM)[1]], 38, "seam: base lip 2.6 mm up the face, roof above"],
        [[tb_sy(PN_J1_S[0], PN_J1_D[1]), tb_sz(PN_J1_S[0], PN_J1_D[1])], 30, "panel J1 plug (on the back, above the buttons)"],
        [[TB_YF + 1.2, Z_P1 + 1], 22, "closed base: 1.2 mm floor on the plate"],
        [[30, DRV_Z0 - 2], 12, "DRIVER under the plate, PCB back on 0.5 mm pad"],
        [[40, DC_ZB + 0.5], 2, "driver cover (printed), on the 4 driver screws"]];
  for (c = co) { ln([X, c[0][0], c[0][1]], [X, L0, c[1]], 0.4); ltx([X, L0 - 2, c[1]], s, c[2], "right"); }
  R0 = W + 16;
  cr = [[[W / 2, Z_B1 - 1], 62, "module top flush with the beam top; roofs screw into base columns"],
        [[W / 2, TB_BRT + 0.5], 54, "beam clamps the base bridge on a 1.5 mm foam pad"],
        [[W / 2 + 3, (TB_BRB + Z_P1) / 2], 46, str("cable tunnel under the beam, ", round(TB_BRB - TB_ZP), " mm (panel <-> brain)")],
        [[W - 40, BR_PCB1 - 1], 38, "BRAIN parts down, clamped by the rear roof screws"],
        [[W - 3, TB_ZR - 1], 30, str("back face ", f3(TB_ZR / IN), " in: 12 V lead through the base wall, roof band above")],
        [[W - EB_U, TB_FLL - 1], 22, "module bolt: back center edge bolt through the base floor"],
        [[DRV_Y0 + DRV_LY, DRV_Z0 - 4], 10, str("driver face -> window ", f1(DRV_Z0 - Z_W), " mm (parts <= ", DRV_H, " mm)")]];
  for (c = cr) { ln([X, c[0][0], c[0][1]], [X, R0, c[1]], 0.4); ltx([X, R0 + 2, c[1]], s, c[2], "left"); }
  ltx([X, W / 2, -10], 3.0, str("module ", TB_L, " x ", f1(TB_W - TB_YF), " mm (", f2(TB_L / IN), " x ", f2((TB_W - TB_YF) / IN), " in), ", f3(TB_ZF / IN), " in front / ", f3(TB_ZT / IN),
      " in ridge / ", f3(TB_ZR / IN), " in back, PETG / ASA; driver rev ", DRV_REV, " ", DRV_LY, " x ", DRV_LX, " mm"), "center");
}

module top_labels() {
  z = (flat ? TF_ZT : TB_TOP) + 30;
  ltz([L / 2, W + 34, z], L_in > 30 ? 18 : 11, str("TOP VIEW - ", LTXT, flat ? " flat hood" : " rib-frame hood", " (front edge at the bottom)"));
  for (p = EYE_P) ltz([p[0], W + 12, z], L_in > 30 ? 9 : 7, "eye bolt");
  ltz([L / 2, -14, z], L_in > 30 ? 10 : 7, flat ? str("4 ribs at ", jn(RIBX), " in (", f2(RPITCH / IN), " in pitch); no top beam; control module in the center bay")
                                                : str("ribs at ", jn(RIBX), " in; control module in the middle third"));
}

module bottom_labels() {
  z = -12;  f = L_in < 30 ? 0.6 : 1;
  ltb([L / 2, W + 40 * f, z], 15 * f, str("BOTTOM VIEW - ", LTXT, ", through the window"));
  for (r = RUNS) ltb([(r[0] + r[1]) / 2, -16, z], 11 * f, str("LED run ", f3((r[1] - r[0]) / IN), " in"));
  ltb([L / 2, -16, z], 9 * f, str("gap ", f3(G / IN)));
  for (k = [0, 1]) ltb([k == 0 ? END / 2 : L - END / 2, -16, z], 6 * f, str(f3(END / IN)));
  ltb([L / 2, -34 * f, z], 9 * f, str(len(EDGE_X), " edge bolts per side at ", jn(EDGE_X), " in (max gap ", f2(maxgap(EDGE_X) / IN), " in); end caps: only the end-rib center bolt"));
}

module elec_labels() {
  z = -8;
  ltb([L / 2, W + 26, z], 4.4, str("CENTER GAP ", f3(G / IN), " in - from below, window removed"));
  ltb([L / 2, W + 18, z], 3.0, "driver PCB back on a 0.5 mm pad against the plate; parts down; printed cover drawn see-through, strip leads out of its side slots");
  ltb([L / 2 + DRV_LX / 2 + 4, DRV_Y0 + DRV_LY / 2, z], 3.4, str("DRIVER rev ", DRV_REV, " ", DRV_LY, " x ", DRV_LX), "left");
  ltb([GROM[0] - 7, GROM[1] + 2, z], 3.0, "cable hole (plate, in the driver back notch): 8 wires up", "right");
  ltb([dp([DRV_J2 + DRV_PLUG, 23])[0] + 12, dp([DRV_J2 + DRV_PLUG, 23])[1] - 4, z], 2.6, "J2 bus plug", "left");
  ltb([dp([102, 32.5])[0] - 4, dp([102, 32.5])[1] - 9, z], 2.6, "J1 12 V", "center");
  ltb([L / 2, -9, z], 3.0, "left run <- feeds -> right run (parallel)");
}

module endcap_labels() {
  module lr(p, sz, t) { color(C_TEXT) translate(p) rotate([0, 0, 225]) linear_extrude(0.4) text(t, size = sz, font = FONT, halign = "center", valign = "center"); }
  lr([3.2 * IN, 0.6 * IN, Z_LT + 60], 4.0, "end rib (lifted): 2 M4 + center bolt");
  lr([-1.2 * IN, -1.2 * IN, -30], 4.0, "end cap 3/4 L, 6.0 in, pulled off");
  lr([-0.6 * IN, 4.4 * IN, Z_LT + 18], 3.6, "tab notched at the ends; held by the end-rib center bolt only");
  lr([1.6 * IN, 6.6 * IN, Z_W - 6], 3.6, "window and plate run under the cap");
}

/* =====================================================================
   cut sheet (2D)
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

module plate_2d() { translate([-PL_X0, -PL_Y0]) plate2d(); }
module window_2d() { difference() { square([L, W]); for (p = WIN_P) c2(p, 6.0); } }
// side L unfolded: lower band = wall (outside view), upper band = top leg from above (fold at y = LA)
module sideL_2d() {
  difference() {
    union() { square([L - 2 * TA, LA]); translate([0, LA]) square([L - 2 * TA, LA]); }
    for (x = EDGE_X) c2([x - TA, LA + EB_U], 4.3);
  }
  if (ANNOT) translate([0, LA - 0.2]) square([L - 2 * TA, 0.4]);
}
// end cap unfolded: lower band = face (outside view), upper band = tab from above (notched)
module cap_2d() {
  difference() {
    union() { square([W, LA]); translate([LA, LA]) square([W - 2 * LA, LA]); }
    c2([W / 2, LA + CAP_X[0]], 4.3);                                         // end-rib center bolt
  }
  if (ANNOT) translate([0, LA - 0.2]) square([W, 0.4]);
}
// rib: side elevation (miters) + top face with holes
module rib_2d(endr) {
  polygon([[0, 0], [W, 0], [W - TUBE, TUBE], [TUBE, TUBE]]);
  translate([0, TUBE + 6]) difference() {
    translate([TUBE, 0]) square([W - 2 * TUBE, TUBE]);
    c2([W / 2, TUBE / 2], endr ? 4.3 : 5.3);
  }
}
module beam_2d() {   // top face
  difference() {
    square([BM_X[1] - BM_X[0], TUBE]);
    for (p = EYE_P) c2([p[0] - BM_X[0], TUBE / 2], 5.3);
  }
}
function cum(v, i) = i <= 0 ? 0 : cum(v, i - 1) + v[i - 1];
module cutsheet() {
  Gp = 1.8 * IN;
  hs = flat ? [PL_W, W, 2 * LA, 2 * TUBE + 6] : [PL_W, W, 2 * LA, 2 * TUBE + 6, TUBE];
  Y = [for (i = [0 : len(hs)]) cum(hs, i) + i * Gp];
  sheet_part([0, Y[0]], PL_X1 - PL_X0, PL_W, "A  Plate - 2 mm (0.080 in) 5052 / 6061, 1 pc (from above, front edge down)",
             str("M4 4.3 mm: edge x = ", jn(EDGE_X), " at y = ", f3(EB_U / IN), " / ", f3((W - EB_U) / IN), "; eye bolts 5.3 mm at x = ", jn([for (p = EYE_P) p[0]]), ", y = 3.0"),
             note2 = str("4.3 mm at x = ", jn([for (p = ENDB_P) p[0]]), ", y = 3.0 (end-rib center bolts, nyloc under); driver: ", flat ? "2 x M3 tap (2.5 mm drill) at the front, 2 x 3.4 mm at the back (shared with the module)" : "4 x M3 tap (2.5 mm drill)", "; cable hole 3/8 in at x = ", f3(GROM[0] / IN), ", y = ", f3(GROM[1] / IN), " in",
                         flat ? str("; module: 2 x 3.4 mm, countersunk from BELOW to 6.3 mm (M3 flat heads flush), at x = ", jn([for (p = MODC_P) p[0]]), ", y = ", jn([MODC_P[0][1]]), " in") : "", "; all x from the hood's left end")) plate_2d();
  sheet_part([0, Y[1]], L, W, "B  Window - 1/8 in clear extruded acrylic, 1 pc, full size",
             str("6.0 mm holes (thermal growth): ", len(WIN_P), " (edge bolts only)"), note2 = "nothing else: the printed driver cover hides the driver") window_2d();
  sheet_part([0, Y[2]], L - 2 * TA, 2 * LA, "C  Side L - 3/4 x 3/4 x 1/8 in, 2 pcs (unfolded: wall below the line, top leg above)",
             flat ? str("top leg: M4 4.3 mm at x = ", jn([for (x = EDGE_X) x - TA]), " in from the L end, ", f3(EB_U / IN), " in from the outer face; countersink all but the rib ones (",
                        jn([for (x = RIB_EX) x - TA]), ")")
                  : str("top leg: M4 4.3 mm at x = ", jn([for (x = EDGE_X) x - TA]), " in from the L end, ", f3(EB_U / IN), " in from the outer face; countersink all but the rib ones (",
                 jn([for (x = RIB_EX) x - TA]), ") and the BACK center one (module bolt)"),
             note2 = "no other holes: the cable hole is in the plate") sideL_2d();
  sheet_part([0, Y[3]], W, 2 * TUBE + 6, flat ? "E  Rib - 1/2 in sq. tube 1/16 wall, 4 pcs: 2 end + 2 eye-bolt (side view + top face)"
                                             : "E  Rib - 1/2 in sq. tube 1/16 wall, 2 middle + 2 end (side view + top face)",
             flat ? str("6.0 in at the bottom, 45 deg miters to 5.0 in at the top; ribs 2 and 3 (x = ", jn([for (p = EYE_P) p[0]]), "): 5.3 at y = 3.0 through both walls (eye bolt)")
                  : str("6.0 in at the bottom, 45 deg miters to 5.0 in at the top; middle: 5.3 at y = 3.0 through both walls (eye bolt only)"),
             note2 = str("end ribs: 4.3 mm through both walls at y = 3.0, centered (center bolt); ALL ribs: 4.3 mm in the bottom wall at y = ", f3(EB_U / IN), " / ", f3((W - EB_U) / IN), " (edge bolts)")) rib_2d(false);
  if (!flat) sheet_part([0, Y[4]], BM_X[1] - BM_X[0], TUBE, "F  Beam - 1/2 in sq. tube 1/16 wall, 1 pc (top face)",
             str(f3((BM_X[1] - BM_X[0]) / IN), " in long, x = ", jn(BM_X), " in from the hood's left end (middle ribs, outer face to outer face); 5.3 mm through both walls at ", jn([for (p = EYE_P) p[0] - BM_X[0]]), " in from the beam end; plug both ends")) beam_2d();
  y6 = Y[len(hs)];
  sheet_part([0, y6], W, 2 * LA, "D  End cap - 3/4 x 3/4 x 1/8 in, 6.0 in, 2 pcs (face below, tab above)",
             str("tab notched 3/4 x 3/4 in at both ends; 4.3 mm at y = 3.0 in, ", f3(CAP_X[0] / IN), " in from the face (end-rib center bolt: the only cap fixing)")) cap_2d();
  yt = y6 + 2 * LA + 3.0 * IN;
  if (view == "cutparts" || view == "cuttext")
    for (p = [[-3 * IN, -1.5 * IN], [L + 30 * IN, yt + 0.5 * IN]]) translate(p) square(0.05);
  if (ANNOT) {
    t2([0, yt - 0.6 * IN], str("AquaLight ", flat ? "flat" : "rib-frame", " hood ", LTXT, " - cut sheet (1:1, mm units). Overall ", f3(L / IN), " x 6.0 x ", f3(Z_LT / IN),
       " in at the L (", f3((flat ? Z_R1 : Z_B1) / IN), flat ? " in over the ribs). Strip runs" : " in over the beam). Strip runs 2 x ", f3(RUN / IN), " in (", RUN / CUT, " x 3 in segments), center gap ", f3(G / IN), " in, strip ends ", f3(END / IN), " in from the end faces."), TXT * 1.3);
    t2([0, yt - 1.7 * IN], str("x from the LEFT end, y from the FRONT face. Clearance M4 4.3 mm, M5 5.3 mm, window 6.0 mm. Ribs at ", jn(RIBX), " in. Strip centers ",
       jn([for (i = [0 : 3]) sy(i)]), " in."), TXT);
  }
}

/* =====================================================================
   view dispatcher
   ===================================================================== */
if (view == "assembled" || view == "exploded" || view == "breakout") assembly();
else if (view == "section") { assembly(); beams(); section_labels(); }
else if (view == "center")  { assembly(); if (flat) center_labels_flat(); else center_labels(); }
else if (view == "endcap")  { intersection() { assembly(); translate([-200, -100, -50]) cube([200 + 3.2 * IN, W + 200, 300]); } endcap_labels(); }
else if (view == "top")     { assembly(); top_labels(); }
else if (view == "bottom")  { assembly(); bottom_labels(); }
else if (view == "elec")    { assembly(); elec_labels(); }
else if (view == "drvcover") driver_cover_print();
else if (view == "ribcap")   rib_cap_print();
else if (view == "foot")     window_foot_print();
else if (view == "ribcapd")  ribcap_detail();
else if (view == "cutsheet" || view == "cutparts" || view == "cuttext" || view == "cutdxf") cutsheet();

echo(str("DRVCOVER y=", DC_Y, " x=+-", DC_XO, " bottom_z=", f1(DC_ZB), " edge_z=", f1(DC_ZE), " depth=", f1(Z_P0 - DC_ZB), " side_wall=", f1(Z_P0 - DC_ZE),
         " to_window=", f1(DC_ZB - Z_W), " head_proud=", 1.8 - DC_HEAD, " screw_tip_below_plate_top=", f1(Z_P1 - (DC_ZB + DC_HEAD + DC_SCR)), " to_strip_end=", f1(G / 2 - DC_XO)));
echo(str("DIMS L=", L_in, " LTXT=", LTXT, " Z: win_top=", f3(Z_W / IN), " L_top=", f3(Z_LT / IN), " legU=", f3(Z_LU / IN), " plate=", f3(Z_P0 / IN), "-", f3(Z_P1 / IN),
         " LED=", f3(LED_Z / IN), " LED_above_win=", f3((LED_Z - Z_W) / IN), "in/", f1(LED_Z - Z_W), "mm rib_top=", f3(Z_R1 / IN), " beam_top=", f3(Z_B1 / IN),
         " box_top=", f3(TB_TOP / IN), " RIB_GAP=", f1(GAP_R), "mm STANDOFF_SPACE=", f1(SO_L), "mm DRV_FACE_TO_WIN=", f1(DRV_Z0 - Z_W), "mm",
         " RUN=", f3(RUN / IN), " SEGS=", RUN / CUT, " END=", f3(END / IN), " RUNS=", [for (r = RUNS) [f3(r[0] / IN), f3(r[1] / IN)]], " GAP=", f3(G / IN),
         " RIBX=", jn(RIBX), " EDGE_X=", jn(EDGE_X), " N_EDGE=", 2 * len(EDGE_X), " MAXGAP=", f2(maxgap(EDGE_X) / IN),
         " N_WIN_SCREWS=", len(WIN_P), " CAP_X=", jn(CAP_X), " BEAM=", jn(BM_X), " ENDBOLT_LEN=", f1(Z_R1 - Z_P0 + 6),  " EYE=", jn([for (p = EYE_P) p[0]]),
         " BOXB=", jn([for (p = BOXB_P) p[0]]), " GROM=", [f3(GROM[0] / IN), f3(GROM[1] / IN)], " DRV=", [f1(DRV_X0), DRV_Y0, DRV_LX, DRV_LY], " DRV_BACK=", DRV_Y0 + DRV_LY, " PLUG_END=", DRV_Y0 + DRV_J2 + DRV_PLUG,
         " HOLE_TO_PLUG_Y=", f1(GROM[1] - GROM_D / 2 - (DRV_Y0 + DRV_J2 + DRV_PLUG)), " DRV_NOTCH_TO_STANDOFF=", f1(DRV_NF - 7 / cos(30) / 2),
         " COVER_WRAP_TO_HOLE=", f1(W - EB_U - SO_CL - DC_T - (GROM[1] + GROM_D / 2)), " HOLE_TO_RUN=", f1(GROM[0] - GROM_D / 2 - RUNS[0][1]),
         " STRIPS_Y=", jn([for (i = [0 : 3]) sy(i)]), " LIP_ANGLE=", f1(th(sy(0) - TA)), " DIRECT=", [for (i = [0 : 3]) round(direct(sy(i)) * 1000) / 10],
         " BEAM_FOOT=", f3(2 * (LED_Z - Z_W) * tan(60) / IN), " PLATE=", f3((PL_X1 - PL_X0) / IN), "x", f3(PL_W / IN),
         " BOX_X=", [f2((L / 2 - MOD_HL) / IN), f2((L / 2 + MOD_HL) / IN)], " RIB_FACES_MID=", [f2((RIBX[1] + TUBE / 2) / IN), f2((RIBX[2] - TUBE / 2) / IN)]));
// machine-readable summary for render.py --length (key=value; lists in inches from the LEFT end face)
echo(str("BUILD|L_in=", L_in, "|LTXT=", LTXT, "|L_mm=", f1(L), "|side_L_in=", f3((L - 2 * TA) / IN), "|plate_in=", f3((PL_X1 - PL_X0) / IN), " x ", f3(PL_W / IN),
         "|window_in=", f3(L / IN), " x ", f3(W / IN), "|beam_in=", flat ? "none" : f3((BM_X[1] - BM_X[0]) / IN), "|beam_x=", jn(BM_X), "|ribs_x=", jn(RIBX), "|ribs_n=", NR, "|flat=", flat,
         "|eye_x=", jn([for (p = EYE_P) p[0]]), "|endbolt_x=", jn(CAP_X), "|edge_x=", jn(EDGE_X), "|edge_n=", len(EDGE_X), "|edge_maxgap=", f3(maxgap(EDGE_X) / IN),
         "|side_L_holes=", jn([for (x = EDGE_X) x - TA]), "|segs=", RUN / CUT, "|run_in=", f3(RUN / IN), "|runs_x=", jn([RUNS[0][0], RUNS[0][1], RUNS[1][0], RUNS[1][1]]),
         "|gap_in=", f3(G / IN), "|end_in=", f3(END / IN), "|driver_x=", jn([DRV_X0, DRV_X0 + DRV_LX]), "|grom_x=", f3(GROM[0] / IN), "|grom_y=", f3(GROM[1] / IN),
         "|module_x=", jn([L / 2 - MOD_HL, L / 2 + MOD_HL]), "|center_x=", f3(L / 2 / IN), "|modcol_x=", flat ? jn([for (p = MODC_P) p[0]]) : "", "|modcol_y=", flat ? jn([MODC_P[0][1]]) : "", "|drvback_x=", jn([DRV_HP[3][0], DRV_HP[2][0]]), "|drvback_y=", f3(DRV_HP[2][1] / IN)));
