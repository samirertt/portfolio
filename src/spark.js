import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export const WHEEL_R = 0.1225; // model units
export const LEG = 0.4;
export const SCALE = 2.2;

// ---- terrain: low-poly rough ground, flat at the edges so it blends into the world ground
export function terrainHeight(x, z) {
  const h =
    0.9 * Math.sin(x * 0.09 + 1.2) * Math.cos(z * 0.07) +
    0.5 * Math.sin(x * 0.23 + z * 0.31) +
    0.22 * Math.sin(x * 0.61) * Math.sin(z * 0.57) +
    0.12 * Math.sin(x * 1.7 + z * 1.3);
  const e = Math.max(Math.abs(x), Math.abs(z));
  const t = THREE.MathUtils.clamp((e - 52) / 24, 0, 1);
  return (h + 1.6) * (1 - t * t * (3 - 2 * t));
}

export function createTerrain() {
  const size = 160, seg = 200;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const lo = new THREE.Color(0x4a5640), hi = new THREE.Color(0x8a7a5e), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = terrainHeight(pos.getX(i), pos.getZ(i));
    pos.setY(i, h);
    c.copy(lo).lerp(hi, THREE.MathUtils.clamp((h - 0.6) / 2.0 + (Math.sin(i * 12.9898) * 0.5 + 0.5) * 0.12, 0, 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));

  const group = new THREE.Group();
  group.add(terrain);
  // rocks beside the path
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77705f, flatShading: true, roughness: 1 });
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 90; i++) {
    const x = (rnd() - 0.5) * 100, z = (rnd() < 0.5 ? -1 : 1) * (3 + rnd() * 48);
    const s = 0.3 + rnd() * rnd() * 2.2;
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), rockMat);
    rock.scale.set(s * (0.8 + rnd() * 0.6), s * (0.5 + rnd() * 0.5), s * (0.8 + rnd() * 0.6));
    rock.position.set(x, terrainHeight(x, z) + s * 0.15, z);
    rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    group.add(rock);
  }
  return group;
}

// ---- robot
function placeholderSpark() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.5, roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x20252d, metalness: 0.3, roughness: 0.7 });
  const mk = (name) => { const o = new THREE.Group(); o.name = name; return o; };
  const torso = mk('torso');
  torso.position.y = WHEEL_R + LEG;
  torso.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.28, 0.3), mat));
  for (const [s, side] of [[-1, 'left'], [1, 'right']]) {
    const hip = mk('hip_' + side); hip.position.set(0, 0, s * 0.116); torso.add(hip);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), mat); thigh.position.y = -0.1; hip.add(thigh);
    const shin = mk('shin_' + side); shin.position.y = -0.2; hip.add(shin);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), mat); sh.position.y = -0.1; shin.add(sh);
    const wheel = mk('wheel_' + side); wheel.position.y = -0.2; shin.add(wheel);
    const tyre = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.05, 24), dark); tyre.rotation.x = Math.PI / 2; wheel.add(tyre);
    wheel.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.06), mat));
  }
  return torso;
}

export async function createSpark() {
  let torso = null;
  let real = false;
  try {
    const loader = new GLTFLoader();
    let gltf = null;
    if (window.__SPARK) {
      const bin = atob(window.__SPARK);
      const u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      gltf = await loader.parseAsync(u.buffer, '');
    } else if (!import.meta.env.VITE_PLACEHOLDER_ONLY) {
      const url = import.meta.env.BASE_URL + 'models/spark/spark.glb';
      const head = await fetch(url, { method: 'HEAD' });
      if (head.ok && !(head.headers.get('content-type') || '').includes('text/html')) gltf = await loader.loadAsync(url);
    }
    if (gltf) {
      torso = gltf.scene.getObjectByName('torso');
      real = !!torso;
    }
  } catch (e) {
    console.info('[portfolio] spark.glb not available, using placeholder', e?.message);
  }
  if (!torso) torso = placeholderSpark();

  const rig = new THREE.Group();
  rig.scale.setScalar(SCALE);
  rig.add(torso);
  const n = (k) => torso.getObjectByName(k);
  const j = {
    hipL: n('hip_left'), hipR: n('hip_right'),
    shinL: n('shin_left'), shinR: n('shin_right'),
    wheelL: n('wheel_left'), wheelR: n('wheel_right'),
    lidar: n('lidar'),
  };
  return {
    rig, real,
    /** t seconds for the idle motion, wheelAngle in radians (driven by travelled distance) */
    pose(t, wheelAngle) {
      const a = 0.5 + 0.42 * Math.sin(t * 0.9); // hip flexion (rad): the squat cycle
      torso.position.y = WHEEL_R + LEG * Math.cos(a);
      for (const hip of [j.hipL, j.hipR]) if (hip) hip.rotation.z = a;
      for (const shin of [j.shinL, j.shinR]) if (shin) shin.rotation.z = -2 * a;
      for (const w of [j.wheelL, j.wheelR]) if (w) w.rotation.z = wheelAngle;
      if (j.lidar) j.lidar.rotation.y = t * 3;
    },
  };
}
