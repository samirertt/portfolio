// Tunable values for stop 1. Coordinates are world units (antenna model origin at the base).
export const PIVOT = [0, 3.5405, 0]; // azimuth + elevation pivot of the antenna

// Elevation is a rotation about -Z through PIVOT, azimuth about +Y.
// The dish boresight at rest (elevation 0) is local -X so a positive elevation raises it.
export const ELEV_AXIS_SIGN = -1;
export const BORESIGHT = [-1, 0, 0];

// Where the dish ends up when it faces the satellite.
export const SAT_AZ_DEG = -62;
export const SAT_EL_DEG = 58;

// Antenna parts the camera visits, in order. `anchor` is where the part sits,
// `cam` where the camera stands, both in world space. Edit these to match the real model.
// Add more entries to extend the tour (text lives in index.html, panel id must match).
export const TOUR = [
  {
    id: 'plc',
    label: 'PLC',
    anchor: [0.95, 3.15, 1.15],
    cam: [3.4, 4.0, 4.6],
  },
  {
    id: 'motors',
    label: 'Motors',
    anchor: [0.0, 2.85, -0.1],
    cam: [-3.6, 2.6, 3.8],
    // second highlight (elevation motor) shown together with the first
    extraAnchors: [[0.0, 3.54, -1.05]],
  },
];

export const CAMERA = {
  intro: { pos: [-12.5, 3.6, 7.5], look: [0, 3.9, 0] },
  overview: { pos: [10, 6.5, 11], look: [0, 4.5, 0] },
};
