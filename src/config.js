// Tunable values for stop 1. Coordinates are world units (antenna model origin at the base).
export const PIVOT = [0, 3.5405, 0]; // azimuth + elevation pivot, in model coordinates
export const LIFT = 1.468; // model base sits at y = -1.468; antenna root is lifted so it stands on the ground

// Elevation is a rotation about -Z through PIVOT, azimuth about +Y.
// The real model's dish points at the zenith (+Y) with the joint at 0. Elevation here is the true
// elevation above the horizon, so the joint angle is (90deg - elevation) and the dish points +X at el 0.
export const ELEV_AXIS_SIGN = -1;
export const BORESIGHT = [0, 1, 0];
export const BEAM_START_Y = 4.3; // beam leaves the feed horn, pivot-relative along the boresight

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
    // grey enclosures hanging on the pedestal just under the azimuth drive (at z = +/-0.7)
    anchor: [0.0, 3.7, 0.7],
    cam: [-2.6, 4.2, 3.8],
  },
  {
    id: 'motors',
    label: 'Motors',
    anchor: [0.0, 4.75, 0.0], // azimuth drive (blue unit on top of the pedestal)
    cam: [-4.2, 5.6, 3.6],
    extraAnchors: [[0.0, 5.05, 0.5]], // elevation drive on the yoke
  },
];

export const CAMERA = {
  intro: { pos: [17, 4.6, 7], look: [0, 5.2, 4] },
  overview: { pos: [-15, 9, 6], look: [0, 6.5, 2] },
};

// ---- stops 2 to 4
export const SAT_D = 1250; // satellite distance along the beam from the pivot
export const HELI_D = 330; // helicopter distance along the beam
export const TERRAIN_Z = -250; // SPARK terrain patch centre (world z)
export const TOTAL_UNITS = 330; // timeline length; stop 1 = 0..100, stop 2 = 100..170, stop 3 = 170..230, stop 4 = 230..330
