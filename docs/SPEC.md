# Build spec: stops 1 to 4

Status: building, one stop at a time. Stop 1 is built first. Stops 2 to 4 are specified here and built after Sam reviews stop 1.
Everything not confirmed by Sam stays marked [OPEN]. Text for all panels is placeholder until Sam writes it.

## Global

* Stack: Vite, Three.js, GSAP ScrollTrigger, Lenis. Vanilla JS, no framework.
* One fixed WebGL canvas behind a tall scroll container. Total scroll progress 0..1 is split into stops; each stop owns a range and its own timeline.
* Look: near-black navy (#05070f), two parallax star layers, one accent colour (cyan #38e8ff) used only for signal, lock states and highlights. Small telemetry readouts (azimuth, elevation, error, link state) in monospace.
* Text lives in real HTML panels over the canvas, not in the canvas. A full plain-text version of the content sits in the page for crawlers, no-WebGL and reduced-motion visitors.
* Models load from `public/models/`, which is gitignored. Missing models fall back to simple procedural geometry with the same node hierarchy, so the site always runs.
* Confidentiality: nothing from defence work beyond role titles and generic descriptions. Antenna GLBs are never committed ([OPEN] public clearance).
* Rule of thumb for scroll length: about 100vh of scroll per beat, so a beat takes 1 to 2 seconds of wheel scrolling.

## Route

1. Earth, Profen antenna control station
2. Climb through the atmosphere, Uludoğan helicopter
3. Satellite, education
4. Back down to Earth, SPARK on rough terrain

After SPARK: [OPEN], left out for now.

## Stop 1: Earth, Profen (BUILT FIRST)

Role: Control Design Engineer, Profen Savunma Sanayi, since July 2025.

Scene
* Dark ground disc with a faint grid, horizon glow, antenna at the centre, stars above.
* Antenna rig. Nodes: `pedestal` (static), `body` (azimuth about +Y through the pivot (0, 3.5405, 0)), `reflector` (azimuth with the body plus its own elevation about -Z through the same pivot). Hierarchy: azimuth group, elevation group nested inside it, so elevation always follows azimuth.
* Real model: `public/models/antenna/antenna.glb` (nodes named pedestal, body, reflector) or three files `pedestal.glb`, `body.glb`, `reflector.glb`. Anything else falls back to placeholder geometry.

Beats (scroll 0 to 1 across stop 1)
1. Intro (0 to 0.14): antenna at rest, dish at the horizon. Name, title, one-line headline. Small readout shows AZ 000, EL 000.
2. PLC tour (0.14 to 0.36): camera glides to the PLC cabinet on the body. Panel: what Sam did on the PLC. Placeholder text.
3. Motor tour (0.36 to 0.56): camera moves to the azimuth and elevation motors. Panel with placeholder text. More parts can be added later by adding an entry to the tour list in `src/config.js`.
4. Acquire (0.56 to 0.76): camera pulls back. Antenna slews to face the satellite (azimuth to the satellite bearing, elevation to about 55 degrees). Readouts run, tracking error falls to zero, LOCK indicator lights.
5. Link (0.76 to 1.0): a cyan beam grows from the dish toward the satellite. Camera lifts off and flies along the beam. End of stop 1: handoff point to stop 2.

Control-work animation: the tour of real parts plus the tracking-error readout during Acquire. Real vs illustrative values is [OPEN]; readouts are illustrative for now.

Not in stop 1: helicopter, satellite, SPARK, route map beyond a simple progress indicator, audio.

## Stop 2: Atmosphere climb, Uludoğan helicopter

Role: Autonomous Systems Engineer, Uludoğan Savunma Sanayi Teknoloji A.Ş., Feb to Jul 2025.

* Camera continues up the beam. Sky gradient fades from horizon blue-black to space; thin cloud layers pass by as translucent planes.
* A small generic low-poly helicopter (procedural, no CAD) sits beside the beam with slowly spinning rotor. Camera eases around it.
* Panel: role, dates, generic one-line description. Text from Sam, confidentiality check first.
* Exit: helicopter drops away, Earth curve appears below, stars brighten.

## Stop 3: Satellite, education

* Quiet stop. Stylised satellite (box body, two solar panels, small dish) at the end of the beam. Camera orbits it slowly.
* Panel: B.S. Computer Engineering, Kadir Has University, Istanbul. What Sam studied: [OPEN] list of subjects, graduation year.
* Beam ends at the satellite's dish. Exit: camera turns back toward Earth.

## Stop 4: Back down to Earth, SPARK

* Camera descends along a different path (not the beam) toward a rough-terrain patch (procedural noise displacement, dark).
* SPARK from `public/models/spark/spark.glb` (hip, shin and wheel nodes), fallback blocky biped. Gitignored until cleared.
* Animation: balancing on wheels, hips and knees move, wheels spin, small terrain bumps. All joints animated. Lidar and camera display [OPEN].
* Panel: what it is, what Sam built, hardware callouts (to be confirmed by Sam).
* Stops after SPARK: [OPEN].

## Fallbacks and accessibility

* `prefers-reduced-motion` or no WebGL: skip the canvas, show the classic page (all stops as plain sections).
* Pixel ratio capped at 2, antialias off on small screens.
* All panel text is also present in the `#classic` section for search engines.
