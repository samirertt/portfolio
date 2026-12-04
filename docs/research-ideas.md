# Portfolio research: running ideas log

Planning only, no site code. Newest entries go at the top of "Log". Keep "Best ideas for us" current.
Concept: dark 3D scroll journey. Earth antenna (CAD, tilts to sky) -> signal beam -> satellite (education) -> space stops (SPARK main, jobs) -> contact.

## Best ideas for us (kept up to date, final ranked list after round 3)
1. Author the camera path in Blender (JSON export), drive it with one master GSAP timeline, one labelled section per stop. Prototype on a CatmullRom curve first.
2. Merge the 1,900 antenna STLs to a few dozen nodes with real pivots (azimuth, elevation, reflector). Spike first; measure size and draw calls.
3. HTML-first content, 3D on top, "Plain version" toggle, CV download and email visible in the first viewport; static poster fallback for no-WebGL or reduced motion.
4. Confirm antenna ownership and employer security sign-off before publishing any defence-derived content; jobs stop uses generic, sanitised wording (see round 3).
5. One shared telemetry object {t, az, el, err, pitch, u} feeds model pivots, HUD and uPlot strips; drive from precomputed arrays indexed by scroll (deterministic, reversible); live fixed-timestep sim only on interaction.
6. SPARK stop as its own lazy-loaded GLB with named joints; joint-pinned callouts, GSAP explode/assemble toggle, spec table, live balance trace, "poke it" button, demo video, GitHub link, one honest failure case.
7. Control work shown as HUD: antenna PID servo with visible overshoot and a keyhole az-rate spike; SPARK LQR 4-state with scripted push; small step/Bode inset at the education stop.
8. HUD style: fixed corner readout (AZ/EL, range, error), cyan data, amber warning, mono font, max 3 bright values per stop.
9. Atmosphere and beam share one additive back-face shell shader (normal-matrix fix for close camera).
10. Loading screen = launch countdown: drive T-minus from THREE.DefaultLoadingManager progress, staged labels (Loading, Processing, Compiling, Creating scene), fade out on onLoad (round 3).
11. Sound optional: off by default, one master gain, toggle persisted in localStorage, AudioContext created on first click, pause on hidden tab; scroll-linked filter/volume through the master chain (round 3).
12. Contact stop: copy-email button plus mailto, CV PDF, LinkedIn, calendar link with a "what happens next" line; sections titled by role, not employer (round 3).

## Log
### 2026-12-04 round 3: SPARK, jobs, contact
Note: from search-result snippets only; pages were not opened. Verify before relying on them.

**Engineering/robotics case-study layouts (SPARK page structure)**
- How-to: a robotics portfolio needs video + architecture diagram + quantified results, show a failure case, explain failure modes, keep code readable: https://www.markaicode.com/robotics-portfolio-tesla-boston-dynamics/. Fit: template for the SPARK stop's content order (demo, architecture, numbers, failure).
- Julian Millan, project pages with demo video, final report PDF, skills list: https://julian-millan.github.io/portfolio. Fit: per-project "video + report + skills" row under SPARK.
- Tomas Franco mechatronics portfolio (PDF with demo videos, GitHub repos, pipeline diagram): https://tomasezfranco.github.io/Tomas%20Franco%20Mechatronics%20Portfolio.pdf. Fit: ready-made downloadable PDF companion for recruiters.
- Tracked robot post linking CAD, hardware architecture, code and demo together: https://discourse.openrobotics.org/t/i-built-a-3d-printed-tracked-robot-using-arduino-mega-raspberry-pi-and-opencv-looking-for-feedback/57352.md. Fit: link set for SPARK (CAD, firmware, video).
- Other robotics portfolios seen in results, not examined: https://alexmontello.github.io/portfolio/engineering.html, https://eloisezeng.people.caltech.edu/robotics, https://wanglonglong-sal.github.io/.
- Gap: no spec-table or results-plot example found; plan our own (spec table of mass, wheel radius, loop rate, settling time; push-recovery plot).

