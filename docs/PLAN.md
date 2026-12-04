# 3D Portfolio Website: Full Detailed Plan

Owner: Samir Ertürk
Status: PLANNING ONLY. No code is written until Samir says to start.
Last updated: 2026-12-04

Legend used below:

* [DECIDED] Samir said it or confirmed it.
* [PROPOSED] Claude's suggestion, not yet confirmed.
* [OPEN] Still needs an answer.

## Decisions since the original plan (2026-12-04)

These come from inspecting Samir's CAD folders and override or sharpen the sections below. Details are in [CAD-INVENTORY.md](CAD-INVENTORY.md).

* [DECIDED] Antenna motion on Earth: the whole antenna tilts, and the reflector also moves on its own. Joint chain is azimuth about the Z axis and elevation about the Y axis (hinge chain pedestal, body, reflector).
* [DECIDED] SPARK needs all of its movements: hip_left, hip_right, knee_left, knee_right and the wheels (from `spark_6motor.xml`).
* [DECIDED] No lighter antenna mesh exists, so the antenna needs merging and decimation before it can go on the web.
* [OPEN] Antenna public clearance: is the antenna design cleared to show publicly?
* [OPEN] Whether to show SPARK's lidar and camera.
* Related research notes: [research-ideas.md](research-ideas.md) and the research report https://claude.ai/artifact/X9oqQTCkx4nQqPjCWwQdhb

---

## 1. Purpose and audience

* A professional 3D portfolio website. [DECIDED]
* Audiences: employers and clients. [DECIDED]
* Everything from the CV should be present and shown through animation rather than plain text blocks. [DECIDED]
* Field and identity: control engineer, antennas as a field. [DECIDED]

What this implies for design [PROPOSED]:

* Employers skim fast, so every stop needs a one-line headline that works even if the visitor never reads the details.
* Clients want to know what you can build for them, so there should be a clear contact or "work with me" end point.
* The experience must stay usable if the 3D fails or is skipped (see section 9, fallbacks).

## 2. Look and feel [DECIDED]

* Dark theme with a space background.
* Animation is driven by scrolling.
* Scrolling feels like travelling through space.
* Each part of the CV is a stop along the route.

Style suggestions [PROPOSED]:

* Near-black navy background, not pure black, with a faint star field and slow parallax so depth is felt while scrolling.
* One accent colour for the signal link and interactive highlights (for example a cyan or amber line), used consistently so the visitor learns that "glowing line = signal = the thread of the story".
* Clean sans-serif typography with large headings and short text, since the 3D scene is the star.
* Subtle HUD or telemetry-style details (small coordinates, bearing, elevation readouts) that fit both the antenna theme and the control engineering identity.

## 3. The journey, scene by scene

### Scene 1: Earth ground scene (the antenna) [DECIDED]

What Samir described:

* The first scene is a close-up of the antenna, using the antenna CAD model.
* The antenna begins pointing at the ground or horizon. As the visitor scrolls, the whole antenna tilts up and faces the sky.
* This is the antenna turning to face space. It is not the X-Y mechanism moving on its own. (See the update above: the reflector also moves on its own.)
* Layer 1 on this scene: name and general information appear while the antenna is animating.
* Layer 2 on this scene: Samir's control engineering work is animated on the Earth scene, on the antenna itself.
* Once the antenna is facing space and locked on, the signal link takes the visitor up to the satellite.

Open details [OPEN]:

* What exactly the control work animation shows (see section 5).
* Which parts of the antenna model move beyond the overall tilt, if any. (Partly answered above: the reflector moves on its own.)
* How the "general information" appears: floating text beside the antenna, a name that assembles itself, a HUD panel, and so on.
* What surrounds the antenna: a horizon and terrain, a night sky already filled with stars, a ground station building, nothing but a dark plane.

Ideas [PROPOSED]:

