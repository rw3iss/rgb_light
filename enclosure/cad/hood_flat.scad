// =====================================================================
//  AquaLight FLAT hood: hood_rib.scad with flat = true
//    4 ribs at equal pitch, no top beam, M5 eye bolts in ribs 2 and 3,
//    edge bolts at the ribs + the middle of each rib bay (7 per side),
//    low control module (topbox_flat.scad) in the center bay, held by the back
//    center edge bolt + 2 M3 screws through the plate.
//  Same views and parameters as hood_rib.scad (-D 'view="..."' -D L_in=...).
// =====================================================================
include <hood_rib.scad>
flat = true;
