// Real-world georeferencing. The scene is a local tangent plane centered on
// Tillman Hall: +x = east, +z = south, one unit = one meter. Every landmark
// below is its actual OpenStreetMap position, so the model sits true over
// satellite imagery of campus.

export const ORIGIN = { lat: 34.680089, lon: -82.837522 };   // Tillman Hall

const M_PER_DEG_LAT = 110940;
const M_PER_DEG_LON = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180);

/** lat/lon -> scene [x, z]. */
export function project(lat, lon) {
  return [
    (lon - ORIGIN.lon) * M_PER_DEG_LON,
    -(lat - ORIGIN.lat) * M_PER_DEG_LAT,
  ];
}

/** scene [x, z] -> lat/lon (used by the tile layer). */
export function unproject(x, z) {
  return [
    ORIGIN.lat - z / M_PER_DEG_LAT,
    ORIGIN.lon + x / M_PER_DEG_LON,
  ];
}

/* Surveyed positions ((c) OpenStreetMap contributors, ODbL). */
const LATLON = {
  tillman:     [34.680089, -82.837522],
  bowman:      [34.680820, -82.836428],
  sikes:       [34.679317, -82.835110],
  cooper:      [34.676661, -82.836333],
  pond:        [34.677431, -82.836361],
  watt:        [34.676069, -82.836886],
  hendrix:     [34.676256, -82.832328],
  forthill:    [34.677986, -82.838972],
  amphitheater:[34.678223, -82.836089],
  carillon:    [34.679478, -82.835915],
  stadium:     [34.678766, -82.843461],
  rock:        [34.678955, -82.842201],
  littlejohn:  [34.680187, -82.846473],
  esso:        [34.682961, -82.846295],
  tigertown:   [34.683310, -82.837364],
};

/** Scene position for every landmark: GEO.tillman = {x, z}. */
export const GEO = {};
for (const [key, [lat, lon]] of Object.entries(LATLON)) {
  const [x, z] = project(lat, lon);
  GEO[key] = { x, z };
}
