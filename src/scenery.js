import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cloudTexture, foilTexture, foilBump, solarTexture } from './textures.js';

const shadowAll = (o, cast = true, receive = false) => o.traverse((m) => { if (m.isMesh) { m.castShadow = cast; m.receiveShadow = receive; } });

// ---------- clouds: layered cumulus sprites that fade as the camera passes through them
export function createClouds(pivot, dir) {
  const texs = [1, 2, 3, 4].map(cloudTexture);
  const group = new THREE.Group();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const sprites = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 110; i++) {
    const d = 70 + rnd() * 300;
    const r = 70 + rnd() * 230;
    const a = rnd() * Math.PI * 2;
    const p = pivot.clone().addScaledVector(dir, d).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.45);
    if (p.y < 30) continue;
    const m = new THREE.SpriteMaterial({ map: texs[i % 4], transparent: true, opacity: 0, depthWrite: false, fog: false });
    const s = new THREE.Sprite(m);
    s.position.copy(p);
    const sc = 60 + rnd() * 130;
    s.scale.set(sc, sc * 0.55, 1);
    s.userData.base = 0.4 + rnd() * 0.3;
    group.add(s);
    sprites.push(s);
  }
  const tmp = new THREE.Vector3();
  let dayNow = 1;
  return {
    group,
    setDay(d) { dayNow = d; },
    update(camera) {
      for (const s of sprites) {
        const dist = s.position.distanceTo(camera.position);
        const near = THREE.MathUtils.smoothstep(dist, 30, 130);
        s.material.opacity = s.userData.base * near * Math.min(1, dayNow * 1.6);
      }
    },
  };
}

// ---------- fixed-wing VTOL (quad-plane, generic, no CAD): lift rotors on twin booms, pusher prop, gimbal payload
function wingShape(rootLE, tipLE, rootTE, tipTE, span) {
  const sh = new THREE.Shape();
  sh.moveTo(rootLE, 0); sh.lineTo(tipLE, span); sh.lineTo(tipTE, span); sh.lineTo(rootTE, 0); sh.closePath();
  return sh;
}

