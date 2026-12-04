import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PIVOT, LIFT, ELEV_AXIS_SIGN, BORESIGHT } from './config.js';

const BASE = import.meta.env.BASE_URL + 'models/antenna/';

const steel = new THREE.MeshStandardMaterial({ color: 0x8a97a8, metalness: 0.7, roughness: 0.4 });
const dark = new THREE.MeshStandardMaterial({ color: 0x1c2330, metalness: 0.5, roughness: 0.6 });
const white = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide });

function mesh(geo, mat, pos = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  return m;
}

// Placeholder with the same three parts as the real model, authored in world coordinates.
function placeholder() {
  const [px, py, pz] = PIVOT;
  const pedestal = new THREE.Group();
  pedestal.name = 'pedestal';
  pedestal.add(mesh(new THREE.CylinderGeometry(1.6, 2.0, 0.5, 32), dark, [0, 0.25, 0]));
  pedestal.add(mesh(new THREE.CylinderGeometry(0.55, 0.8, py - 1.0, 24), steel, [0, 0.5 + (py - 1.0) / 2, 0]));

  const body = new THREE.Group();
  body.name = 'body';
  body.add(mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.35, 32), dark, [px, py - 0.55, pz]));
  body.add(mesh(new THREE.BoxGeometry(0.4, 1.2, 0.3), steel, [px, py, pz + 0.95]));
  body.add(mesh(new THREE.BoxGeometry(0.4, 1.2, 0.3), steel, [px, py, pz - 0.95]));
  body.add(mesh(new THREE.BoxGeometry(0.9, 0.9, 0.7), dark, [px + 0.95, py - 0.4, pz + 1.15])); // PLC cabinet
  body.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.6, 20), steel, [px, py - 0.3, pz])); // azimuth motor

  const reflector = new THREE.Group();
  reflector.name = 'reflector';
  const R = 2.4, f = 1.6;
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const r = (i / 24) * R;
    pts.push(new THREE.Vector2(r, (r * r) / (4 * f)));
  }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), white);
  dish.rotation.z = Math.PI / 2; // bowl axis +Y -> -X
  dish.position.set(px - 0.4, py, pz);
  reflector.add(dish);
  reflector.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12), steel, [px + 0.0, py, pz]).rotateZ(Math.PI / 2));
  reflector.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12), steel, [px, py, pz + 0.7]).rotateX(Math.PI / 2));
  reflector.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.9, 12), steel, [px, py, pz - 0.7]).rotateX(Math.PI / 2));
  const feed = mesh(new THREE.CylinderGeometry(0.05, 0.05, f + 0.2, 8), steel, [px - 0.4 - f / 2 - 0.1, py, pz]);
  feed.rotation.z = Math.PI / 2;
  reflector.add(feed);
  reflector.add(mesh(new THREE.SphereGeometry(0.16, 16, 12), dark, [px - 0.4 - f - 0.2, py, pz]));
  return { pedestal, body, reflector };
}

async function tryLoad(loader, url) {
  try {
    const head = await fetch(url, { method: 'HEAD' });
    const type = head.headers.get('content-type') || '';
    if (!head.ok || type.includes('text/html')) return null; // dev server SPA fallback
    return await loader.loadAsync(url);
  } catch {
    return null;
  }
}

function findPart(root, key) {
  let found = null;
  root.traverse((o) => {
    if (!found && o.name && o.name.toLowerCase().includes(key)) found = o;
  });
  return found;
}

function b64ToBuf(b64) {
  const bin = atob(b64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u.buffer;
}

async function loadReal() {
  // single-file preview build: models are embedded as base64 on window.__ANTENNA
  if (window.__ANTENNA) {
    const loader = new GLTFLoader();
    const [a, b, c] = await Promise.all(
      ['pedestal', 'body', 'reflector'].map((k) => loader.parseAsync(b64ToBuf(window.__ANTENNA[k]), '')),
    );
    return { pedestal: a.scene, body: b.scene, reflector: c.scene };
  }
  if (import.meta.env.VITE_PLACEHOLDER_ONLY) return null;
  const loader = new GLTFLoader();
  const single = await tryLoad(loader, BASE + 'antenna.glb');
  if (single) {
    const parts = {};
    for (const k of ['pedestal', 'body', 'reflector']) parts[k] = findPart(single.scene, k);
    if (parts.pedestal && parts.body && parts.reflector) {
      // detach so each part can be re-parented into the rig
      for (const k of Object.keys(parts)) parts[k].removeFromParent();
      return parts;
    }
  }
  const [a, b, c] = await Promise.all(
    ['pedestal', 'body', 'reflector'].map(async (k) => (k === 'reflector' ? (await tryLoad(loader, BASE + 'reflector_web.glb')) || tryLoad(loader, BASE + 'reflector.glb') : tryLoad(loader, BASE + k + '.glb'))),
  );
  if (a && b && c) return { pedestal: a.scene, body: b.scene, reflector: c.scene };
  return null;
}

// The decimated reflector has noisy per-vertex normals (blotchy shading). Weld it and rebuild normals
// with a crease angle so the dish reads as a smooth surface and the struts stay crisp.
function cleanReflector(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone();
    g.deleteAttribute('normal');
    const welded = mergeVertices(g, 1e-3);
    o.geometry = toCreasedNormals(welded, THREE.MathUtils.degToRad(50));
    o.material = new THREE.MeshStandardMaterial({ color: 0xa4a9b0, metalness: 0.3, roughness: 0.5, side: THREE.DoubleSide });
  });
}

/**
 * Builds the antenna rig. Returns the root group, the two joints and whether real CAD loaded.
 *   azimuth   rotates about +Y through PIVOT (body + reflector follow)
 *   elevation rotates about -Z through PIVOT (reflector only, nested inside azimuth)
 */
export async function createAntenna() {
  let parts = await loadReal();
  const real = !!parts;
  if (!parts) parts = placeholder();

  if (real) cleanReflector(parts.reflector);

  const root = new THREE.Group();
  const pivot = new THREE.Vector3(...PIVOT);
  root.position.y = LIFT;

  const azimuth = new THREE.Group();
  azimuth.position.copy(pivot);
  const elevation = new THREE.Group(); // same pivot: origin of azimuth group
  azimuth.add(elevation);

  parts.body.position.sub(pivot);
  parts.reflector.position.sub(pivot);
  azimuth.add(parts.body);
  elevation.add(parts.reflector);

  root.add(parts.pedestal, azimuth);

  const boresight = new THREE.Vector3(...BORESIGHT);
  return {
    root,
    azimuth,
    elevation,
    real,
    pivot: pivot.clone().add(new THREE.Vector3(0, LIFT, 0)), // world-space pivot
    setPose(azRad, elRad) {
      azimuth.rotation.y = azRad;
      elevation.rotation.z = ELEV_AXIS_SIGN * (Math.PI / 2 - elRad);
    },
    /** world-space boresight direction for a given pose */
    boresightFor(azRad, elRad) {
      return boresight
        .clone()
        .applyAxisAngle(new THREE.Vector3(0, 0, 1), ELEV_AXIS_SIGN * (Math.PI / 2 - elRad))
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), azRad);
    },
  };
}
