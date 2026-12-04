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

// ---------- helicopter (generic, no CAD)
export function createHelicopter() {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xe8541c, roughness: 0.35, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf2f2ef, roughness: 0.4, metalness: 0.15, clearcoat: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x23282f, roughness: 0.55, metalness: 0.6 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1c2a36, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.72, clearcoat: 1 });

  // fuselage: lathe profile, axis along +X
  const prof = [[0.04, -2.2], [0.14, -1.6], [0.42, -0.9], [0.86, -0.2], [1.02, 0.5], [0.98, 1.2], [0.8, 1.9], [0.42, 2.45], [0.0, 2.62]].map(([r, a]) => new THREE.Vector2(r, a));
  const fus = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), paint);
  fus.rotation.z = -Math.PI / 2;
  fus.scale.set(1, 1, 0.92); // lathe axis is Y before rotation: scale.x -> vertical after rotation
  fus.scale.set(0.95, 1, 0.88);
  g.add(fus);
  // windshield + side windows
  const wind = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), glass);
  wind.scale.set(1.0, 0.62, 0.86);
  wind.position.set(1.25, 0.42, 0);
  g.add(wind);
  for (const z of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.04), glass);
    w.position.set(0.15, 0.45, z * 0.87);
    g.add(w);
  }
  // engine cowl + exhaust
  const cowl = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.9, 8, 16), white);
  cowl.rotation.z = Math.PI / 2;
  cowl.position.set(-0.45, 1.02, 0);
  g.add(cowl);
  const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.5, 12), dark);
  exh.rotation.z = Math.PI / 2;
  exh.position.set(-1.35, 1.1, 0.22);
  g.add(exh);

  // tail boom, stabilisers, fin
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.3, 4.4, 14), paint);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-3.85, 0.3, 0);
  g.add(boom);
  const stab = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 1.6), paint);
  stab.position.set(-5.0, 0.35, 0);
  g.add(stab);
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0); finShape.lineTo(0.9, 0); finShape.lineTo(0.35, 1.25); finShape.lineTo(0.0, 1.25); finShape.closePath();
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(finShape, { depth: 0.07, bevelEnabled: false }), white);
  fin.position.set(-6.05, 0.3, -0.035);
  g.add(fin);

  // main rotor: mast, hub, 4 drooping blades and a soft disc for motion blur
  const rotor = new THREE.Group();
  rotor.position.set(-0.05, 1.7, 0);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.45, 10), dark);
  mast.position.set(-0.05, 1.45, 0);
  g.add(mast);
  rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14), dark));
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.035, 0.3), dark);
    blade.position.x = 1.95;
    blade.rotation.z = -0.04; // droop
    arm.add(blade);
    arm.rotation.y = (i * Math.PI) / 2;
    rotor.add(arm);
  }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(4.0, 48), new THREE.MeshBasicMaterial({ color: 0x1b1f26, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  rotor.add(disc);
  g.add(rotor);

  // tail rotor
  const tail = new THREE.Group();
  tail.position.set(-6.0, 0.95, 0.14);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.1), dark);
    b.rotation.x = i * (Math.PI / 2);
    tail.add(b);
  }
  g.add(tail);

  // skids
  for (const z of [-0.92, 0.92]) {
    const skid = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 3.4, 4, 10), dark);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.3, -1.4, z);
    g.add(skid);
    for (const x of [-0.7, 1.1]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.95, 8), dark);
      strut.position.set(x, -0.95, z * 0.93);
      strut.rotation.x = z * 0.08;
      g.add(strut);
    }
  }
  // nav lights
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a2a, fog: false }));
  red.position.set(-6.1, 1.5, 0);
  const green = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), new THREE.MeshBasicMaterial({ color: 0x2aff6a, fog: false }));
  green.position.set(0.2, -0.3, 0.93);
  g.add(red, green);

  shadowAll(g, true, true);
  g.userData.update = (t) => {
    rotor.rotation.y = t * 24;
    tail.rotation.x = t * 40;
    red.visible = Math.sin(t * 7) > 0.6;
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
