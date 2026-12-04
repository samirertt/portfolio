# CAD inventory

CAD files live on Samir's PC and are **not committed to this repo**. This file records what exists and what each needs before it can go on the web. Last updated 2026-12-04.

## Antenna

Location: `C:\Users\samir.erturk\Documents\imu_antenna` (STEP, simulation meshes, URDF).

| Source | Content | Size |
| --- | --- | --- |
| STEP (3 files) | Full CAD | 10.6 MB, 67 MB, 429 MB |
| `simulation/meshes` body | 295 STL files | about 12 MB |
| `simulation/meshes` pedestal | 145 STL files | about 6 MB |
| `simulation/meshes` reflector | 2752 STL files | about 151 MB |

Notes:

* No lighter antenna mesh exists.
* Joint chain (from the URDF): azimuth about Z, elevation about Y, hinge chain pedestal, then body, then reflector.
* Motion in the site: the whole antenna tilts from horizon to sky, and the reflector also moves on its own.
* Plan: merge the STLs into 3 meshes (pedestal, body, reflector), decimate, and export a GLB with named nodes. Target is under 5 MB for the GLB, ideally with Meshopt or Draco compression.
* [OPEN] Antenna public clearance: confirm the design is cleared to show publicly.

## SPARK

Location: `C:\Users\samir.erturk\Documents\spark` (a git repo with docs PDFs).

| Source | Content | Size |
| --- | --- | --- |
| `simulation/mujoco/assets` | 10 STL files (there is also a copy of 11 STLs in `model/CAD`) | about 31 MB |

Notes:

* Movements needed: hip_left, hip_right, knee_left, knee_right and the wheels, taken from `spark_6motor.xml`.
* Plan: decimate the STLs, keep one node per moving part, export a GLB with named joints.
* Check whether the model uses the waist part or the Torso part, and keep only the one that is used.
* [OPEN] Whether to show SPARK's lidar and camera.

## Rules

* Do not commit CAD files (STEP, STL, GLB source) to this repo until Samir says so. Only optimised web assets will be added, at build time.
* Confidentiality: nothing from the defence jobs goes in these assets.
