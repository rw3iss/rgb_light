// MOCKUP: printed beam-end hanger (replaces the M5 eye bolt + beam end plug). Not in the hood model yet.
// The cap sits on the beam end over the middle rib, a heat-set M5 insert takes an M5 bolt from under the plate,
// the hanging cable ends in a crimped stop sleeve that slides into a pocket in the cap from the inboard end.
include <hood_rib.scad>
mview = "both";            // both | cut
HX   = RIBX[1];            // bolt axis (middle-rib center)
HY   = W / 2;
HC_W = TUBE + 2 * 1.6;     // over the beam + 1.6 mm skirts
HC_H = 7.5;                // crown over the beam top
HC_X0 = BM_X[0] - 1.6;     // end wall in front of the beam end
HC_X1 = BM_X[0] + 28;
SL_X  = HC_X1 - 7;         // stop-sleeve pocket (sleeve 4 x 6 mm on 1.5 mm cable)
module hc_slice(h) {       // cross-section (y, z) at crown height h
  hull() { translate([-HC_W / 2, Z_B1 - 4]) square([HC_W, 4]); if (h > 0) translate([0, Z_B1]) scale([HC_W / 2, h]) circle(1, $fn = 48); }
}
module sl(x, h, z0 = 0) { translate([x, HY, 0]) rotate([90, 0, 90]) linear_extrude(0.01) translate([0, z0]) hc_slice(h); }
module hanger_cap() {
  difference() {
    union() {
      hull() { sl(HC_X0, HC_H - 1.5); sl(HC_X0 + 3, HC_H); sl(HC_X1 - 9, HC_H); sl(HC_X1 - 0.01, 2.5); }
      translate([HC_X0, HY - HC_W / 2, Z_R1 + 0.4]) cube([1.6, HC_W, Z_B1 - Z_R1 - 0.4]);   // end wall over the beam end
      translate([BM_X[0], HY - TUBE / 2 + TUBE_T + 0.15, Z_R1 + TUBE_T + 0.15]) cube([6, TUBE - 2 * TUBE_T - 0.3, TUBE - 2 * TUBE_T - 0.3]);   // tongue into the beam
    }
    translate([BM_X[0] - 0.01, HY - TUBE / 2 - 0.1, Z_R1 - 1]) cube([HC_X1, TUBE + 0.2, Z_B1 - Z_R1 + 1]);   // the beam itself
    translate([HX, HY, Z_B1 - 0.01]) cylinder(d = 6.4, h = 6.5, $fn = 24);                  // M5 heat-set insert, 6.5 deep
    translate([SL_X, HY, Z_B1 + 3.2]) rotate([0, 90, 0]) cylinder(d = 4.6, h = 20, $fn = 24);     // sleeve pocket, open to the inboard end
    translate([SL_X - 2.3, HY - 1.1, Z_B1 + 3.2]) cube([20, 2.2, 10]);                          // cable slot
  }
}
module hanger_cap_real() { intersection() { hanger_cap(); translate([HC_X0 - 1, 0, Z_R1]) cube([HC_X1, W, 40]); } }
module mbeam() { intersection() { beam(); translate([BM_X[0] - 1, 0, 0]) cube([50, W, 100]); } }
module mrib()  { intersection() { rib(1); translate([0, HY - 45, 0]) cube([L, 90, 100]); } }
module stack(cut = false) {
  module c() { if (cut) intersection() { children(); translate([-500, HY, -500]) cube([1000, 500, 1000]); } else children(); }
  c() color(C_AL) mbeam();
  c() color(C_AL) mrib();
  c() color(C_TOP) intersection() { plate(); translate([HX - 30, HY - 45, 0]) cube([70, 90, 50]); }
  c() color([0.09, 0.09, 0.10]) hanger_cap_real();
  color(C_BRASS) c() translate([HX, HY, Z_B1 + 0.3]) difference() { cylinder(d = 6.4, h = 5.8, $fn = 24); cylinder(d = 5, h = 6, $fn = 16); }
  color(C_NYL) c() translate([HX, HY, Z_P1]) cylinder(d = 9, h = GAP_R, $fn = 24);                  // spacer (as now)
  color(C_DARK) c() { translate([HX, HY, Z_P0 - 2.8]) cylinder(d = 9.5, h = 2.8, $fn = 24);           // M5 x 40 button head under the plate
                      translate([HX, HY, Z_P0]) cylinder(d = 5, h = Z_B1 - Z_P0 + 5.5, $fn = 16); }
  color(C_STEEL) { translate([SL_X, HY, Z_B1 + 3.2]) rotate([0, 90, 0]) cylinder(d = 4, h = 6, $fn = 20);   // stop sleeve
                   translate([SL_X + 3, HY, Z_B1 + 3.2]) cylinder(d = 1.5, h = 70, $fn = 10); }             // 1.5 mm cable, up
}
if (mview == "both") {
  translate([-HX, -HY, 0]) stack();
  translate([-HX + 95, -HY, 0]) stack(true);
  color(C_TEXT) for (t = [[0, "printed beam-end hanger"], [95, "cut at the bolt axis"]])
    translate([t[0] + 5, -55, Z_P0 - 8]) rotate([60, 0, 0]) linear_extrude(0.4) text(t[1], size = 4.2, font = FONT, halign = "center");
}
