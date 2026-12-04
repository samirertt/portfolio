import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fbm, hash, detailTexture } from './textures.js';

export const WHEEL_R = 0.1225; // model units
export const LEG = 0.4;
export const SCALE = 2.2;
const HIP_Z = 0.116;

// ---- terrain height field (world units, local to the terrain group). Flat at the rim so it blends into the ground.
export function terrainHeight(x, z) {
  const h =
    3.0 * (fbm(x * 0.012 + 11, z * 0.012 + 3, 4) - 0.5) +
    1.1 * (fbm(x * 0.045 + 2, z * 0.045 + 9, 4) - 0.5) +
    0.32 * (fbm(x * 0.33 + 7, z * 0.33 + 1, 3) - 0.5);
  const e = Math.max(Math.abs(x), Math.abs(z));
  const t = THREE.MathUtils.clamp((e - 52) / 24, 0, 1);
  return (h + 2.4) * (1 - t * t * (3 - 2 * t));
}

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  gr.addColorStop(0, 'rgba(190,170,135,0.9)');
  gr.addColorStop(1, 'rgba(190,170,135,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createTerrain() {
  const size = 160, seg = 320;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const col = new Float32Array(pos.count * 3);
  const soil = new THREE.Color(0x5b4a37), grass = new THREE.Color(0x6a6a43), dry = new THREE.Color(0x8a7c58), rock = new THREE.Color(0x77716a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i), slope = 1 - nrm.getY(i);
    const n = fbm(x * 0.09 + 20, z * 0.09, 4);
    c.copy(grass).lerp(dry, THREE.MathUtils.clamp((n - 0.35) * 2.5, 0, 1));
    c.lerp(soil, THREE.MathUtils.clamp((0.5 - n) * 2.2, 0, 0.8));
    c.lerp(rock, THREE.MathUtils.clamp(slope * 6 - 0.15 + (h - 3) * 0.1, 0, 0.85));
    const k = 0.88 + 0.24 * fbm(x * 0.7, z * 0.7, 2);
    col.set([c.r * k, c.g * k, c.b * k], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dtex = detailTexture();
  dtex.repeat.set(45, 45);
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: dtex, bumpMap: dtex, bumpScale: 1.4, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  terrain.receiveShadow = true;

  const group = new THREE.Group();
  group.add(terrain);

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // rocks: noisy icospheres
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a847a, map: dtex, roughness: 0.92, flatShading: false });
  for (let i = 0; i < 80; i++) {
    const nearPath = i < 25; // small pebbles close to the path, big boulders well clear of the orbiting camera
    const x = (rnd() - 0.5) * 110, z = (rnd() < 0.5 ? -1 : 1) * (nearPath ? 2.5 + rnd() * 5 : 10 + rnd() * 42);
    const s = nearPath ? 0.12 + rnd() * 0.25 : 0.4 + rnd() * rnd() * 2.4;
    const g = new THREE.IcosahedronGeometry(1, 2);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const d = 0.78 + 0.45 * fbm(v.x * 1.7 + i * 3.1, v.y * 1.7 + v.z * 1.3, 3);
      p.setXYZ(k, v.x * d, v.y * d * 0.7, v.z * d);
    }
    g.computeVertexNormals();
    const rock = new THREE.Mesh(g, rockMat);
    rock.scale.set(s * (0.8 + rnd() * 0.6), s, s * (0.8 + rnd() * 0.6));
    rock.position.set(x, terrainHeight(x, z) + s * 0.12, z);
    rock.rotation.y = rnd() * 6;
    rock.castShadow = true;
    rock.receiveShadow = true;
    group.add(rock);
  }

  // dry grass tufts (instanced)
  const tuft = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.07, 0.3, 5).translate(0, 0.15, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    9000,
  );
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col2 = new THREE.Color();
  let n = 0;
  while (n < 9000) {
    const x = (rnd() - 0.5) * 120, z = (rnd() - 0.5) * 120;
    if (Math.abs(z) < 0.7) continue;
    const s = 0.4 + rnd() * 0.6;
    e.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, terrainHeight(x, z) - 0.02, z), q, new THREE.Vector3(s, s * (0.6 + rnd() * 0.8), s));
    tuft.setMatrixAt(n, m4);
    tuft.setColorAt(n, col2.setHSL(0.13 + rnd() * 0.05, 0.28 + rnd() * 0.15, 0.14 + rnd() * 0.12));
    n++;
  }
  tuft.castShadow = false;
  tuft.receiveShadow = true;
  group.add(tuft);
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
    const hip = mk('hip_' + side); hip.position.set(0, 0, s * HIP_Z); torso.add(hip);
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
  let torso = null, real = false;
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
    if (gltf) { torso = gltf.scene.getObjectByName('torso'); real = !!torso; }
  } catch (e) {
    console.info('[portfolio] spark.glb not available, using placeholder', e?.message);
  }
  if (!torso) torso = placeholderSpark();
  torso.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true;
      if (o.material && o.material.isMeshStandardMaterial) { o.material.envMapIntensity = 1; o.material.needsUpdate = true; }
    }
  });

  const rig = new THREE.Group();
  rig.scale.setScalar(SCALE);
  rig.add(torso);
  const n = (k) => torso.getObjectByName(k);
  const j = { hipL: n('hip_left'), hipR: n('hip_right'), shinL: n('shin_left'), shinR: n('shin_right'), wheelL: n('wheel_left'), wheelR: n('wheel_right'), lidar: n('lidar') };

  // dust puffs kicked up by the wheels
  const dotTex = softDot();
  const dust = [];
  const dustGroup = new THREE.Group();
  for (let i = 0; i < 48; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0, depthWrite: false }));
    s.userData = { life: 0 };
    dustGroup.add(s);
    dust.push(s);
  }
  let dustI = 0;

  const st = { pitch: 0, roll: 0, lastX: null, wheel: 0, t: 0 };
  return {
    rig, real, dustGroup,
    /** time in seconds, x = local terrain x of the robot. Returns nothing; positions the rig on the terrain. */
    update(time, x) {
      const dt = Math.min(0.05, time - st.t) || 0.016;
      st.t = time;
      if (st.lastX === null) st.lastX = x;
      const dx = x - st.lastX;
      st.lastX = x;
      st.wheel += dx / (WHEEL_R * SCALE); // rolling without slipping
      const zOff = HIP_Z * SCALE;
      const hL = terrainHeight(x, -zOff), hR = terrainHeight(x, zOff), hC = (hL + hR) / 2;
      const slope = (terrainHeight(x + 0.7, 0) - terrainHeight(x - 0.7, 0)) / 1.4;
      const k = 1 - Math.exp(-dt * 4);
      st.pitch += (Math.atan(slope) - st.pitch) * k;
      st.roll += (Math.atan((hR - hL) / (2 * zOff)) - st.roll) * k;
      // balance controller: small corrective pitch oscillation, a bit more while moving
      const moving = Math.min(1, Math.abs(dx) / (dt * 3 + 1e-3));
      const wob = 0.016 * Math.sin(time * 2.1) + 0.007 * Math.sin(time * 5.3 + 1) + 0.01 * Math.sin(time * 9.0) * moving;
      rig.position.set(x, hC, 0);
      rig.rotation.set(-st.roll * 0.5, 0, st.pitch + wob);

      // stance: torso height stays near-constant, each leg extends to reach its own ground (active suspension)
      const aNom = 0.46 + 0.1 * Math.sin(time * 0.55);
      const T = WHEEL_R + LEG * Math.cos(aNom);
      const need = (h) => THREE.MathUtils.clamp((T - (WHEEL_R + (h - hC) / SCALE)) / LEG, 0.25, 1);
      const aL = Math.acos(need(hL)), aR = Math.acos(need(hR));
      torso.position.y = T;
      if (j.hipL) j.hipL.rotation.z = aL;
      if (j.hipR) j.hipR.rotation.z = aR;
      if (j.shinL) j.shinL.rotation.z = -2 * aL;
      if (j.shinR) j.shinR.rotation.z = -2 * aR;
      for (const w of [j.wheelL, j.wheelR]) if (w) w.rotation.z = -st.wheel;
      if (j.lidar) j.lidar.rotation.y = time * 4;

      // dust
      if (Math.abs(dx) > 0.002) {
        for (const zz of [-zOff, zOff]) {
          const s = dust[dustI++ % dust.length];
          s.userData = { life: 1, vx: -0.4 - Math.random() * 0.4, vy: 0.3 + Math.random() * 0.3 };
          s.position.set(x - 0.35 + (Math.random() - 0.5) * 0.3, terrainHeight(x, zz) + 0.12, zz + (Math.random() - 0.5) * 0.2);
        }
      }
      for (const s of dust) {
        if (s.userData.life <= 0) { s.material.opacity = 0; continue; }
        s.userData.life -= dt * 0.8;
        s.position.x += s.userData.vx * dt;
        s.position.y += s.userData.vy * dt * 0.5;
        const a = Math.max(0, s.userData.life);
        s.material.opacity = 0.34 * a * Math.min(1, moving + 0.2);
        s.scale.setScalar(0.35 + (1 - a) * 1.5);
      }
    },
  };
}
