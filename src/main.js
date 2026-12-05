import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createAntenna } from './antenna.js';
import { createWorld } from './world.js';
import { createClouds, createHelicopter, createSatellite } from './scenery.js';
import { createSpark, createTerrain, terrainHeight, WHEEL_R, SCALE } from './spark.js';
import { CAMERA, TOUR, SAT_AZ_DEG, SAT_EL_DEG, BEAM_START_Y, SAT_D, HELI_D, TERRAIN_Z, TOTAL_UNITS } from './config.js';

gsap.registerPlugin(ScrollTrigger);

const html = document.documentElement;
import { createSound } from './sound.js';
import { planRoute, createAutonomy } from './autonomy.js';
const $ = (id) => document.getElementById(id);
const deg = THREE.MathUtils.degToRad;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

// launch countdown on the loading screen (a minimum of ~2.6 s, so it reads as a sequence, not a flicker)
const CD_MS = 2600, cdT0 = performance.now();
const CD_STEPS = ['Systems check', 'Antenna power', 'Link armed', 'Liftoff'];
const cdTimer = setInterval(() => {
  const k = Math.min(1, (performance.now() - cdT0) / CD_MS);
  const n = Math.max(0, 3 - Math.floor(k * 3.999));
  const num = $('cd-num'); if (!num) { clearInterval(cdTimer); return; }
  num.textContent = 'T−0' + n; $('cd-sub').textContent = CD_STEPS[3 - n]; $('cd-bar').style.width = k * 100 + '%';
  if (k >= 1) clearInterval(cdTimer);
}, 60);
const cdDone = () => new Promise((r) => setTimeout(r, Math.max(0, CD_MS - (performance.now() - cdT0))));

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
$('classic-link').addEventListener('click', (e) => {
  e.preventDefault();
  html.classList.toggle('classic-view');
  window.scrollTo(0, 0);
});

if (!webglOK() || reduced) {
  html.classList.add('classic-view');
  $('loading').remove();
} else {
  start().catch((err) => {
    console.error(err);
    html.classList.add('classic-view');
    $('loading')?.remove();
  });
}

