import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createAntenna } from './antenna.js';
import { createWorld } from './world.js';
import { CAMERA, TOUR, SAT_AZ_DEG, SAT_EL_DEG } from './config.js';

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
  scene.background = new THREE.Color(0x05070f);
  scene.fog = new THREE.Fog(0x05070f, 60, 220);
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 2000);

  const world = createWorld();
  scene.add(world.group);
  const antenna = await createAntenna();
  scene.add(antenna.root);
  if (!antenna.real) console.info('[portfolio] antenna GLB not found, using placeholder geometry');

  // ---- signal beam: child of the elevation joint so it follows the dish
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glowMat = beamMat.clone();
  glowMat.opacity = 0.18;
  const beamGeo = new THREE.CylinderGeometry(0.04, 0.04, 1, 8, 1, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0);
  const glowGeo = new THREE.CylinderGeometry(0.12, 0.12, 1, 12, 1, true).rotateZ(Math.PI / 2).translate(-0.5, 0, 0);
  const beam = new THREE.Group();
  beam.add(new THREE.Mesh(beamGeo, beamMat), new THREE.Mesh(glowGeo, glowMat));
  beam.scale.x = 0.0001;
  antenna.elevation.add(beam);
  beam.position.set(-2.2, 0, 0); // elevation group origin is the pivot; start at the feed horn
  const BEAM_LEN = 420;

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

  // ---- animation state, driven by the scroll timeline
  const S = {
    cam: { px: CAMERA.intro.pos[0], py: CAMERA.intro.pos[1], pz: CAMERA.intro.pos[2], lx: CAMERA.intro.look[0], ly: CAMERA.intro.look[1], lz: CAMERA.intro.look[2] },
    az: 0, el: 0, slew: 0, beam: 0, d: 0, link: 'IDLE', progress: 0,
    ring: Object.fromEntries(TOUR.map((t) => [t.id, 0])),
  };
  const targetAz = deg(SAT_AZ_DEG), targetEl = deg(SAT_EL_DEG);
  const dir = antenna.boresightFor(targetAz, targetEl);
  const linkCam = (d) => ({
    px: antenna.pivot.x + dir.x * d, py: antenna.pivot.y + dir.y * d + 1.2, pz: antenna.pivot.z + dir.z * d,
    lx: antenna.pivot.x + dir.x * (d + 60), ly: antenna.pivot.y + dir.y * (d + 60), lz: antenna.pivot.z + dir.z * (d + 60),
  });

  const panels = Object.fromEntries([...document.querySelectorAll('[data-panel]')].map((p) => [p.dataset.panel, p]));
  const show = (tl, id, at, outAt) => {
    tl.to(panels[id], { autoAlpha: 1, duration: 2 }, at);
    tl.to(panels[id], { autoAlpha: 0, duration: 2 }, outAt);
  };

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '#scroller', start: 'top top', end: 'bottom bottom', scrub: 0.6, onUpdate: (st) => (S.progress = st.progress) },
  });
  tl.to(panels.intro, { autoAlpha: 0, duration: 2 }, 11);

  // tour: camera visits each part
  let t = 13;
  for (const part of TOUR) {
    const dur = 21;
    tl.to(S.cam, { px: part.cam[0], py: part.cam[1], pz: part.cam[2], lx: part.anchor[0], ly: part.anchor[1], lz: part.anchor[2], duration: 6, ease: 'power2.inOut' }, t);
    tl.to(S.ring, { [part.id]: 1, duration: 2 }, t + 4);
    show(tl, part.id, t + 5, t + dur - 3);
    tl.to(S.ring, { [part.id]: 0, duration: 2 }, t + dur - 3);
    t += dur;
  }
  // t is now 55: acquire
  const A = t + 1;
  tl.to(S.cam, { px: CAMERA.overview.pos[0], py: CAMERA.overview.pos[1], pz: CAMERA.overview.pos[2], lx: CAMERA.overview.look[0], ly: CAMERA.overview.look[1], lz: CAMERA.overview.look[2], duration: 7, ease: 'power2.inOut' }, A);
  tl.set(S, { link: 'SLEWING' }, A + 6);
  tl.to(S, { az: targetAz, el: targetEl, slew: 1, duration: 13, ease: 'power2.inOut' }, A + 6);
  show(tl, 'acquire', A + 4, A + 22);
  tl.set(S, { link: 'LOCKED' }, A + 19);
  tl.to($('lock-tag'), { opacity: 1, duration: 1 }, A + 19);
  tl.to($('lock-tag'), { opacity: 0, duration: 1 }, A + 22);

  // link: beam grows, camera flies along it
  const L = A + 21; // 77
  tl.to(S, { beam: 1, duration: 5, ease: 'power1.out' }, L);
  const start = linkCam(7);
  tl.to(S.cam, { ...start, duration: 6, ease: 'power2.inOut' }, L);
  tl.set(S, { link: 'TRACKING' }, L + 6);
  show(tl, 'link', L + 5, 97);
  const ctl = { d: 7 };
  tl.to(ctl, { d: 220, duration: 100 - (L + 6), ease: 'power1.in', onUpdate: () => Object.assign(S.cam, linkCam(ctl.d)) }, L + 6);
  tl.set({}, {}, 100);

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
  renderer.setAnimationLoop(() => {
    const [az, el] = debugPose || [S.az, S.el];
    antenna.setPose(az, el);
    beam.scale.x = Math.max(0.0001, S.beam * BEAM_LEN);
    camera.position.set(S.cam.px, S.cam.py, S.cam.pz);
    camera.lookAt(look.set(S.cam.lx, S.cam.ly, S.cam.lz));
    for (const r of rings) {
      const s = 1 + 0.12 * Math.sin(performance.now() / 280);
      r.mesh.material.opacity = S.ring[r.id] * 0.9;
      r.mesh.scale.setScalar(s);
      r.mesh.quaternion.copy(camera.quaternion);
    }
    world.update(S.progress, camera);

    hud.az.textContent = fmt(az);
    hud.el.textContent = (THREE.MathUtils.radToDeg(el)).toFixed(1).padStart(5, '0') + '°';
    const err = Math.hypot(THREE.MathUtils.radToDeg(az - targetAz), THREE.MathUtils.radToDeg(el - targetEl));
    hud.err.textContent = S.slew > 0 ? err.toFixed(2) + '°' : '--';
    hud.link.textContent = S.link;
    hud.bar.style.height = S.progress * 100 + '%';
    renderer.render(scene, camera);
  });

  $('loading').classList.add('done');
  setTimeout(() => $('loading')?.remove(), 800);
  window.__portfolio = { S, tl, antenna, camera };
}
