// Autonomy visualisation for the SPARK stop: lidar scan, depth camera, fused costmap, planned path.
// All geometry is small and updated in slices, so it stays cheap on phones.
import * as THREE from 'three';
import { terrainHeight, baseHeight, stoneList } from './spark.js';

export const ROUTE_X0 = -40, ROUTE_X1 = 40;
const smooth = (a, k) => a.map((_, i) => { let s = 0, n = 0; for (let j = -k; j <= k; j++) { const v = a[i + j]; if (v !== undefined) { s += v; n++; } } return s / n; });

/** Plan a route through the stones: dynamic programming over lateral offset, one column every 0.5 m. */
export function planRoute() {
  const dx = 0.5, zs = [];
  for (let z = -3.5; z <= 3.501; z += 0.5) zs.push(z);
  const xs = [];
  for (let x = ROUTE_X0; x <= ROUTE_X1 + 0.001; x += dx) xs.push(x);
  const cellCost = (x, z) => {
    let c = 1 + 0.12 * Math.abs(z);
    for (const s of stoneList) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r + 0.7) c += 40 * (1 - d / (s.r + 0.7)) * (0.6 + s.h * 2);
    }
    const gx = (baseHeight(x + 0.5, z) - baseHeight(x - 0.5, z)), gz = (baseHeight(x, z + 0.5) - baseHeight(x, z - 0.5));
    return c + 8 * (gx * gx + gz * gz);
  };
  const n = xs.length, m = zs.length;
  const dp = Array.from({ length: n }, () => new Float32Array(m).fill(1e9));
  const from = Array.from({ length: n }, () => new Int8Array(m));
  const mid = zs.indexOf(0);
  dp[0][mid] = 0;
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const c = cellCost(xs[i], zs[j]);
      for (let k = -1; k <= 1; k++) {
        const jj = j + k;
        if (jj < 0 || jj >= m) continue;
        const v = dp[i - 1][jj] + c + (k ? 0.35 : 0);
        if (v < dp[i][j]) { dp[i][j] = v; from[i][j] = k; }
      }
    }
  }
  let j = mid; // finish back on the centre line
  const zsel = new Array(n);
  for (let i = n - 1; i >= 0; i--) { zsel[i] = zs[j]; j -= from[i][j]; }
  const z = smooth(smooth(smooth(zsel, 3), 3), 2);
  const zAt = (x) => {
    const f = THREE.MathUtils.clamp((x - ROUTE_X0) / dx, 0, n - 1.001), i = Math.floor(f);
    return z[i] + (z[i + 1] - z[i]) * (f - i);
  };
  const yawAt = (x) => -Math.atan2(zAt(x + 0.6) - zAt(x - 0.6), 1.2);
  return { xs, z, zAt, yawAt, dx };
}

const TILT = 0.32;
const ramp = (t) => THREE.MathUtils.clamp(t, 0, 1);
const turbo = (t) => { // near = hot pink/orange, far = cyan/blue
  const st = [[1.0, 0.25, 0.5], [1.0, 0.75, 0.2], [0.25, 0.95, 0.75], [0.12, 0.3, 0.75]];
  const f = ramp(t) * 3, i = Math.min(2, Math.floor(f)), k = f - i;
  return st[i].map((v, c) => v + (st[i + 1][c] - v) * k);
};