export function createHelicopter() { // name kept for the call sites; this is the VTOL
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf1f3f5, roughness: 0.32, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1 });
  const grey = new THREE.MeshPhysicalMaterial({ color: 0x59616c, roughness: 0.4, metalness: 0.35, clearcoat: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2127, roughness: 0.5, metalness: 0.5 });
  const carbon = new THREE.MeshStandardMaterial({ color: 0x14171b, roughness: 0.35, metalness: 0.7 });
  const accent = new THREE.MeshPhysicalMaterial({ color: 0xe8541c, roughness: 0.4, metalness: 0.1, clearcoat: 0.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0e1822, roughness: 0.05, metalness: 0.3, clearcoat: 1 });

  // fuselage: slender lathe, axis along +X (nose at +x)
  const prof = [[0.05, -4.6], [0.2, -4.0], [0.38, -3.0], [0.5, -1.6], [0.56, 0.0], [0.55, 1.2], [0.47, 2.6], [0.3, 3.8], [0.12, 4.4], [0.0, 4.55]].map(([r, a]) => new THREE.Vector2(r, a));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), white);
  fus.rotation.z = -Math.PI / 2;
  fus.scale.set(0.92, 1, 1);
  g.add(fus);
  // accent belt, dark nose radome, dorsal hatch, tail cone
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.575, 0.575, 0.34, 48, 1, true), accent);
  belt.rotation.z = Math.PI / 2; belt.scale.set(1, 1, 0.92); belt.position.set(1.7, 0, 0);
  g.add(belt);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.31, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.55), grey);
  nose.rotation.z = -Math.PI / 2; nose.position.set(3.88, 0, 0);
  g.add(nose);
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.56), grey);
  hatch.position.set(0.5, 0.55, 0);
  g.add(hatch);
  const bump = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), glass);
  bump.scale.set(1.8, 0.7, 1); bump.position.set(0.5, 0.58, 0);
  g.add(bump);

  // gimballed EO/IR ball under the nose
  const gimbal = new THREE.Group();
  gimbal.position.set(2.7, -0.52, 0);
  const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 24), dark);
  yoke.position.y = 0.05; gimbal.add(yoke);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 28, 18), carbon);
  ball.position.y = -0.12; gimbal.add(ball);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.06, 20), glass);
  lens.rotation.z = Math.PI / 2; lens.position.set(0.19, -0.12, 0); gimbal.add(lens);
  g.add(gimbal);

  // main wing (high, slightly swept, tapered) with panel lines, ailerons, winglets
  const wingMat = white;
  for (const side of [-1, 1]) {
    const geo = new THREE.ExtrudeGeometry(wingShape(0.95, 0.45, -1.0, -0.62, 7.2), { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 3 });
    geo.translate(0, 0, -0.065);
    const wing = new THREE.Mesh(geo, wingMat);
    wing.rotation.x = -Math.PI / 2;
    wing.scale.set(1, -side, 1);
    wing.position.set(0.1, 0.62, 0);
    g.add(wing);
    // aileron + flap seams as thin dark panels on top
    for (const [x0, x1, z0, z1] of [[-0.92, -0.7, 4.0, 7.0], [-0.98, -0.8, 0.9, 3.8]]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.02, 0.012, z1 - z0), grey);
      seam.position.set(0.1 + (x0 + x1) / 2, 0.62 + 0.115, side * (z0 + z1) / 2);
      g.add(seam);
    }
    // winglet
    const wl = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.05), white);
    wl.position.set(0.1 - 0.25, 0.62 + 0.28, side * 7.2);
    wl.rotation.x = side * 0.18;
    g.add(wl);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshBasicMaterial({ color: side < 0 ? 0xff2a2a : 0x2aff6a, fog: false }));
    tip.position.set(0.1 - 0.35, 0.62 + 0.55, side * 7.3);
    g.add(tip);
  }

  // twin booms, lift rotors (quad), tail
  const rotors = [];
  const tilts = [];
  for (const side of [-1, 1]) {
    const z = side * 2.6;
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 6.2, 16), carbon);
    boom.rotation.z = Math.PI / 2; boom.position.set(-1.9, 0.38, z);
    g.add(boom);
    const fairing = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.9, 6, 12), white);
    fairing.rotation.z = Math.PI / 2; fairing.position.set(-0.1, 0.5, z);
    g.add(fairing);
    for (const x of [1.15, -2.75]) {
      // tilt pivot: nacelle + rotor swing from vertical lift to forward thrust
      const tilt = new THREE.Group();
      tilt.position.set(x, 0.5, z);
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.28, 20), dark);
      nac.position.set(0, 0.08, 0);
      tilt.add(nac);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 8), carbon);
      post.position.set(x, 0.43, z);
      g.add(post);
      const hub = new THREE.Group();
      hub.position.set(0, 0.26, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 14), accent);
      hub.add(cap);
      for (let i = 0; i < 2; i++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.016, 0.1), carbon);
        blade.rotation.y = i * Math.PI;
        blade.rotation.z = 0.08;
        hub.add(blade);
      }
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.82, 36), new THREE.MeshBasicMaterial({ color: 0x20252c, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
      disc.rotation.x = -Math.PI / 2; hub.add(disc);
      tilt.add(hub);
      g.add(tilt);
      tilts.push(tilt);
      rotors.push({ hub, dir: (x > 0) === (side > 0) ? 1 : -1 });
    }
  }
  // tail: horizontal stabiliser between the boom ends and two fins
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.05, 5.2), white);
  stab.position.set(-4.85, 0.5, 0);
  g.add(stab);
  for (const side of [-1, 1]) {
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0); finShape.lineTo(0.8, 0); finShape.lineTo(0.35, 1.15); finShape.lineTo(0.0, 1.15); finShape.closePath();
    const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.05, bevelEnabled: false }), white);
    fin.position.set(-5.25, 0.5, side * 2.6 - 0.025);
    g.add(fin);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
    fl.position.set(-5.0, 1.62, side * 2.6);
    g.add(fl);
  }

  // pusher motor and prop (folded/stopped in hover)
  const pm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 20), dark);
  pm.rotation.z = Math.PI / 2; pm.position.set(-4.75, 0, 0);
  g.add(pm);
  const prop = new THREE.Group();
  prop.position.set(-5.0, 0, 0);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.1, 0.09), carbon);
    b.rotation.x = i * Math.PI;
    b.position.y = 0;
    prop.add(b);
  }
  prop.rotation.x = 0.3;
  g.add(prop);

  // antennas, pitot, strobes
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.015), carbon);
  blade.position.set(-1.0, 0.7, 0);
  g.add(blade);
  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 8), carbon);
  pitot.rotation.z = Math.PI / 2; pitot.position.set(4.78, 0, 0);
  g.add(pitot);
  const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
  strobe.position.set(-4.6, 0.3, 0);
  g.add(strobe);
  // small tail skids so it can sit on the ground
  for (const side of [-1, 1]) {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), carbon);
    sk.position.set(-2.0, 0.1, side * 2.6);
    g.add(sk);
  }

  shadowAll(g, true, true);
  // flight state: 0 = hover on the lift rotors, 1 = cruise (rotors tilted forward, pusher prop running)
  g.userData.flight = 0;
  g.userData.update = (t) => {
    const f = g.userData.flight;
    const e = f * f * (3 - 2 * f);
    for (const tl of tilts) tl.rotation.z = -e * (Math.PI / 2);
    for (const r of rotors) r.hub.rotation.y = t * (55 + 25 * e) * r.dir;
    prop.rotation.x = t * 70 * Math.max(0, (f - 0.35) / 0.65) + 0.3;
    strobe.visible = Math.sin(t * 6) > 0.85;
    gimbal.rotation.y = Math.sin(t * 0.5) * 0.5;
    ball.rotation.z = Math.sin(t * 0.7) * 0.08;
  };
  return g;
}

