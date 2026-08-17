// GENERATED from OpenStreetMap data (scratchpad/gen_geodata.py).
// Scene coordinates: x = east, z = south, in meters, origin = Tillman Hall.
// Road geometry & building sites (c) OpenStreetMap contributors, ODbL.

/* Real street centerlines, simplified. */
export const ROADS = [
  { name: "Old Greenville Highway", pts: [[-963,-242],[-828,-283],[-653,-304],[-266,-284],[-40,-253],[76,-191],[132,-128]] },
  { name: "Avenue of Champions", pts: [[-921,93],[-651,64],[-545,27],[-450,20]] },
  { name: "South Palmetto Boulevard", pts: [[-394,389],[-317,408],[-141,472],[-1,490]] },
  { name: "South Palmetto Boulevard", pts: [[-351,400],[-354,392],[-391,379]] },
  { name: "Fort Hill Street", pts: [[33,164],[-35,159],[-76,174],[-122,180],[-378,151],[-399,154]] },
  { name: "Calhoun Drive", pts: [[-123,295],[-145,305],[-164,303],[-162,290],[-4,309],[13,304],[35,144],[59,82],[97,25],[194,34],[222,23]] },
  { name: "Williamson Road", pts: [[-292,855],[-237,731],[-234,673],[-251,626],[-303,566],[-318,531],[-319,388],[-501,-123],[-517,-194],[-515,-300]] },
  { name: "McMillan Road", pts: [[1240,320],[1137,324],[897,359],[818,389],[703,450],[524,485],[483,489],[443,481],[392,424],[272,427],[202,450]] },
  { name: "College Avenue", pts: [[43,-212],[-0,-344],[-0,-383],[242,-954],[340,-1207]] },
];

/* Real building sites for the background halls: [x, z, w, d, floors, opts, rotY]. */
export const FILL_SITES = [
  [88, 123, 70, 26, 4, {}, 0.0],   // Brackett Hall
  [62, 197, 40, 22, 3, {}, 0.0],   // Hardin Hall
  [218, 329, 56, 26, 4, { pale: true }, 0.0],   // Daniel Hall
  [336, 368, 52, 26, 4, {}, 0.35],   // Edwards Hall
  [139, 684, 66, 44, 2, { flat: true, pale: true }, 0.0],   // Brooks Center
  [575, 292, 34, 30, 9, { flat: true, pale: true }, 0.0],   // Byrnes Hall
  [461, 225, 34, 30, 9, { flat: true, pale: true }, 0.0],   // Barnett Hall
  [-29, -89, 44, 20, 3, {}, 0.0],   // Godfrey Hall
  [-25, -161, 46, 24, 3, { redRoof: true }, 0.4],   // Holtzendorff Hall
  [-111, -58, 40, 20, 3, {}, 0.0],   // Bowen Hall
  [-158, -64, 40, 20, 3, {}, 0.0],   // Bradley Hall
  [-106, -104, 40, 20, 3, {}, 0.0],   // Donaldson Hall
  [-391, -69, 84, 50, 3, { flat: true }, 0.0],   // Fike Recreation
  [-971, 96, 70, 40, 3, { flat: true, pale: true }, 0.0],   // Jervey Athletic
  [-154, 522, 60, 34, 4, { pale: true }, 0.0],   // Fluor Daniel EIB
  [-42, 442, 44, 24, 3, {}, 0.0],   // Freeman Hall
  [-249, 483, 46, 24, 3, {}, 0.0],   // Earle Hall
  [-127, 146, 30, 24, 7, { flat: true }, 0.0],   // Holmes Hall
  [370, 9, 60, 24, 5, { flat: true, pale: true }, -0.3],   // Douthit Hills A
  [420, -41, 60, 24, 5, { flat: true, pale: true }, -0.3],   // Douthit Hills B
  [483, 3, 60, 24, 5, { flat: true, pale: true }, -0.3],   // Douthit Hills C
  [208, -159, 40, 24, 2, { redRoof: true }, 0.0],   // Alumni Center
];