export function createAutonomy({ renderer, scene, spark, parent, route }) {
  const group = new THREE.Group();
  group.visible = false;
  const addMat = (o = {}) => new THREE.PointsMaterial({ size: 0.1, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
  const tmp = new THREE.Vector3();

  // ---- lidar: 5 rings of returns on the ground (a 3D-lidar style scan) plus rays that sweep around
  const RINGS = [2.2, 3.4, 5.0, 7.0, 9.5], AZ = 120, N = RINGS.length * AZ;
  const lpos = new Float32Array(N * 3), lcol = new Float32Array(N * 3), lrange = new Float32Array(N), lobst = new Uint8Array(N);
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  lgeo.setAttribute('color', new THREE.BufferAttribute(lcol, 3));
  const lpts = new THREE.Points(lgeo, addMat({ size: 0.11 }));
  lpts.frustumCulled = false;
  const RAYS = AZ / 2;
  const rpos = new Float32Array(RAYS * 6), rcol = new Float32Array(RAYS * 6);
  const rgeo = new THREE.BufferGeometry();
  rgeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
  rgeo.setAttribute('color', new THREE.BufferAttribute(rcol, 3));
  const rlines = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  rlines.frustumCulled = false;
  group.add(lpts, rlines);
  let sweep = 0;

  // ---- depth camera: frustum + the real depth image, rendered from the camera's own viewpoint at low resolution
  const FR_L = 5, FOV_V = 58, ASPECT = 16 / 9;
  const hh = Math.tan(THREE.MathUtils.degToRad(FOV_V / 2)) * FR_L, hw = hh * ASPECT;
  const frustum = new THREE.Group();
  const corners = [[FR_L, hh, hw], [FR_L, hh, -hw], [FR_L, -hh, -hw], [FR_L, -hh, hw]];
  const fl = [], ff = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[(i + 1) % 4];
    fl.push(0, 0, 0, ...a, ...a, ...b);
    ff.push(0, 0, 0, ...a, ...b);
  }
  const fgeoL = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fl, 3));
  const fgeoF = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ff, 3));
  const fLines = new THREE.LineSegments(fgeoL, new THREE.LineBasicMaterial({ color: 0x38e8ff, transparent: true, depthWrite: false }));
  const fFaces = new THREE.Mesh(fgeoF, new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  frustum.add(fLines, fFaces);
  group.add(frustum);

  const DW = 96, DH = 54;
  const rt = new THREE.WebGLRenderTarget(DW, DH, { type: THREE.UnsignedByteType, depthBuffer: true });
  const dcam = new THREE.PerspectiveCamera(FOV_V, ASPECT, 0.3, 14);
  const dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const buf = new Uint8Array(DW * DH * 4);
  // point cloud made from the depth pixels
  const cpos = new Float32Array(DW * DH * 3), ccol = new Float32Array(DW * DH * 3);
  const cgeo = new THREE.BufferGeometry();
  cgeo.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
  cgeo.setAttribute('color', new THREE.BufferAttribute(ccol, 3));
  const cloud = new THREE.Points(cgeo, addMat({ size: 0.1, opacity: 0 }));
  cloud.frustumCulled = false;
  group.add(cloud);
  const dcanvas = document.getElementById('depth-img');
  const dctx = dcanvas?.getContext('2d');
  const dimg = dctx?.createImageData(DW, DH);
  const renderDepth = () => {
    if (!dctx) return;
    const prevBg = scene.background, prevFog = scene.fog, prevAuto = renderer.shadowMap.autoUpdate;
    const prevClear = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
    group.visible = false; spark.rig.visible = false;
    const hidden = [];
    for (const c of scene.children) if (c !== parent && c.visible) { c.visible = false; hidden.push(c); }
    scene.background = null; scene.fog = null; scene.overrideMaterial = dmat;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.setClearColor(0xff0000, 1);
    renderer.clear(); renderer.render(scene, dcam);
    renderer.setRenderTarget(null); renderer.setClearColor(prevClear, prevA);
    renderer.shadowMap.autoUpdate = prevAuto;
    scene.overrideMaterial = null; scene.background = prevBg; scene.fog = prevFog;
    for (const c of hidden) c.visible = true;
    group.visible = true; spark.rig.visible = true;
    renderer.readRenderTargetPixels(rt, 0, 0, DW, DH, buf);
    const n = dcam.near, f = dcam.far;
    const th = Math.tan(THREE.MathUtils.degToRad(FOV_V / 2));
    let pc = 0;
    for (let y = 0; y < DH; y++) {
      for (let x = 0; x < DW; x++) {
        const i = ((DH - 1 - y) * DW + x) * 4, o = (y * DW + x) * 4;
        const d = (buf[i] + buf[i + 1] / 255 + buf[i + 2] / 65025) / 255; // gl depth 0..1
        if (d > 0.9995 || buf[i] > 250 && buf[i + 1] < 3) { dimg.data[o] = 6; dimg.data[o + 1] = 10; dimg.data[o + 2] = 20; dimg.data[o + 3] = 255; continue; }
        const zn = 2 * d - 1, vz = (2 * n * f) / (f + n - zn * (f - n));
        const c = turbo((vz - 0.5) / 11);
        dimg.data[o] = c[0] * 255; dimg.data[o + 1] = c[1] * 255; dimg.data[o + 2] = c[2] * 255; dimg.data[o + 3] = 255;
        // back-project this depth pixel into the scene: it becomes one point of the cloud
        const nx = ((x + 0.5) / DW) * 2 - 1, ny = 1 - ((y + 0.5) / DH) * 2;
        tmp.set(nx * th * ASPECT * vz, ny * th * vz, -vz).applyMatrix4(dcam.matrixWorld);
        cpos[pc * 3] = tmp.x - parent.position.x; cpos[pc * 3 + 1] = tmp.y - parent.position.y + 0.08; cpos[pc * 3 + 2] = tmp.z - parent.position.z;
        ccol[pc * 3] = c[0] * 0.5; ccol[pc * 3 + 1] = c[1] * 0.5; ccol[pc * 3 + 2] = c[2] * 0.5;
        pc++;
      }
    }
    dctx.putImageData(dimg, 0, 0);
    cgeo.attributes.position.needsUpdate = true; cgeo.attributes.color.needsUpdate = true;
    cgeo.setDrawRange(0, pc);
    cgeo.computeBoundingSphere();
  };

  // ---- fused costmap: a grid draped on the terrain ahead of the robot
  const G = 28, CELL = 0.5, SIZE = G * CELL, PX = 8;
  const cmGeo = new THREE.PlaneGeometry(SIZE, SIZE, G, G).rotateX(-Math.PI / 2);
  const cmCanvas = document.createElement('canvas'); cmCanvas.width = cmCanvas.height = G * PX;
  const cmCtx = cmCanvas.getContext('2d');
  const cmTex = new THREE.CanvasTexture(cmCanvas); cmTex.magFilter = THREE.NearestFilter; cmTex.minFilter = THREE.LinearFilter; cmTex.colorSpace = THREE.SRGBColorSpace;
  const cmMat = new THREE.MeshBasicMaterial({ map: cmTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const costmap = new THREE.Mesh(cmGeo, cmMat);
  costmap.frustumCulled = false;
  group.add(costmap);
  const cost = new Float32Array(G * G); // 0 free .. 1 lethal
  let gx0 = NaN, gz0 = NaN, drawnR = -1;
  const rebuildGrid = (cx, cz) => {
    gx0 = cx; gz0 = cz;
    const p = cmGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const wx = cx + (i % (G + 1)) * CELL - SIZE / 2, wz = cz + Math.floor(i / (G + 1)) * CELL - SIZE / 2;
      p.setXYZ(i, wx, terrainHeight(wx, wz) + 0.09, wz);
    }
    p.needsUpdate = true;
    cmGeo.computeBoundingSphere();
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
      const wx = cx + (c + 0.5) * CELL - SIZE / 2, wz = cz + (r + 0.5) * CELL - SIZE / 2;
      const bump = terrainHeight(wx, wz) - baseHeight(wx, wz);
      const sx = baseHeight(wx + 0.5, wz) - baseHeight(wx - 0.5, wz), sz = baseHeight(wx, wz + 0.5) - baseHeight(wx, wz - 0.5);
      cost[r * G + c] = Math.min(1, bump * 5 + (sx * sx + sz * sz) * 6);
    }
    drawnR = -1;
  };
  const drawGrid = (rx, rz, radius) => {
    drawnR = radius;
    cmCtx.clearRect(0, 0, G * PX, G * PX);
    for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
      const wx = gx0 + (c + 0.5) * CELL - SIZE / 2, wz = gz0 + (r + 0.5) * CELL - SIZE / 2;
      if (Math.hypot(wx - rx, wz - rz) > radius) continue;
      // inflate: lethal cells plus a cost halo from neighbours
      let v = cost[r * G + c];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < G && cc >= 0 && cc < G) v = Math.max(v, cost[rr * G + cc] * (dr || dc ? 0.55 : 1));
      }
      const x = c * PX, y = (G - 1 - r) * PX; // canvas y is flipped against plane z
      cmCtx.fillStyle = v > 0.7 ? 'rgba(255,70,90,0.8)' : v > 0.25 ? 'rgba(255,170,60,0.62)' : v > 0.05 ? 'rgba(255,220,90,0.4)' : 'rgba(40,200,255,0.2)';
      cmCtx.fillRect(x + 1, y + 1, PX - 2, PX - 2);
    }
    cmTex.needsUpdate = true;
  };

  // ---- planned route as a glowing chevron ribbon draped on the terrain
  const np = route.xs.length;
  const rib = new Float32Array(np * 2 * 3), uv = new Float32Array(np * 2 * 2), idx = [];
  for (let i = 0; i < np; i++) {
    const x = route.xs[i], z = route.z[i], yaw = route.yawAt(x), nx = Math.sin(yaw) * 0.14, nz = Math.cos(yaw) * 0.14;
    for (const s of [-1, 1]) {
      const px = x + nx * s, pz = z + nz * s, o = (i * 2 + (s > 0 ? 1 : 0)) * 3;
      rib[o] = px; rib[o + 1] = terrainHeight(px, pz) + 0.13; rib[o + 2] = pz;
      uv[(i * 2 + (s > 0 ? 1 : 0)) * 2] = i * 0.5; uv[(i * 2 + (s > 0 ? 1 : 0)) * 2 + 1] = s > 0 ? 1 : 0;
    }
    if (i < np - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const rgeoP = new THREE.BufferGeometry();
  rgeoP.setAttribute('position', new THREE.BufferAttribute(rib, 3));
  rgeoP.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  rgeoP.setIndex(idx);
  const chev = document.createElement('canvas'); chev.width = 64; chev.height = 32;
  { const g = chev.getContext('2d'); g.clearRect(0, 0, 64, 32); g.strokeStyle = '#9dffb8'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(14, 4); g.lineTo(42, 16); g.lineTo(14, 28); g.stroke(); }
  const chevTex = new THREE.CanvasTexture(chev); chevTex.wrapS = THREE.RepeatWrapping; chevTex.colorSpace = THREE.SRGBColorSpace;
  const ribMat = new THREE.MeshBasicMaterial({ map: chevTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, blending: THREE.AdditiveBlending });
  const ribbon = new THREE.Mesh(rgeoP, ribMat);
  ribbon.frustumCulled = false;
  const goal = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.5, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9dffb8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(ribbon, goal);

  let lastDepth = 0, centred = false;
  return {
    group,
    /** phase 0..4 (1 lidar, 2 depth camera, 3 costmap, 4 plan); (rx,rz) robot position and yaw in terrain coordinates */
    update(time, phase, rx, rz, yaw, ry) {
      group.visible = phase > 0.001;
      if (!group.visible) return;
      const origin = tmp.set(rx, ry + 1.35, rz);
      const lv = ramp(phase * 2) * (phase > 3 ? 0.5 : 1);
      lpts.material.opacity = lv; rlines.material.opacity = lv * 0.4;

      // lidar: refresh a slice of the returns each frame, brightest at the sweep head
      const per = 40;
      for (let s = 0; s < per; s++) {
        const a = (sweep + s) % AZ, az = (a / AZ) * Math.PI * 2;
        for (let r = 0; r < RINGS.length; r++) {
          const i = r * AZ + a, d = RINGS[r], px = rx + Math.cos(az) * d, pz = rz + Math.sin(az) * d;
          const y = terrainHeight(px, pz);
          lpos[i * 3] = px; lpos[i * 3 + 1] = y + 0.06; lpos[i * 3 + 2] = pz;
          lobst[i] = terrainHeight(px, pz) - baseHeight(px, pz) > 0.1 ? 1 : 0;
          lrange[i] = d;
        }
      }
      sweep = (sweep + per) % AZ;
      for (let r = 0; r < RINGS.length; r++) for (let a = 0; a < AZ; a++) {
        const i = r * AZ + a, age = (((sweep - a) % AZ) + AZ) % AZ / AZ; // 0 = just swept
        const k = 0.25 + 0.75 * Math.pow(1 - age, 3);
        const c = lobst[i] ? [1, 0.45, 0.35] : turbo(lrange[i] / 11 * 0.9 + 0.1);
        const f = lobst[i] ? Math.max(k, 0.7) : k;
        lcol[i * 3] = c[0] * f; lcol[i * 3 + 1] = c[1] * f; lcol[i * 3 + 2] = c[2] * f;
      }
      lgeo.attributes.position.needsUpdate = true; lgeo.attributes.color.needsUpdate = true;
      lgeo.setDrawRange(0, N);
      for (let k = 0; k < RAYS; k++) {
        const a = k * 2, i = 2 * AZ + a, age = (((sweep - a) % AZ) + AZ) % AZ / AZ, f = Math.pow(1 - age, 4);
        rpos[k * 6] = origin.x; rpos[k * 6 + 1] = origin.y; rpos[k * 6 + 2] = origin.z;
        rpos[k * 6 + 3] = lpos[i * 3]; rpos[k * 6 + 4] = lpos[i * 3 + 1]; rpos[k * 6 + 5] = lpos[i * 3 + 2];
        rcol[k * 6] = 0.2 * f; rcol[k * 6 + 1] = 0.9 * f; rcol[k * 6 + 2] = f;
        rcol[k * 6 + 3] = 0.1 * f; rcol[k * 6 + 4] = 0.4 * f; rcol[k * 6 + 5] = 0.5 * f;
      }
      rgeo.attributes.position.needsUpdate = true; rgeo.attributes.color.needsUpdate = true;

      // depth camera frustum, aligned with the robot's heading and pointing slightly down
      const dv = ramp(phase - 1);
      frustum.visible = dv > 0.001;
      if (frustum.visible) {
        frustum.position.set(rx + Math.cos(yaw) * 0.5, ry + 0.9, rz - Math.sin(yaw) * 0.5);
        frustum.rotation.set(0, yaw, -TILT);
        cloud.material.opacity = ramp(dv * 2) * (phase > 3 ? 0.55 : 0.95);
        fLines.material.opacity = dv * 0.8; fFaces.material.opacity = dv * 0.07;
        if (time - lastDepth > 0.16 && dv > 0.05) {
          lastDepth = time;
          const wp = frustum.position.clone().add(parent.position); // terrain group is offset in the world
          dcam.position.copy(wp); dcam.rotation.set(0, 0, 0);
          dcam.lookAt(wp.x + Math.cos(yaw) * Math.cos(TILT) * 5, wp.y - Math.sin(TILT) * 5, wp.z - Math.sin(yaw) * Math.cos(TILT) * 5);
          dcam.updateMatrixWorld(true);
          renderDepth();
        }
      }

      // costmap: recentre in whole cells ahead of the robot, reveal outwards from the robot
      const mv = ramp(phase - 2);
      costmap.visible = mv > 0.001;
      if (costmap.visible) {
        const cx = Math.round((rx + 3) / CELL) * CELL, cz = Math.round(rz / CELL) * CELL;
        if (cx !== gx0 || cz !== gz0) rebuildGrid(cx, cz);
        const radius = Math.round((1 + mv * 9) * 2) / 2;
        if (radius !== drawnR || drawnR < 0) drawGrid(rx, rz, radius);
        cmMat.opacity = Math.min(1, mv * 2) * (phase > 3 ? 0.55 : 1);
      }

      // plan: chevrons flowing along the route, growing ahead of the robot
      const pv = ramp(phase - 3);
      ribbon.visible = goal.visible = pv > 0.001;
      if (ribbon.visible) {
        const i0 = Math.max(0, Math.floor((rx - 3 - ROUTE_X0) / route.dx)), i1 = Math.min(np - 1, Math.floor((rx + 3 + 22 * pv - ROUTE_X0) / route.dx));
        rgeoP.setDrawRange(i0 * 6, Math.max(0, (i1 - i0) * 6));
        chevTex.offset.x = -time * 0.9; chevTex.repeat.x = 1;
        ribMat.opacity = Math.min(1, pv * 3);
        const gx = route.xs[i1], gz = route.z[i1];
        goal.position.set(gx, terrainHeight(gx, gz) + 0.16, gz);
        goal.scale.setScalar(1 + 0.15 * Math.sin(time * 4));
        goal.material.opacity = pv;
      }
    },
  };
}