// ---------- satellite
export function createSatellite() {
  const g = new THREE.Group();
  const ftex = foilTexture(); ftex.repeat.set(1.5, 1.5);
  const fbump = foilBump(); fbump.repeat.set(1.5, 1.5);
  const foil = new THREE.MeshStandardMaterial({ map: ftex, bumpMap: fbump, bumpScale: 2.2, metalness: 0.85, roughness: 0.32 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc4cbd5, metalness: 0.9, roughness: 0.3 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 0.7, roughness: 0.45 });
  const white = new THREE.MeshStandardMaterial({ color: 0xeceff2, metalness: 0.3, roughness: 0.45, side: THREE.DoubleSide });

  const bus = new THREE.Mesh(new RoundedBoxGeometry(3, 3, 4, 4, 0.12), foil);
  g.add(bus);
  // radiator panel and a few bus details
  const rad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 3.2), white);
  rad.position.set(0, 1.52, 0);
  g.add(rad);
  for (const [x, z] of [[-0.9, -1.4], [0.9, -1.4]]) {
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 0.3, 10), darkMetal);
    th.rotation.x = Math.PI / 2;
    th.position.set(x, -1.0, z - 2.05);
    g.add(th);
  }
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.5, 14), darkMetal);
  st.position.set(1.0, 1.7, 1.0);
  g.add(st);

  // solar wings: yoke, frame, cell texture
  const stex = solarTexture();
  const solarMat = new THREE.MeshPhysicalMaterial({ map: stex, metalness: 0.55, roughness: 0.28, clearcoat: 0.6, side: THREE.DoubleSide });
  const wings = [];
  for (const s of [-1, 1]) {
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 10), metal);
    yoke.rotation.z = Math.PI / 2;
    yoke.position.set(s * 2.6, 0, 0);
    g.add(yoke);
    const wing = new THREE.Group();
    wing.position.set(s * 3.7, 0, 0);
    for (let i = 0; i < 2; i++) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.07, 3.7), metal);
      frame.position.set(s * (1.95 + i * 3.8), 0, 0);
      const cells = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 3.5), solarMat);
      cells.rotation.x = -Math.PI / 2;
      cells.position.y = 0.045;
      const cells2 = cells.clone();
      cells2.rotation.x = Math.PI / 2;
      cells2.position.y = -0.045;
      const seg = new THREE.Group();
      seg.position.copy(frame.position);
      frame.position.set(0, 0, 0);
      seg.add(frame, cells, cells2);
      wing.add(seg);
    }
    g.add(wing);
    wings.push(wing);
  }
  // main dish on +Z (faces the Earth after lookAt) with feed on struts
  const pts = [];
  for (let i = 0; i <= 14; i++) { const r = (i / 14) * 1.5; pts.push(new THREE.Vector2(r, (r * r) / 2.4)); }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), white);
  dish.rotation.x = Math.PI / 2;
  dish.position.set(0, 0, 2.2);
  g.add(dish);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), metal);
    strut.position.set(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 3.2);
    strut.lookAt(0, 0, 4.15);
    strut.rotateX(Math.PI / 2);
    g.add(strut);
  }
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.35, 12), darkMetal);
  feed.rotation.x = Math.PI / 2;
  feed.position.set(0, 0, 4.1);
  g.add(feed);
  // whip antenna
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 3, 6), metal);
  whip.position.set(-1.1, 1.8, -0.8);
  g.add(whip);

  g.scale.setScalar(1.3);
  shadowAll(g, true, true);
  g.userData.update = (t) => { for (const [i, w] of wings.entries()) w.rotation.x = Math.sin(t * 0.2) * 0.12; };
  return g;
}