* Opening frame: antenna low and pointing at the horizon, camera close, name in large type with title below.
* As scroll begins: antenna rises, small readouts show elevation angle increasing.
* When the antenna locks: the readout reaches its target, a short "LOCK" indicator appears, and the signal line begins to grow upward.

### Transition A: signal link to the satellite [DECIDED]

* After the antenna faces space, a signal link carries the visitor from the ground up to the satellite.
* The scroll position controls how far the camera has travelled along the beam.

Ideas [PROPOSED]:

* Camera rides along the beam, passing through thin atmosphere layers and then out past the curve of the Earth.
* The Earth shrinks behind as the satellite grows ahead.
* Control-engineering readouts (signal strength, tracking error) could stay visible on screen during the climb to tie the theme together.

### Scene 2: Satellite (education) [DECIDED]

* At the satellite, Samir's education is shown: Kadir Has University and the Computer Engineering degree, plus what he studied (not what he did).
* Apart from that, the satellite is a quiet stop. Samir said he had not planned it further and it could simply pause there. [OPEN: anything extra?]

Content to include [from the profile]:

* B.S. in Computer Engineering, Kadir Has University, Istanbul. Graduated.
* [OPEN] Which subjects, courses, specialisations or focus areas Samir wants to list under "what I studied".
* [OPEN] Graduation year and whether to show grades or honours.

Ideas [PROPOSED]:

* The satellite body could be a stand-in "card" for the degree: the visitor orbits it slightly, and the study topics appear as labelled modules on its solar panels or antennas.
* Keep it short, since education is a quick stop before the main work.

### Scene 3 and beyond: through space [DECIDED in outline]

* After the satellite the journey continues through space.
* SPARK (a wheeled balancing biped robot) is a main stop. [DECIDED]
* Other projects and other information are spread out along the rest of the route. [DECIDED]
* Order and exact content: [OPEN].

Candidate stops, to be confirmed against the CV [PROPOSED]:

1. Work experience: Control Design Engineer at Profen Savunma Sanayi (since July 2025).
2. Work experience: Autonomous Systems Engineer at Uludoğan Savunma Sanayi Teknoloji A.Ş. (Feb to Jul 2025).
3. SPARK, the robot, with its own scene and 3D model.
4. The antenna research or paper, if Samir wants it as a separate stop (see section 4).
5. Other projects from the CV.
6. Skills and tools.
7. Contact or "work with me", as the final stop where the journey ends.

Order options [OPEN]:

* Chronological from education forward.
* Most recent first, going back in time.
* By theme: control, robotics, antennas, other.

Note: Samir has said the control engineering work lives on Earth. So work experience stops in space should focus on roles and outcomes, while the control demonstration itself lives on the antenna scene. Whether job roles go in space or also on Earth is [OPEN].

## 4. Content inventory

### Already known from Samir [DECIDED]

* Name: Samir Ertürk.
* Education: B.S. Computer Engineering, Kadir Has University, Istanbul.
* Current job: Control Design Engineer, Profen Savunma Sanayi, since July 2025.
* Previous job: Autonomous Systems Engineer, Uludoğan Savunma Sanayi Teknoloji A.Ş., Feb to Jul 2025.
* Antenna CAD model exists.
* SPARK CAD exists.
* Samir has "the CADs" he needs, including SPARK's.

### Items to confirm against what Samir has told Claude before [OPEN: please confirm]

* A co-authored paper on a low-cost 3D-printed X-Y tracking antenna pointing mechanism for LEO satellites, presented at ICECER 2026 in Istanbul. This could be the real-world story behind the opening scene, and could be shown as a paper stop or woven into the antenna scene.
* SPARK hardware details such as dual 6S LiPo power, CAN-bus actuators and a Raspberry Pi 5 for compute. These could appear as labelled parts when the SPARK model is shown.
* A planned master's application. This is probably NOT something to show on the public site unless Samir wants it. [OPEN: leave out?]

### Still needed from Samir [OPEN]

