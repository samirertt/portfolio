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
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(innerWidth, innerHeight, false);

  const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0xe9cfb0, 80, 420);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.2, 20000);

  const world = createWorld();
  scene.add(world.group);
  const antenna = await createAntenna();
  scene.add(antenna.root);
  if (!antenna.real) console.info('[portfolio] antenna GLB not found, using placeholder geometry');

  // ---- signal beam: child of the elevation joint so it follows the dish
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glowMat = beamMat.clone();
  glowMat.opacity = 0.18;
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8, 1, true).translate(0, 0.5, 0);
  const glowGeo = new THREE.CylinderGeometry(0.12, 0.12, 1, 12, 1, true).translate(0, 0.5, 0);
  const beam = new THREE.Group();
  beam.add(new THREE.Mesh(beamGeo, beamMat), new THREE.Mesh(glowGeo, glowMat));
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
  heli.rotation.y = 0.5;
  scene.add(heli);

  const satPos = antenna.pivot.clone().addScaledVector(antennaDir, SAT_D);
  const sat = createSatellite();
  sat.position.copy(satPos);
  sat.lookAt(antenna.pivot);
  scene.add(sat);

  const terrainGroup = createTerrain();
  terrainGroup.position.set(0, 0.06, TERRAIN_Z);
  scene.add(terrainGroup);
  const spark = await createSpark();
  terrainGroup.add(spark.rig);
  if (!spark.real) console.info('[portfolio] spark.glb not found, using placeholder');

  const ROBOT_X0 = -40, ROBOT_X1 = 40;
  const robotLocal = (rb) => {
    const x = ROBOT_X0 + (ROBOT_X1 - ROBOT_X0) * rb;
    return new THREE.Vector3(x, terrainHeight(x, 0), 0);
  };
  const robotWorld = (rb) => robotLocal(rb).add(new THREE.Vector3(0, 0.06, TERRAIN_Z));
  const followCam = (rb) => {
    const r = robotWorld(rb);
    const th = 0.25 * Math.PI + rb * 1.5 * Math.PI;
    return [r.x + Math.cos(th) * 7, r.y + 2.8, r.z + Math.sin(th) * 7, r.x, r.y + 1.2, r.z];
  };

  // ---- animation state, driven by the scroll timeline
  const S = {
    cam: [...CAMERA.intro.pos, ...CAMERA.intro.look],
    az: 0, el: 0, slew: 0, beam: 0, link: 'IDLE', progress: 0, follow: 0, rb: 0,
    ring: Object.fromEntries(TOUR.map((t) => [t.id, 0])),
  };

  const panels = Object.fromEntries([...document.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
  const show = (tl, id, at, outAt) => {
    tl.to(panels[id], { autoAlpha: 1, duration: 2 }, at);
    if (outAt != null) tl.to(panels[id], { autoAlpha: 0, duration: 2 }, outAt);
  };

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#scroller', start: 'top top', end: 'bottom bottom', scrub: 0.6, onUpdate: (st) => (S.progress = st.progress) },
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
  move(A, 7, [...CAMERA.overview.pos, ...CAMERA.overview.look]);
  tl.set(S, { link: 'SLEWING' }, A + 6);
  tl.to(S, { az: targetAz, el: targetEl, slew: 1, duration: 13, ease: 'power2.inOut' }, A + 6);
  show(tl, 'acquire', A + 4, A + 22);
  tl.set(S, { link: 'LOCKED' }, A + 19);
  tl.to($('lock-tag'), { opacity: 1, duration: 1 }, A + 19);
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
  const heliOff = new THREE.Vector3().addScaledVector(side, 17).addScaledVector(antennaDir, -5).add(new THREE.Vector3(0, 3, 0));
  const heliCamAt = (a) => {
    const o = heliOff.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a);
    const p = heliPos.clone().add(o);
    return [p.x, p.y, p.z, heliPos.x, heliPos.y, heliPos.z];
  };
  move(112, 10, heliCamAt(0));
  show(tl, 'heli', 117, 148);
  path(122, 28, (k) => heliCamAt(1.1 * k), 'none');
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
  move(230, 25, followCam(0), 'power2.inOut');
  tl.set(S, { link: 'BALANCING' }, 255);
  tl.to(S, { follow: 1, duration: 2 }, 253);
  tl.to(S, { rb: 1, duration: 70, ease: 'none' }, 255);
  show(tl, 'spark', 258);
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
  const lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const hud = { az: $('hud-az'), el: $('hud-el'), err: $('hud-err'), link: $('hud-link'), bar: $('progress-bar') };
  const fmt = (r) => (((THREE.MathUtils.radToDeg(r) % 360) + 360) % 360).toFixed(1).padStart(5, '0') + '°';

  function onResize() {
    camera.fov = innerWidth / innerHeight < 1 ? 62 : 42;
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', onResize);
  onResize();

  const look = new THREE.Vector3();
  const clock = new THREE.Clock();
  let lastRb = 0;
  renderer.setAnimationLoop(() => {
    const time = clock.getElapsedTime();
    const [az, el] = debugPose || [S.az, S.el];
    antenna.setPose(az, el);
    beam.scale.y = Math.max(0.0001, S.beam * BEAM_LEN);

    // camera: timeline keyframes, blended into the follow-cam once SPARK is driving
    let c = S.cam;
    if (S.follow > 0) {
      const f = followCam(S.rb);
      c = S.cam.map((v, i) => v + (f[i] - v) * S.follow);
    }
    camera.position.set(c[0], c[1], c[2]);
    camera.lookAt(look.set(c[3], c[4], c[5]));

    heli.userData.update(time);
    heli.position.y = heliPos.y + Math.sin(time * 1.3) * 0.35;
    sat.rotation.z += 0.0008;

    // SPARK drives along the terrain, wheels tied to distance travelled
    const rl = robotLocal(S.rb);
    const ahead = robotLocal(Math.min(1, S.rb + 0.002)), behind = robotLocal(Math.max(0, S.rb - 0.002));
    spark.rig.position.copy(rl);
    spark.rig.rotation.z = Math.atan2(ahead.y - behind.y, ahead.x - behind.x);
    const dist = (S.rb) * (ROBOT_X1 - ROBOT_X0);
    spark.pose(time, -dist / (WHEEL_R * SCALE));
    lastRb = S.rb;

    for (const r of rings) {
      const s = 1 + 0.12 * Math.sin(performance.now() / 280);
      r.mesh.material.opacity = S.ring[r.id] * 0.9;
      r.mesh.scale.setScalar(s);
      r.mesh.quaternion.copy(camera.quaternion);
    }
    world.update(S.progress, camera, scene);

    hud.az.textContent = fmt(az);
    hud.el.textContent = (THREE.MathUtils.radToDeg(el)).toFixed(1).padStart(5, '0') + '°';
    const err = Math.hypot(THREE.MathUtils.radToDeg(az - targetAz), THREE.MathUtils.radToDeg(el - targetEl));
    hud.err.textContent = ['SLEWING', 'LOCKED', 'TRACKING'].includes(S.link) ? err.toFixed(2) + '°' : '--';
    hud.link.textContent = S.link;
    hud.bar.style.height = S.progress * 100 + '%';
    renderer.render(scene, camera);
  });

  $('loading').classList.add('done');
  setTimeout(() => $('loading')?.remove(), 800);
  window.__portfolio = { S, tl, antenna, camera };
}
