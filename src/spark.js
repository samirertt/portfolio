import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { fbm, hash, detailTexture } from './textures.js';

export const WHEEL_R = 0.1225; // model units
export const LEG = 0.4;
export const SCALE = 2.2;
const HIP_Z = 0.116;

// ---- terrain height field (world units, local to the terrain group). Flat at the rim so it blends into the ground.
// Stones embedded along the robot's path make one wheel climb while the other stays low.
const STONES = [];
{
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let x = -38;
  let side = 1;
  while (x < 40) {
    STONES.push({ x, z: side * (0.2 + rnd() * 0.18), r: 0.4 + rnd() * 0.55, h: 0.14 + rnd() * 0.28 });
    side = -side;
    x += 2.2 + rnd() * 2.6;
  }
}
export const stoneList = STONES;

export function baseHeight(x, z) {
  const h =
    4.2 * (fbm(x * 0.012 + 11, z * 0.012 + 3, 4) - 0.5) +
    1.5 * (fbm(x * 0.045 + 2, z * 0.045 + 9, 4) - 0.5) +
    0.4 * (fbm(x * 0.33 + 7, z * 0.33 + 1, 3) - 0.5);
  const e = Math.max(Math.abs(x), Math.abs(z));
  const t = THREE.MathUtils.clamp((e - 52) / 24, 0, 1);
  return (h + 3.0) * (1 - t * t * (3 - 2 * t));
}
export function terrainHeight(x, z) {
  let h = baseHeight(x, z);
  if (Math.abs(z) < 1.6) {
    for (const st of STONES) {
      const dx = x - st.x;
      if (Math.abs(dx) > st.r) continue;
      const d2 = (dx * dx + (z - st.z) * (z - st.z)) / (st.r * st.r);
      if (d2 < 1) h += st.h * Math.sqrt(1 - d2);
    }
  }
  return h;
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

function buildGeometry(w, d, segX, segZ, cx = 0) {
  const geo = new THREE.PlaneGeometry(w, d, segX, segZ).rotateX(-Math.PI / 2);
  geo.translate(cx, 0, 0);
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
  return geo;
}

export function createTerrain() {
  const dtex = detailTexture();
  dtex.repeat.set(45, 45);
  const mat = (po) => new THREE.MeshStandardMaterial({ vertexColors: true, map: dtex, bumpMap: dtex, bumpScale: 1.4, roughness: 0.97, polygonOffset: true, polygonOffsetFactor: po, polygonOffsetUnits: po });
  const terrain = new THREE.Mesh(buildGeometry(160, 160, 256, 256), mat(-2));
  terrain.receiveShadow = true;
  // fine strip along the robot's path so the embedded stones read cleanly under the wheels
  const strip = new THREE.Mesh(buildGeometry(96, 8, 480, 40, 0), mat(-4));
  strip.receiveShadow = true;
  const group = new THREE.Group();
  group.add(terrain, strip);

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  // rocks: noisy icospheres
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x8a847a, map: dtex, roughness: 0.92, flatShading: false });
  for (let i = 0; i < 110; i++) {
    const nearPath = i < 25; // small pebbles close to the path, big boulders well clear of the orbiting camera
    const x = (rnd() - 0.5) * 110, z = (rnd() < 0.5 ? -1 : 1) * (nearPath ? 2.5 + rnd() * 5 : 10 + rnd() * 42);
    const s = nearPath ? 0.12 + rnd() * 0.25 : 0.4 + rnd() * rnd() * 3.2;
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

  // the stones embedded in the path (match the height field exactly), reused rock noise
  for (const [i, st] of STONES.entries()) {
    const g = new THREE.IcosahedronGeometry(1, 3);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k);
      const d = 0.94 + 0.12 * fbm(v.x * 2.2 + i * 5.3, v.y * 2.2 + v.z * 1.9, 3);
      p.setXYZ(k, v.x * d, Math.max(v.y, -0.2) * d, v.z * d);
    }
    g.computeVertexNormals();
    const rock = new THREE.Mesh(g, rockMat);
    rock.scale.set(st.r * 1.02, st.h * 1.05, st.r * 1.02);
    rock.position.set(st.x, baseHeight(st.x, st.z) - 0.01, st.z);
    rock.rotation.y = i * 1.7;
    rock.castShadow = true; rock.receiveShadow = true;
    group.add(rock);
  }

  // scattered pebbles (instanced)
  const peb = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), rockMat, 3500);
  for (let i = 0; i < 3500; i++) {
    const x = (rnd() - 0.5) * 130, z = (rnd() - 0.5) * 130;
    const sc = 0.03 + rnd() * rnd() * 0.16;
    e.set(rnd() * 6, rnd() * 6, rnd() * 6);
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(x, terrainHeight(x, z) + sc * 0.2, z), q, new THREE.Vector3(sc, sc * 0.7, sc * (0.8 + rnd() * 0.5)));
    peb.setMatrixAt(i, m4);
  }
  peb.castShadow = false; peb.receiveShadow = true;
  group.add(peb);

  // dry grass tufts (instanced)
  const tuft = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.07, 0.3, 5).translate(0, 0.15, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    9000,
  );
  const col2 = new THREE.Color();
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
  let torso = null, real = false, gltfScene = null;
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
    if (gltf) { gltfScene = gltf.scene; torso = gltf.scene.getObjectByName('torso'); real = !!torso; }
  } catch (e) {
    console.info('[portfolio] spark.glb not available, using placeholder', e?.message);
  }
  if (!torso) torso = placeholderSpark();

  // materials by part: painted shell, rubber tyres, machined rims, black sensors
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0xe9ecef, roughness: 0.38, metalness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const tyreMat = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.92, metalness: 0 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 0.35, metalness: 0.85 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3a4049, roughness: 0.42, metalness: 0.75 });
  const lidarMat = new THREE.MeshStandardMaterial({ color: 0x23272d, roughness: 0.5, metalness: 0.5 });
  if (real) {
    torso.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      const nm = o.name;
      if (nm.startsWith('waist')) o.material = shellMat;
      else if (nm.includes('tyre')) o.material = tyreMat;
      else if (nm.includes('rim')) o.material = rimMat;
      else if (nm.includes('hip') || nm.includes('shin')) o.material = legMat;
      else if (nm === 'lidar') o.material = lidarMat;
    });
  } else {
    torso.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  const rig = new THREE.Group();
  rig.add(torso);
  const n = (k) => torso.getObjectByName(k);
  const j = { hipL: n('hip_left'), hipR: n('hip_right'), shinL: n('shin_left'), shinR: n('shin_right'), wheelL: n('wheel_left'), wheelR: n('wheel_right'), lidar: n('lidar'), mount: n('sensor_mount') };

  // ---- sensors at their as-built place. The CAD shell tops out only ~0.09 m above the hip axis, so the URDF's
  // lidar offset floats it in mid air. Seat the lidar on the shell top (x unchanged) on a short mast, as in
  // spark_6motor.xml, and add the stereo camera on its rear arm (also from that file).
  const sensors = new THREE.Group();
  torso.add(sensors);
  if (real && j.lidar) {
    rig.updateMatrixWorld(true);
    const torsoY = torso.position.y;
    const shell = new THREE.Box3();
    torso.traverse((o) => { if (o.isMesh && o.name.startsWith('waist')) shell.expandByObject(o); });
    const lb = new THREE.Box3().setFromObject(j.lidar);
    const shellTop = shell.max.y - torsoY; // torso frame
    const lidarBottom = lb.min.y - torsoY, lidarY = j.lidar.getWorldPosition(new THREE.Vector3()).y - torsoY;
    const seat = shellTop + 0.016; // rests just above the shell on its mast flange
    const dy = seat - lidarBottom;
    j.lidar.parent.position.y += dy; // sensor_mount carries the lidar; shift it down onto the shell
    j.lidar.rotation.set(0, 0, 0); // fixed, does not spin
    const lx = lb.getCenter(new THREE.Vector3()).x;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, Math.max(0.02, seat - (shellTop - 0.04)), 12), legMat);
    mast.position.set(lx, (seat + shellTop - 0.04) / 2, 0);
    sensors.add(mast);
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.006, 24), legMat);
    flange.position.set(lx, seat - 0.003, 0);
    sensors.add(flange);
    console.info('[portfolio] spark lidar seated', { shellTop, lidarBottom, dy, lidarY });
  }
  // camera arm and stereo camera (rear, per spark_6motor.xml: arm at x -0.135, camera at x -0.22)
  const camY = 0.105;
  const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 10), legMat); arm1.position.set(-0.135, camY - 0.03, 0);
  const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 10), legMat); arm2.rotation.z = Math.PI / 2; arm2.position.set(-0.175, camY, 0);
  const camBody = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), lidarMat); camBody.position.set(-0.225, camY, 0);
  sensors.add(arm1, arm2, camBody);
  for (const z of [-0.03, 0.03]) {
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.1, metalness: 0.4 }));
    lens.rotation.z = Math.PI / 2; lens.position.set(-0.252, camY, z);
    sensors.add(lens);
  }
  sensors.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  rig.scale.setScalar(SCALE);

  // dust puffs kicked up by the wheels
  const dotTex = softDot();
  const dust = [];
  const dustGroup = new THREE.Group();
  for (let i = 0; i < 64; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, opacity: 0, depthWrite: false }));
    s.userData = { life: 0 };
    dustGroup.add(s);
    dust.push(s);
  }
  let dustI = 0;

  const Rw = WHEEL_R * SCALE;
  const zOff = HIP_Z * SCALE;
  // height of the wheel centre rolling over the ground at (x, z): the tyre envelope, so it climbs stones smoothly
  const wheelCentre = (x, z) => {
    let m = -1e9;
    for (let i = -6; i <= 6; i++) {
      const dx = (i / 6) * Rw;
      m = Math.max(m, terrainHeight(x + dx, z) + Math.sqrt(Math.max(0, Rw * Rw - dx * dx)));
    }
    return m;
  };

  const st = { pitch: 0, roll: 0, lastX: null, wheel: 0, t: 0, base: null, aL: 0.7, aR: 0.7, velX: 0 };
  return {
    rig, real, dustGroup, torso, lidar: j.lidar,
    /** time in seconds, x = local terrain x of the robot. Positions the rig on the terrain and runs the stance controller. */
    update(time, x) {
      const dt = Math.min(0.05, time - st.t) || 0.016;
      st.t = time;
      if (st.lastX === null) st.lastX = x;
      const dx = x - st.lastX;
      st.lastX = x;
      st.velX += (dx / dt - st.velX) * (1 - Math.exp(-dt * 6));
      st.wheel += dx / Rw; // rolling without slipping

      const cL = wheelCentre(x, -zOff), cR = wheelCentre(x, zOff);
      const cAvg = (cL + cR) / 2;
      const slope = (terrainHeight(x + 1.0, 0) - terrainHeight(x - 1.0, 0)) / 2.0;
      // torso reference height follows the ground slowly, so each leg has to absorb the bumps on its own side
      const target = cAvg - Rw;
      if (st.base === null) st.base = target;
      st.base += (target - st.base) * (1 - Math.exp(-dt * 3.2));
      const base = st.base;
      st.pitch += (Math.atan(slope) * 0.3 - st.pitch) * (1 - Math.exp(-dt * 3));
      st.roll += (Math.atan((terrainHeight(x, zOff) - terrainHeight(x, -zOff)) / (2 * zOff)) * 0.2 - st.roll) * (1 - Math.exp(-dt * 3));
      // balance controller: small corrective pitch oscillation, lean into the motion
      const moving = Math.min(1, Math.abs(st.velX) / 2);
      const wob = 0.012 * Math.sin(time * 2.1) + 0.005 * Math.sin(time * 5.3 + 1) + 0.008 * Math.sin(time * 9.0) * moving;
      const lean = Math.max(-0.08, Math.min(0.08, st.velX * 0.012));
      rig.position.set(x, base, 0);
      rig.rotation.set(-st.roll, 0, st.pitch + wob + lean);

      // independent legs: each wheel's centre height sets that leg's hip/knee angle
      const aNom = 0.7;
      const T = WHEEL_R + LEG * Math.cos(aNom);
      torso.position.y = T;
      const need = (c) => THREE.MathUtils.clamp((T - (c - base) / SCALE) / LEG, 0.3, 1);
      const angle = (c) => Math.acos(need(c));
      const kL = 1 - Math.exp(-dt * 16);
      st.aL += (angle(cL) - st.aL) * kL;
      st.aR += (angle(cR) - st.aR) * kL;
      if (j.hipL) j.hipL.rotation.z = st.aL;
      if (j.hipR) j.hipR.rotation.z = st.aR;
      if (j.shinL) j.shinL.rotation.z = -2 * st.aL;
      if (j.shinR) j.shinR.rotation.z = -2 * st.aR;
      for (const w of [j.wheelL, j.wheelR]) if (w) w.rotation.z = -st.wheel;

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
        s.material.opacity = 0.3 * a * Math.min(1, moving + 0.2);
        s.scale.setScalar(0.3 + (1 - a) * 1.3);
      }
    },
  };
}