* The full CV, pasted or attached. Claude cannot reach it otherwise.
* A project-by-project explanation, in detail, one project at a time.
* Photos, videos or diagrams of real hardware, if any, for realism or a fallback gallery.
* Contact details to publish (email, LinkedIn, GitHub), and which to show publicly.
* Language: English only, or English plus Turkish.

## 5. Control engineering animation on the antenna [OPEN]

Samir wants his control work animated on the Earth scene, on the antenna itself. He has not yet said what it should show. Options:

* A. Live pointing loop [PROPOSED]: a visible tracking error between where the antenna points and where the satellite is, shrinking toward zero as the antenna locks on. Scroll controls the time axis. Optional small plot of error versus time.
* B. Control block diagram floating around the antenna [PROPOSED]: reference, controller, plant, feedback blocks drawn in 3D and lighting up in sequence as the antenna moves.
* C. Step-response or PID tuning visual [PROPOSED]: a small chart beside the antenna showing overshoot, settling time and so on, tied to the tilt motion.
* D. Calm labels and callouts [PROPOSED]: short labels on the actual parts (motors, encoders, controller board) with a line or two each.

Combinations are possible, for example A plus a minimal D. Samir to choose. [OPEN]

Question to answer: should the animation reflect Samir's real controllers and parameters, or be a clean illustrative demo? [OPEN]

## 6. SPARK stop [OPEN details]

* SPARK is a wheeled balancing biped robot and a main stop. [DECIDED]
* Samir has its CAD. [DECIDED]
* Samir will explain the project in detail. [DECIDED]
* All of SPARK's movements are needed: hips, knees and wheels. [DECIDED, see update above]

Ideas [PROPOSED]:

* The robot appears in space and "wakes up", balancing on its wheels.
* Visitor scrolls to rotate or explode the model, with callouts for actuators, power, compute and sensors.
* A simplified balancing animation (inverted-pendulum behaviour) could demonstrate the control side.
* Short text: what it is, what problem it solves, what Samir designed or built, results.

Questions [OPEN]:

* Which parts of the robot should move in the animation? (Answered: all movements. Lidar and camera still open.)
* Is the CAD simple enough for the web, or does it need to be reduced? (Needs decimation, see CAD-INVENTORY.md.)
* Any video of the real robot to embed?

## 7. Technical plan

### Stack [PROPOSED]

* Three.js for rendering the 3D scenes.
* GSAP with ScrollTrigger to tie animation timelines to scroll position.
* A lightweight setup (plain HTML, CSS and JavaScript with a bundler such as Vite) to keep the site fast and easy to host. A framework such as React with react-three-fiber is an alternative if Samir prefers it.
* A smooth-scroll helper (for example Lenis) so that scroll-driven animation feels fluid.

### Scene structure [PROPOSED]

* One continuous 3D world, with the camera travelling along a path as scroll progress goes from 0 to 1.
* Each stop is a section with its own objects and text, triggered at specific scroll ranges.
* A master timeline controls the camera, and smaller timelines control each stop's animation.

### Build approach [DECIDED in principle]

* Plan every stop together first.
* Then build one stop at a time, reviewing each before moving on.

### CAD to web pipeline [PROPOSED]

* Best format: GLB or glTF.
* If only STEP exists: convert to GLB (for example via CAD export, FreeCAD, Blender or an online converter), then clean up and reduce.
* Steps after conversion: remove tiny hidden parts, merge meshes where animation allows, reduce polygon count, compress textures, and optionally use Draco or Meshopt compression.
* Name the moving parts in the model (for example "dish", "elevation_axis") so that code can find and animate them.
* Samir should tell Claude which parts must move so the export keeps them as separate objects.

### Performance targets [PROPOSED]

* Aim for smooth scrolling on mid-range phones.
* Keep total download small, ideally a few MB for the first scene, with later scenes loading lazily.
* Cap pixel ratio, use simple materials where possible, and avoid heavy post-processing on mobile.
* Show a loading screen with progress, and let the first scene start before later ones finish loading.