async function start() {
  const canvas = $('stage');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: innerWidth > 900, powerPreference: 'high-performance' });
  const pixelRatio = () => Math.min(devicePixelRatio, 2, Math.max(1, Math.sqrt(3.0e6 / (innerWidth * innerHeight))));
  renderer.setPixelRatio(pixelRatio());
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;

  const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe9cfb0, 80, 420);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.2, 20000);

  const world = createWorld(renderer);
  scene.add(world.group);
  scene.environment = world.envMap;
  const antenna = await createAntenna();
  scene.add(antenna.root);
  antenna.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  if (!antenna.real) console.info('[portfolio] antenna GLB not found, using placeholder geometry');

  // ---- signal beam: soft view-dependent glow with signal pulses travelling up it; child of the elevation joint
  const beamUniforms = { uTime: { value: 0 }, uLen: { value: 1 } };
  const beamMat = (amt, tint) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false,
    uniforms: { ...beamUniforms, uAmt: { value: amt }, uColor: { value: new THREE.Color(tint) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
    fragmentShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV; uniform float uTime; uniform float uLen; uniform float uAmt; uniform vec3 uColor;
      void main(){
        float rim = pow(abs(dot(normalize(vN), normalize(vV))), 2.0);
        float w = sin(vUv.y * uLen * 0.06 - uTime * 6.0) * 0.5 + 0.5;
        float pulse = smoothstep(0.78, 1.0, w);
        float a = rim * (0.28 + 0.72 * pulse) * uAmt;
        gl_FragColor = vec4(uColor * (0.7 + 1.3 * pulse), a);
      }`,
  });
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  const beam = new THREE.Group();
  const core = new THREE.Mesh(beamGeo, beamMat(1.0, 0xbdf6ff)); core.scale.set(0.05, 1, 0.05);
  const glow = new THREE.Mesh(beamGeo, beamMat(0.45, 0x38e8ff)); glow.scale.set(0.16, 1, 0.16);
  beam.add(core, glow);
  beam.scale.y = 0.0001;
  antenna.elevation.add(beam);
  beam.position.set(0, BEAM_START_Y, 0); // elevation group origin is the pivot; start at the feed horn
  const BEAM_LEN = SAT_D - 6;

  // ---- tour highlight rings
  const ringGeo = new THREE.RingGeometry(0.34, 0.4, 48);
  const rings = [];
  for (const part of TOUR) {
    for (const a of [part.anchor, ...(part.extraAnchors || [])]) {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0, depthTest: false, fog: false }));
      m.position.set(...a);
      m.renderOrder = 10;
      scene.add(m);
      rings.push({ id: part.id, mesh: m });
    }
  }

  const targetAz = deg(SAT_AZ_DEG), targetEl = deg(SAT_EL_DEG);
  const antennaDir = antenna.boresightFor(targetAz, targetEl);
  const linkCam = (d) => [
    antenna.pivot.x + antennaDir.x * d, antenna.pivot.y + antennaDir.y * d + 1.2, antenna.pivot.z + antennaDir.z * d,
    antenna.pivot.x + antennaDir.x * (d + 60), antenna.pivot.y + antennaDir.y * (d + 60), antenna.pivot.z + antennaDir.z * (d + 60),
  ];

  // ---- stops 2 to 4 objects
  const clouds = createClouds(antenna.pivot, antennaDir);
  scene.add(clouds.group);
  world.onDay = (d) => clouds.setDay(d);

  const side = new THREE.Vector3().crossVectors(antennaDir, new THREE.Vector3(0, 1, 0)).normalize();
  const heli = createHelicopter();
  const heliPos = antenna.pivot.clone().addScaledVector(antennaDir, HELI_D).addScaledVector(side, 9);
  heli.position.copy(heliPos);
  scene.add(heli);

  const satPos = antenna.pivot.clone().addScaledVector(antennaDir, SAT_D);
  const sat = createSatellite();
  sat.position.copy(satPos);
  sat.lookAt(antenna.pivot);
  scene.add(sat);

  const terrainGroup = createTerrain();
  terrainGroup.position.set(0, 0.06, TERRAIN_Z);
  scene.add(terrainGroup);
  // far ground skirt so the terrain patch has no visible edge when we come down from above
  const skirt = new THREE.Mesh(new THREE.CircleGeometry(1200, 48), new THREE.MeshStandardMaterial({ color: 0x54563d, roughness: 1 }));
  skirt.rotation.x = -Math.PI / 2; skirt.position.set(0, -0.25, TERRAIN_Z); skirt.receiveShadow = true;
  scene.add(skirt);
  const spark = await createSpark();
  terrainGroup.add(spark.rig, spark.dustGroup);
  if (!spark.real) console.info('[portfolio] spark.glb not found, using placeholder');

  const ROBOT_X0 = -40, ROBOT_X1 = 40;
  const route = planRoute(); // path through the stones; SPARK follows it
  const autonomy = createAutonomy({ renderer, scene, spark, parent: terrainGroup, route });
  terrainGroup.add(autonomy.group);
  const robotLocal = (rb) => {
    const x = ROBOT_X0 + (ROBOT_X1 - ROBOT_X0) * rb, z = route.zAt(x);
    return new THREE.Vector3(x, terrainHeight(x, z), z);
  };
  const robotWorld = (rb) => robotLocal(rb).add(new THREE.Vector3(0, 0.06, TERRAIN_Z));
  const followCam = (rb) => {
    const r = robotWorld(rb);
    const th = 0.25 * Math.PI + rb * 1.5 * Math.PI;
    const px = r.x + Math.cos(th) * 7, pz = r.z + Math.sin(th) * 7;
    const fx = r.x - px, fz = r.z - pz, fl = Math.hypot(fx, fz) || 1;
    const sh = portrait ? 0 : 2.3; // push the robot clear of the text panel on wide screens
    return [px, r.y + 2.8, pz, r.x - (fz / fl) * sh, r.y + 1.2, r.z + (fx / fl) * sh];
  };

  const portrait = innerWidth / innerHeight < 1;
  const camIntro = portrait ? { pos: [27, 5.5, 9], look: [0, 4.6, 0] } : CAMERA.intro;
  const camOverview = portrait ? { pos: [-23, 11, 9], look: [0, 6.2, 0] } : CAMERA.overview;
  // smooth S-curve with a slight, quickly damped overshoot, like a real servo settling on target
  const slewEase = (k) => { const e = k * k * k * (k * (6 * k - 15) + 10); return e + 0.014 * Math.sin(k * Math.PI * 5) * (1 - k); };

  // ---- animation state, driven by the scroll timeline
  const S = {
    cam: [...camIntro.pos, ...camIntro.look],
    az: 0, el: 0, slew: 0, beam: 0, heliFlight: 0, heliAdv: 0, reentry: 0, aut: 0, link: 'IDLE', progress: 0, follow: 0, rb: 0,
    ring: Object.fromEntries(TOUR.map((t) => [t.id, 0])),
  };

  const panels = Object.fromEntries([...document.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
  const show = (tl, id, at, outAt) => {
    tl.to(panels[id], { autoAlpha: 1, duration: 2 }, at);
    if (outAt != null) tl.to(panels[id], { autoAlpha: 0, duration: 2 }, outAt);
  };

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#scroller', start: 'top top', end: 'bottom bottom', scrub: 0.5, onUpdate: (st) => (S.progress = st.progress) },
  });

  // camera keyframes: every move is an explicit from/to so scrubbing in any direction stays correct
  let cur = S.cam.slice();
  const move = (t, dur, to, ease = 'power2.inOut') => {
    const from = cur.slice(), p = { k: 0 };
    tl.fromTo(p, { k: 0 }, { k: 1, duration: dur, ease, immediateRender: false, onUpdate: () => { for (let i = 0; i < 6; i++) S.cam[i] = from[i] + (to[i] - from[i]) * p.k; } }, t);
    cur = to.slice();
  };
  const path = (t, dur, fn, ease = 'none') => {
    const p = { k: 0 };
    tl.fromTo(p, { k: 0 }, { k: 1, duration: dur, ease, immediateRender: false, onUpdate: () => { const c = fn(p.k); for (let i = 0; i < 6; i++) S.cam[i] = c[i]; } }, t);
    cur = fn(1);
  };

  // ===== Stop 1: Earth, Profen
  tl.to(panels.intro, { autoAlpha: 0, duration: 2 }, 11);
  let t = 13;
  for (const part of TOUR) {
    const dur = 21;
    move(t, 6, [...part.cam, ...part.anchor]);
    tl.to(S.ring, { [part.id]: 1, duration: 2 }, t + 4);
    show(tl, part.id, t + 5, t + dur - 3);
    tl.to(S.ring, { [part.id]: 0, duration: 2 }, t + dur - 3);
    t += dur;
  }
  const A = t + 1; // 56
  move(A, 7, [...camOverview.pos, ...camOverview.look]);
  tl.set(S, { link: 'SLEWING' }, A + 6);
  tl.to(S, { az: targetAz, el: targetEl, slew: 1, duration: 13, ease: slewEase }, A + 6);
  show(tl, 'acquire', A + 4, A + 22);
  tl.set(S, { link: 'LOCKED' }, A + 19);
  tl.to($('lock-tag'), { opacity: 1, duration: 1 }, A + 19);
  tl.call(() => sound.lock(), [], A + 19);
  tl.to($('lock-tag'), { opacity: 0, duration: 1 }, A + 22);

  const L = A + 21; // 77: beam grows, camera flies along it
  tl.to(S, { beam: 1, duration: 5, ease: 'power1.out' }, L);
  move(L, 6, linkCam(7));
  tl.set(S, { link: 'TRACKING' }, L + 6);
  show(tl, 'link', L + 5, 96);
  path(L + 6, 100 - (L + 6), (k) => linkCam(7 + 213 * k), 'power1.in'); // to d = 220

  // ===== Stop 2: climb through the atmosphere, Uludoğan helicopter (100..170)
  tl.set(S, { link: 'CLIMB' }, 100);
  path(100, 12, (k) => linkCam(220 + (HELI_D - 50 - 220) * k), 'power1.out');
  const heliOff = new THREE.Vector3().addScaledVector(side, 19).addScaledVector(antennaDir, -10).add(new THREE.Vector3(0, 15, 0));
  const heliYaw = Math.atan2(heliOff.x, heliOff.z); // broadside to the opening camera view
  const heliFwd = new THREE.Vector3(Math.cos(heliYaw), 0, -Math.sin(heliYaw)); // local +x = nose
  const heliCamAt = (a) => {
    const o = heliOff.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    const p = heliPos.clone().add(o);
    const fwd = heliPos.clone().sub(p).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const l = heliPos.clone().addScaledVector(right, portrait ? 0 : 5); // keeps the helicopter clear of the text panel
    return [p.x, p.y, p.z, l.x, l.y, l.z];
  };
  // the VTOL tilts its rotors forward, accelerates away along its heading and flies on; the camera chases it
  const FLY_T0 = 128, FLY_DUR = 24, FLY_DIST = 120;
  const flyEase = gsap.parseEase('power2.in');
  const advAt = (u) => FLY_DIST * flyEase(Math.min(1, Math.max(0, (u - FLY_T0) / FLY_DUR)));
  const heliCenter = (adv) => heliPos.clone().addScaledVector(heliFwd, adv);
  const heliCamChase = (a, adv) => {
    const c = heliCenter(adv);
    const o = heliOff.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    const p = c.clone().add(o);
    const fwd = c.clone().sub(p).normalize();
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const l = c.clone().addScaledVector(right, portrait ? 0 : 5);
    return [p.x, p.y, p.z, l.x, l.y, l.z];
  };
  move(112, 10, heliCamAt(0));
  show(tl, 'heli', 117, 148);
  tl.to(S, { heliFlight: 1, duration: 14, ease: 'none' }, 120);
  tl.to(S, { heliAdv: FLY_DIST, duration: FLY_DUR, ease: 'power2.in' }, FLY_T0);
  path(122, 28, (k) => heliCamChase(0.75 * k, advAt(122 + 28 * k)), 'none');
  move(150, 8, linkCam(HELI_D + 40));
  path(158, 12, (k) => linkCam(HELI_D + 40 + (SAT_D - 80 - (HELI_D + 40)) * k), 'power2.in');

  // ===== Stop 3: satellite, education (170..230)
  tl.set(S, { link: 'ORBIT' }, 170);
  const A0 = 0.4 * Math.PI;
  const orbit = (a) => [satPos.x + Math.cos(a) * 32, satPos.y + 8, satPos.z + Math.sin(a) * 32, satPos.x, satPos.y, satPos.z];
  move(170, 10, orbit(A0), 'power2.out');
  show(tl, 'sat', 178, 227);
  path(180, 48, (k) => orbit(A0 + 1.4 * Math.PI * k), 'none');

  // ===== Stop 4: back down to Earth, SPARK (230..330)
  tl.set(S, { link: 'RE-ENTRY' }, 230);
  // re-entry: drop out of orbit to a high point above the landing site, glow and shake, then ease down to the robot
  const hiPoint = (() => { const r = robotWorld(0); return [r.x + 120, r.y + 300, r.z + 330, r.x, r.y + 20, r.z]; })();
  move(228, 14, hiPoint, 'power2.in');
  tl.to(S, { reentry: 1, duration: 6, ease: 'power1.in' }, 232);
  tl.to(S, { reentry: 0, duration: 12, ease: 'power1.out' }, 240);
  move(242, 16, followCam(0), 'power2.out');
  tl.set(S, { link: 'BALANCING' }, 255);
  tl.to(S, { follow: 1, duration: 2 }, 253);
  tl.to(S, { rb: 1, duration: 70, ease: 'none' }, 255);
  show(tl, 'spark', 258, 283);
  tl.to(S, { aut: 4, duration: 52, ease: 'none' }, 268);
  show(tl, 'auto', 285);
  tl.set({}, {}, TOTAL_UNITS);

  // ---- debug sliders: ?debug
  let debugPose = null;
  if (new URLSearchParams(location.search).has('debug')) {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;top:60px;left:24px;z-index:9;color:#8a97ab;font:12px monospace';
    box.innerHTML = 'az <input id="dbg-az" type="range" min="-180" max="180" value="0"> el <input id="dbg-el" type="range" min="-10" max="90" value="0"> <label><input id="dbg-on" type="checkbox"> override</label>';
    document.body.append(box);
    const read = () => (debugPose = $('dbg-on').checked ? [deg(+$('dbg-az').value), deg(+$('dbg-el').value)] : null);
    box.addEventListener('input', read);
  }

  // ---- scroll smoothing
  const lenis = new Lenis({ lerp: 0.09 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const hud = { az: $('hud-az'), el: $('hud-el'), err: $('hud-err'), link: $('hud-link'), alt: $('hud-alt'), rng: $('hud-rng'), rngL: $('hud-rng-l'), bar: $('progress-bar') };
  const fmt = (r) => (((THREE.MathUtils.radToDeg(r) % 360) + 360) % 360).toFixed(1).padStart(5, '0') + '°';

  function onResize() {
    camera.fov = innerWidth / innerHeight < 1 ? 62 : 42;
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', onResize);
  onResize();

  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tPos = new THREE.Vector3(), tLook = new THREE.Vector3();
  // ---- optional sound (off by default) and the poke interaction
  const sound = createSound();
  const soundBtn = $('sound-btn');
  soundBtn.addEventListener('click', () => { const on = sound.toggle(); soundBtn.textContent = on ? 'Sound on' : 'Sound off'; soundBtn.setAttribute('aria-pressed', on); });
  const pokeEl = $('poke');
  const stepEls = [...document.querySelectorAll('#steps span')];
  const ray = new THREE.Raycaster();
  let pokes = 0, down = null;
  const pokeLive = () => S.progress * TOTAL_UNITS >= 260 && S.follow > 0.9;
  addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  addEventListener('pointerup', (e) => {
    if (!down || !pokeLive()) { down = null; return; }
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dur = performance.now() - down.t; down = null;
    if (moved > 12 || dur > 450 || e.target.closest?.('a,button')) return;
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1), camera);
    spark.rig.updateMatrixWorld(true);
    const hit = ray.intersectObject(spark.hit, false)[0];
    if (!hit) return;
    const c = spark.hit.getWorldPosition(new THREE.Vector3());
    const dir = Math.sign(c.x - hit.point.x) || 1;
    spark.poke(dir, Math.min(1.4, 0.7 + 0.15 * Math.min(pokes, 4)));
    pokes++; sound.poke();
    pokeEl.textContent = 'Whoa! Balancing…'; pokeEl.dataset.state = 'busy';
  });

  let camInit = false;
  const clock = new THREE.Clock();
  let prevT = 0, frame = 0;
  const focus = new THREE.Vector3();
  const satSpin = new THREE.Vector3(0, 0, 1);
  renderer.setAnimationLoop(() => {
    const time = clock.getElapsedTime();
    const dt = Math.min(0.05, time - prevT);
    prevT = time;
    const unit = S.progress * TOTAL_UNITS;
    const [az, el] = debugPose || [S.az, S.el];
    antenna.setPose(az, el);
    beam.scale.y = Math.max(0.0001, S.beam * BEAM_LEN);
    beamUniforms.uTime.value = time;
    for (const m of [core, glow]) { m.material.uniforms.uTime.value = time; m.material.uniforms.uLen.value = beam.scale.y; }

    // camera: timeline keyframes, blended into the follow-cam once SPARK is driving, then damped for a cinematic feel
    let c = S.cam;
    if (S.follow > 0) {
      const f = followCam(S.rb);
      c = S.cam.map((v, i) => v + (f[i] - v) * S.follow);
    }
    tPos.set(c[0], c[1], c[2]);
    tLook.set(c[3], c[4], c[5]);
    if (!camInit) { camPos.copy(tPos); camLook.copy(tLook); camInit = true; }
    const kk = 1 - Math.exp(-dt * 7);
    camPos.lerp(tPos, kk);
    camLook.lerp(tLook, kk);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    heli.userData.flight = S.heliFlight;
    heli.userData.update(time);
    const hf = S.heliFlight, hv = Math.min(1, S.heliAdv / 12);
    const bob = Math.sin(time * 1.1) * 0.3 * (1 - hv);
    heli.position.set(heliPos.x + heliFwd.x * S.heliAdv, heliPos.y + bob + S.heliAdv * 0.05, heliPos.z + heliFwd.z * S.heliAdv);
    // hover: gentle sway; cruise: nose slightly down while accelerating, then level, slight bank
    heli.rotation.set(Math.sin(time * 0.8) * 0.025 * (1 - hv) + hv * 0.04 * Math.sin(time * 0.6), heliYaw + Math.sin(time * 0.3) * 0.05 * (1 - hv), 0.03 * (1 - hv) - 0.06 * Math.sin(Math.min(1, hf) * Math.PI) * 0.6 + Math.sin(time * 0.9) * 0.02 * (1 - hv));
    sat.userData.update(time);
    sat.rotateOnAxis(satSpin, 0.0006);
    clouds.update(camera);

    // SPARK drives along the terrain; stance, balance and dust handled in spark.update
    {
      const rx = ROBOT_X0 + (ROBOT_X1 - ROBOT_X0) * S.rb;
      spark.update(time, rx, route.zAt(rx), route.yawAt(rx));
      const rp = spark.rig.position;
      autonomy.update(time, S.aut, rp.x, rp.z, route.yawAt(rp.x), rp.y);
    }

    // only draw what the current stop can see
    heli.visible = unit > 85 && unit < 172;
    clouds.group.visible = unit > 78 && unit < 180;
    sat.visible = unit > 150 && unit < 240;
    terrainGroup.visible = unit > 205;
    skirt.visible = unit > 205 && camera.position.y < 420;
    frame++;

    // shadow follows whatever stop we are in
    if (unit < 112) { focus.set(0, 3, 0); } else if (unit < 150) { focus.copy(heliPos); } else if (unit < 232) { focus.copy(satPos); } else { focus.copy(robotWorld(S.rb)); }
    const half = unit < 112 ? 22 : unit < 150 ? 16 : unit < 232 ? 18 : 9;

    for (const r of rings) {
      const s = 1 + 0.12 * Math.sin(performance.now() / 280);
      r.mesh.material.opacity = S.ring[r.id] * 0.9;
      r.mesh.scale.setScalar(s);
      r.mesh.quaternion.copy(camera.quaternion);
    }
    world.update(S.progress, camera, scene, focus, half);

    hud.az.textContent = fmt(az);
    hud.el.textContent = (THREE.MathUtils.radToDeg(el)).toFixed(1).padStart(5, '0') + '°';
    const err = Math.hypot(THREE.MathUtils.radToDeg(az - targetAz), THREE.MathUtils.radToDeg(el - targetEl));
    hud.err.textContent = ['SLEWING', 'LOCKED', 'TRACKING'].includes(S.link) ? err.toFixed(2) + '°' : '--';
    hud.link.textContent = S.link;
    hud.bar.style.height = S.progress * 100 + '%';
    // altitude above ground and slant range to the satellite (GEO-scaled), or SPARK's lean angle at the last stop
    const altKm = Math.max(0, camera.position.y - 6) * 33.7;
    hud.alt.textContent = altKm < 0.05 ? '0 km' : altKm < 100 ? altKm.toFixed(1) + ' km' : Math.round(altKm).toLocaleString('en-US') + ' km';
    if (unit >= 258) {
      const bal = spark.balance();
      hud.rngL.textContent = 'TILT';
      hud.rng.textContent = (-THREE.MathUtils.radToDeg(bal.tilt)).toFixed(1) + '°';
    } else {
      hud.rngL.textContent = 'RNG';
      hud.rng.textContent = unit < 30 ? '--' : Math.round(camera.position.distanceTo(satPos) * 29.5).toLocaleString('en-US') + ' km';
    }
    $('reentry').style.opacity = S.reentry * 0.8;
    if (S.reentry > 0.02) camera.rotation.z += (Math.random() - 0.5) * 0.012 * S.reentry;
    // autonomy step chips and depth image
    $('steps').style.opacity = S.aut > 0.02 ? 1 : 0;
    $('depth').style.opacity = S.aut > 1.05 ? 1 : 0;
    stepEls.forEach((el, i) => el.classList.toggle('on', Math.floor(Math.min(3.999, S.aut)) === i && S.aut > 0.02));
    // poke prompt
    const live = pokeLive();
    pokeEl.style.opacity = live ? 1 : 0;
    if (live) {
      const bal = spark.balance();
      if (pokes && bal.quiet > 0.3 && pokeEl.dataset.state === 'busy') {
        pokeEl.textContent = 'Recovered in ' + Math.max(0.1, bal.since - bal.quiet).toFixed(1) + ' s. Poke again'; pokeEl.dataset.state = 'ok'; sound.recovered();
      }
    }
    sound.mix(Math.min(1, altKm / 3000), unit >= 255 ? Math.min(1, Math.abs(S.rb > 0 && S.rb < 1 ? 1 : 0) * 0.6) : 0);
    renderer.render(scene, camera);
  });

  await cdDone();
  $('loading').classList.add('done');
  setTimeout(() => $('loading')?.remove(), 800);
  window.__portfolio = { sound, S, tl, antenna, camera, spark, heli, renderer };
}