**3D robot portfolios, explode view, joints**
- Interactive 3D robot portfolio in React Three Fiber, robot animations plus audio controls: https://discourse.threejs.org/t/interactive-3d-robot-portfolio-react-three-fiber/92251. Fit: proof the idea works; we stay vanilla three.js.
- Engine portfolio with GSAP explode/assemble, labels, info panel, model-agnostic viewer core: https://portfolio-arminlisic.netlify.app/pages/engine. Fit: direct pattern for SPARK explode toggle.
- Explode view on the web, discussion: https://discourse.shapr3d.com/t/implementing-an-explosion-view-on-the-web/28958. Fit: per-part explode vectors from CAD assembly.
- Robot arm with joint sliders: https://discourse.threejs.org/t/robotic-arm-interactive-animation/34094. Fit: slider-driven named joints for a "move the joints" panel.
- Multi-scene interactive portfolio: https://discourse.threejs.org/t/interactive-portfolio-built-around-multiple-three-js-scenes/95100.md. Fit: one scene per stop structure.
- URDF/joint visualiser (bambot 3D system): https://deepwiki.com/timqian/bambot/3.4.1-3d-visualization-system. Fit: optional, if SPARK exists as URDF.

**Jobs stop, defence confidentiality**
- Showcasing engineering work under NDA: https://www.randstad.com.au/career-advice/career-tips/how-to-showcase-engineering-project-works-under-nda/ ; GrabCAD on confidential portfolios: https://blog.grabcad.com/blog/2015/05/19/confidential-engineering-portfolio/ ; UX NDA piece: https://uxplanet.org/nda-how-to-show-confidential-work-in-your-portfolio-ea165058bb96.
- Advice: describe function not asset, process over product, genericised renders and sanitised data, references instead of detail, sensitive material on request or password, check the NDA. UK MOD confidentiality undertakings (examples seen: https://www.contractsfinder.service.gov.uk/Notice/Attachment/b7963ec6-3396-4a60-ab86-4f259e59aff2) may need written consent; treat dates and capability lists as sensitive too.
- Fit: jobs as space stops titled by role and domain ("Control engineer, defence systems"), each with generic skills (pointing/servo control, estimation, test), no programme names, no numbers from real systems; show SPARK and the antenna as the open evidence. Get written employer sign-off first.

**Contact and recruiter UX**
- Booking: explain what happens after booking, mobile flow matters: https://dev.to/imtaslim/from-consultation-to-conversion-optimizing-portfolio-booking-pages-5d8i. Fit: calendar link with "30 min intro, reply within 2 working days".
- Why the contact page matters, pair email with faster option: https://www.shopify.com/partners/blog/why-your-contact-page-is-the-most-important-part-of-your-portfolio-website. Fit: email + calendar.
- Awwwards contact section example: https://www.awwwards.com/inspiration/contact-section-ux-portfolio-laura-gonzalez-ux-portfolio. Fit: layout reference, not opened.
- Email obfuscation (base64, role=button): https://www.mintlify.com/kevmpr/portfolio/components/contact. Fit: cut scraper spam; add copy-to-clipboard.
- Idea: contact stop as "ground station link established" with status lines (channel open), but plain buttons for email, CV, LinkedIn, GitHub. Keep a sticky "Contact / CV" in the HUD all journey.

**Sound**
- MDN Web Audio best practices (create or resume context in a user gesture; give controls): https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices. WCAG audio control: https://w3c.github.io/wcag21/understanding/audio-control. Fit: sound off by default, visible toggle.
- Codrops DKTON sound-designer site, one shared Web Audio context, single master output, one toggle: https://tympanus.net/codrops/?p=125819. Fit: master gain architecture; Howler.js for samples.
- Aether 1 (low-pass on hover): https://tympanus.net/codrops/2025/08/06/building-aether-1-sound-without-boundaries/. Fit: muffled-to-clear filter as the camera leaves atmosphere.
- Idea: low rumble and wind at Earth, filter sweep opening to near silence in orbit, soft ping at each stop, servo whirr tied to the elevation tween. Loops must be seamless; persist mute in localStorage; pause on hidden tab.

**Loading and transitions**
- three.js LoadingManager overlay pattern: https://discourse.threejs.org/t/basic-loading-screen/2332 ; staged-label wrapper https://github.com/Astrak/LoadScreen.js ; ideas for engaging loading screens https://discourse.threejs.org/t/ideas-for-keeping-users-engaged-during-loading-screens/88706.
- Mission-to-Mars style countdown in three.js and tween.js: https://github.com/CrazyTim/countdown. Fit: T-minus visual; map load percent to T-10..T-0, then "liftoff" into the first scroll. Skip button if load is slow.
- Transitions between stops: reuse beam as the visual link, a brief warp streak or HUD "range" counter blur, never a hard cut; honour reduced motion.

### 2026-12-04 round 2: control visualisations and techniques
Note: all items come from search-result snippets (pages not opened). Verify before relying on them.

**Interactive control visualisers (references for the "control work" panels)**
- Auralius, JS interactive PID-controlled plant (first and second order), runs client-side: https://auralius.github.io/control-systems-with-sympy/pid-so-interactive.html. Use: model for a tiny PID/step-response widget in the antenna stop.
- Roy Vegard PID simulator, Arduino PID library ported to JS, editable process model: https://royvegard.github.io/PID%20control%20simulator.html. Use: shows a real discrete PID (anti-windup style) is small enough to ship.
- Web Based Controller (mass-spring-damper, Kp/Ki/Kd, overshoot and time-constant readout): https://stevenabbott.co.uk/abbottapps/WBC/WBC_Help.html. Use: copy the metrics panel (overshoot, Tc, bandwidth) as HUD numbers.
- Timbrica PID tuning simulator (sliders, saturation, anti-windup): https://timbrica.com/en/pid-tuning-simulator. Use: UI reference for a "tune it yourself" mini panel.
- Smkalami control-system interactive simulators: https://smkalami.github.io/control-system-interactive-simulators/. Use: animated closed-loop response reference.
- Georgia Tech interactive root locus applet (drag poles/zeros): https://bonnie.ece.gatech.edu/book/OnlineDemos/InteractiveRootLocus/applet.html. Use: idea of a root-locus inset where the pole moves with scroll or drag.
- UNED tool (Bode, Nichols, root locus, time response together): https://www2.uned.es/itfe/LCSD/LCSD.html. Use: linked-views idea, one gain slider updating several plots.

**Balancing robot / inverted pendulum demos (for SPARK)**
- balancing-bot, Three.js CartPole in a Vite/TS web app, touch/keyboard disturbances: https://github.com/erenovic/balancing-bot. Use: proof of a Three.js balancing demo; add a "poke the robot" button to SPARK stop.
- otoro self-balancing pendulum (p5 and box2d): https://blog.otoro.net/2014/11/16/self-balancing-pendulum/. Use: 2D look reference.
- myPhysicsLab inverted double pendulum: https://myphysicslab.com/pendulum/inverted-double-pendulum-en.html. Use: how they show energy/phase plots next to the animation.
- Two-wheeled balancing robot LQR derivations (linearised state-space, Simulink): https://core.ac.uk/download/333845058.pdf, https://arxiv.org/pdf/1807.08243, https://thesis.unipd.it/bitstream/20.500.12608/24724/1/Spiller_Dino_1084324.pdf. Use: take the 4-state model (x, x-dot, pitch, pitch-rate), state feedback u=-Kx, run in JS. Our own SPARK numbers should replace the paper values.

**Antenna pointing / tracking**
- Chalmers 2025 thesis, two-axis gimbal antenna with PID and LQR plus 3D visualisation: https://odr.chalmers.se/bitstreams/22762b2a-c8f0-4d29-8e92-3bfaa9019fd0/download. Use: structure for what to plot (pointing error, rate, torque).
- Team HAWC 2-axis servo simulator, side view for elevation and top view for azimuth, with hard stops: https://www.ceias.nau.edu/capstone/projects/CS/2010/LMPF/doc/README.pdf. Use: HUD insets (two small orthographic views) beside the 3D dish.
- NASA 1963 paper: az-el mounts need very high azimuth rate near zenith: https://ntrs.nasa.gov/api/citations/19640000978/downloads/19640000978.pdf. Use: a genuine "keyhole" moment, since our antenna tilts horizon to sky; show azimuth rate spiking near 90 deg elevation.
- Azimuth PID vs state feedback comparison: https://www.academia.edu/67170102/Antenna_Azimuth_Position_Control_System_Using_PID_Controller_and_State_Feedback_Controller_Approach. Use: narrative of PID then state feedback improvement.

**Techniques**
- Fixed-timestep accumulator, decouple physics from render: https://gafferongames.com/post/fix_your_timestep/. Use: run plant at fixed 1 kHz or 200 Hz, render at rAF, interpolate.
- RK4 in JS: https://mtdevans.com/posts/fourth-order-runge-kutta-algorithm-in-javascript-with-demo/ and https://github.com/benmaier/RK45js. Use: 20-line RK4 for the pendulum; antenna is linear so semi-implicit Euler is enough.
- uPlot (small canvas time-series, handles streaming; no built-in pan; README points to WebGL for heavy signals): https://leeoniya.github.io/uPlot. Use: telemetry strips (pointing error, pitch angle). Alternative for many channels: danchitnis/webgl-plot, huww98/TimeChart (named in README, URLs not seen).
- Ring buffer over typed array plus rAF draw loop, no framework state: https://www.freecodecamp.org/news/high-frequency-real-time-data-in-react-from-ring-buffers-to-offscreencanvas/. Use: telemetry store pattern.
- GSAP ScrollTrigger scrub: one tween on a progress object, redraw canvas in onUpdate (GSAP does this for canvas image sequences): https://gsap.com/docs/v3/HelperFunctions/helpers/imageSequenceScrub and forum https://gsap.com/community/forums/topic/37327-animating-a-simple-line-on-scroll/. Use: plot reveal tied to scroll; same master timeline as camera.

**How it fits, key design decision**
- Two modes of truth: (A) scroll-scrubbed = deterministic. Precompute the plant response once (offline or at load) into typed arrays indexed by time; scroll sets t, the 3D joint angles and the plot cursor both read arrays[t]. Fully reversible, no drift. (B) free-run = live sim with the fixed-timestep loop, used only when the user interacts (poke SPARK, change setpoint). Default to A, add B as an easter-egg button.
- One shared telemetry object {t, az, el, err, pitch, u} feeds three consumers: model rotations (named pivots), HUD numbers, uPlot strips. This is the "3D CAD plus live telemetry" pairing.
- Antenna stop: elevation setpoint ramps horizon to sky, second-order servo with PID tracks it (slight overshoot visible on the real dish), HUD shows pointing error shrinking. Optional az-rate spike near zenith.
- SPARK stop: LQR-balanced 4-state model, a scripted push at a scroll point, recovery trace in pitch strip, wheels spin from wheel torque.
- Small Bode or step-response inset on the satellite/education stop (the link to coursework).

### 2026-12-04 round 1: scenes and HUD
Note: WebFetch could not resolve caleco-blog.pages.dev, awwwards.com or dev.to (not in session network allowlist), so items below come from search-result snippets only, not full pages. Treat as leads to open in a browser.

**Scrollytelling / scene references**
- Northvane, 15-scene scroll-driven three.js story, no 3D models, procedural tactical map and a satellite-style colour map pass: https://contra.com/p/lQgRqlFc-northvane-a-scroll-driven-3-d-story. Use: proof that a procedural scene (terrain plus map overlay) is enough for the "Earth/ground" stop without heavy assets; copy the scene-per-chapter structure.
- "A planet in a browser tab", scroll drives a great-circle flight between stops: https://dev.to/intframe/a-planet-in-a-browser-tab-4m5. Use: the beam/transfer between antenna and satellite could follow a great-circle arc over a small globe, one arc per stop.
- Codrops cinematic 3D scroll with GSAP: https://tympanus.net/codrops/2025/11/19/how-to-build-cinematic-3d-scroll-experiences-with-gsap/. Use: camera moves tied to scroll, template for transitions between stops.
- Awwwards "Scroll is altitude: whiteout, an ascent": https://www.awwwards.com/inspiration/scroll-is-altitude-whiteout-an-ascent. Use: idea to make scroll literally an altitude/range counter in the HUD, ground to orbit. Not opened, verify.
- Svelte 3D scrollytelling starter, step-based camera following scroll: https://sveltethemes.dev/amcaw/svelte-3d-scrollytelling. Use: pattern only (stay vanilla three.js + GSAP).
- Accessibility tip from a scroll-world skill guide: static CSS/SVG poster when WebGL fails or reduced motion is on: https://www.ui-skills.com/skills/mengto/scroll-world-storytelling. Use: fallback for the "Plain version" toggle.

**HUD and telemetry styling**
- FUI/HUD style guide: telemetry readouts, reticles, radial gauges, technical grids, scan lines, translucent overlays; keep critical values bright, secondary dim: https://trends.daisyui.com/trend/fui-hud/. Use: HUD rules (max 3 bright values per stop).
- Sci-fi interface reference "AZ 127.4 // EL 34.8" (Orbitron + Share Tech Mono, cyan data, amber caution, red critical): https://chrislemke.github.io/website_designs/examples/Sci_Fi_Interface.html. Use: palette and type pairing; the AZ/EL readout is exactly what our antenna stop should show, driven by the real elevation animation.
- Aerospace command-hub concept (obsidian and neon, monospace, grid, real-system feel): https://contra.com/p/QXBbPMRl-sovereign-command-hub-aerospace-ui-concept. Use: layout mood; avoid movie-prop excess.
- Territory Studio redesign of NASA JSC mission control wall for The Martian: https://builtin.com/articles/02/19/2021/sci-fi-ui. Use: justification for a clean, legible-first HUD.
- Satellite mission-control dashboard template: https://enter.converge.ai/marketplace/templates/776503d8535542919ca6d60a6f7ecaff. Use: panel inventory idea (pass timeline, link status, battery); not opened.
- No real SpaceX-style source found this round; search again with SpaceX webcast overlay terms.

**Shaders (atmosphere, stars, beam)**
- Three.js forum, atmosphere as a slightly larger back-face sphere with rim dot(normal, view) fragment shader: https://discourse.threejs.org/t/how-to-create-an-atmospheric-glow-effect-on-surface-of-globe-sphere/32852. Use: cheap Earth limb glow.
- Fix for glow vanishing when camera is near (use normal matrix): https://discourse.threejs.org/t/glow-effect-disappears-when-the-camera-is-near/40878.md. Use: needed because our camera tilts from horizon to sky close to the surface.
- Shell setup, back-face, no depth write, additive blending: https://erikevenson.github.io/galaxy/specs/mechanics/atmospheric-rendering.html. Use: same shell reused for the beam cone glow.
- @takram/three-atmosphere, precomputed scattering sky, a possible upgrade for the horizon-to-sky tilt (sunrise gradient): https://npmjs.com/package/%40takram%2Fthree-atmosphere. Use: evaluate size; likely too heavy, fallback is gradient dome.
- Free globe-with-custom-shaders series including atmosphere and background stars: https://classcentral.com/classroom/youtube-intermediate-three-js-tutorial-create-a-globe-with-custom-shaders-150237. Use: starfield and Earth recipe.

**Antenna tracking visuals**
- Cesium blog, satellite digital twin pointing at an Alaska ground station for downlink: https://cesium.com/blog/2022/08/11/sedaro-satellite-visualizes-spacecraft-digital-twins-cesiumjs/. Use: visual language (cone from dish to satellite, pass arc, labelled AZ/EL); recreate in plain three.js, no Cesium.
- Porto thesis on ESA Cebreros DSA-2 antenna tracking visualisation: https://repositorio-aberto.up.pt/bitstream/10216/171539/2/751983.pdf. Use: real pointing geometry reference for the HUD numbers.
- satvis pass prediction (fork): https://github.com/M3ne/stream_satvis. Use: idea of a small "next pass" timeline in the HUD.

**Robot showcase pages (for SPARK)**
- Tesla Optimus humanoid demo, scroll progress linked to timelines, camera, robot and overlays synced: https://caleco-blog.pages.dev/building-website-for-tesla-optimus-humanoid and https://webflow.com/made-in-webflow/website/humanoid-demo. Use: SPARK stop structure, callout labels pinned to joints (wheels, hips) as scroll advances.
- Zoox robotaxi explainer (Webby): https://www.webbyawards.com/crafted-with-code/zoox. Use: explain-the-machine chapter pacing.
- Fauna Robotics: https://www.awwwards.com/inspiration/mobile-fauna-robotics. Use: mobile layout reference for the robot stop.

**How to use in our plan (new)**
- Scroll = range/altitude counter plus AZ/EL/pointing-error readout in a fixed corner HUD, cyan data, amber for warnings, Orbitron or Share Tech Mono for numbers.
- Beam = additive back-face cone with the same shell shader as the atmosphere; arc follows a great-circle curve to the satellite.
- SPARK stop: exploded/callout view with joint labels, and a live balance-angle trace.

### 2026-12-04 (seed, from first research report)
### 2026-12-04 (seed, from first research report)
Full report: https://claude.ai/artifact/X9oqQTCkx4nQqPjCWwQdhb
- Closest example: https://tympanus.net/codrops/2026/04/28/more-than-a-portfolio-building-a-scroll-driven-3d-world-with-something-to-say/
- Blender camera path method: https://tympanus.net/codrops/2026/07/07/building-a-scroll-driven-3d-gallery-using-a-blender-camera-path-with-three-js-and-gsap/
- Lenis + GSAP sync: https://raw.githubusercontent.com/darkroomengineering/lenis/main/README.md
- Stay on WebGLRenderer, skip WebGPU, Spline, R3F for now.
- Open risks: CAD size unknown, iOS Lenis behaviour, export-control status of antenna model.

## Topics to cover in future runs
Scene ideas per stop (Earth/antenna, signal beam, satellite, SPARK, jobs, contact); control-engineering visualisations (step response, Bode, root locus, PID, balancing demo); HUD/telemetry styling; antenna and satellite reference visuals (orbits, ground tracks, beam patterns); shaders (atmosphere, starfield, beam); sound; transitions between stops; mobile layouts; real examples.