### Hosting and deployment [PROPOSED]

* A static site on a free host (for example GitHub Pages, Netlify, Vercel or Cloudflare Pages). One free account is needed.
* A custom domain is optional. [OPEN: does Samir already own one?]
* Claude can guide the account setup and deployment step by step.

### Limits to keep in mind [DECIDED as stated by Claude]

* Claude cannot hand-make photoreal models. The site relies on Samir's own CAD files and simple stylised stand-ins.
* Heavy 3D needs care so phones stay smooth.

## 8. Page structure outside the 3D scroll [PROPOSED]

* Minimal fixed header: name plus a small menu or progress indicator showing the current stop.
* A scroll progress bar or a mini "route map" showing the stops along the journey, so visitors know where they are.
* A "skip to content" or "classic view" link for visitors who want a plain CV quickly.
* Downloadable CV link (PDF). [OPEN: does Samir want one?]
* Footer or end stop with contact links.

## 9. Accessibility, fallbacks, and practical concerns [PROPOSED]

* Reduced motion: honour the browser's "reduce motion" setting by simplifying or disabling animation.
* Low-power devices: detect weak devices and serve a lighter version (fewer particles, lower resolution models, or a static image sequence).
* No WebGL: show a simple, well-designed 2D page with the same content.
* Search and sharing: the text content should exist in real HTML so search engines and recruiters' tools can read it, not only inside the 3D canvas. Add page title, description and a social preview image.
* Readability: ensure text contrast is high against the dark background and text stays on screen long enough to read.
* Privacy: only publish contact details Samir approves.
* Confidentiality: Samir works in defence. Descriptions of work at Profen and Uludoğan should be checked so nothing sensitive or restricted is shown. [OPEN: Samir to decide what is safe to publish]

## 10. Open issues checklist

1. CV: paste or attach it.
2. CAD files: confirm format (GLB/glTF or STEP) for both the antenna and SPARK. (Inspected: STEP and STL only, see CAD-INVENTORY.md.)
3. Antenna model: which parts move beyond the overall tilt. (Partly answered: reflector moves on its own.)
4. Earth scene surroundings: horizon, ground station, or simple dark ground.
5. How general information (name, title) appears on the Earth scene.
6. Control engineering animation: choose option A, B, C, D or a mix, and decide real versus illustrative.
7. Satellite stop: anything beyond education, or just a pause.
8. Education details: subjects, focus areas, graduation year, honours.
9. Order of stops in space: chronological, reverse, or by theme.
10. Which stops exist: jobs, SPARK, the antenna paper, other projects, skills, contact.
11. SPARK: which parts move (answered: all), whether the CAD needs reducing (yes), any videos, whether to show lidar and camera.
12. Detailed explanation of each project, one by one.
13. Confidentiality check on defence-related content, including antenna public clearance.
14. Contact details and links to publish.
15. Language: English only or bilingual.
16. Hosting: free host choice and whether Samir has a domain.
17. Downloadable CV: yes or no.
18. Whether to include the master's application plan (probably not).

## 11. Suggested order of work once planning is finished [PROPOSED]

1. Collect the CV and all CAD files.
2. Samir explains each project; Claude records the key points per stop.
3. Finalise the stop list, order and exact text for each stop.
4. Prepare the assets: convert and optimise the CAD models.
5. Build the base: page, scroll system, star background, camera path.
6. Build Stop 1 (Earth and antenna) with the tilt and the first control animation.
7. Build the signal link and satellite stop.
8. Build the remaining stops one at a time, starting with SPARK.
9. Add the HUD, route map, loading screen and fallbacks.
10. Optimise for mobile, test across browsers.
11. Deploy and share.

## 12. Rules we agreed to follow

* Planning first, detail by detail, no code until Samir says so.
* Build one stop at a time.
* Samir explains projects himself, in detail, one by one.
* Anything unconfirmed stays marked as open.
