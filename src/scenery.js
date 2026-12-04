import * as THREE from 'three';

// ---------- clouds (atmosphere layer for the climb)
function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)');
  grd.addColorStop(0.5, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createClouds(pivot, dir) {
  const tex = blobTexture();
  const group = new THREE.Group();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const sprites = [];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const d = 90 + rnd() * 260; // distance along the beam
    const r = 30 + rnd() * 160; // away from it
    const a = rnd() * Math.PI * 2;
    const p = pivot.clone().addScaledVector(dir, d).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r * 0.5);
    if (p.y < 25) continue;
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.6, depthWrite: false, fog: false, color: 0xfff4e8 });
    const s = new THREE.Sprite(m);
    s.position.copy(p);
    s.scale.setScalar(50 + rnd() * 90);
    s.scale.y *= 0.55;
    group.add(s);
    sprites.push(s);
  }
  return {
    group,
    setDay(day) { for (const s of sprites) s.material.opacity = 0.6 * Math.min(1, day * 1.5); },
  };
}

// ---------- generic low-poly helicopter (no CAD)
export function createHelicopter() {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0xff6a2f, roughness: 0.55, metalness: 0.1, emissive: 0x3a1204 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b323d, roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x9fd0e8, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.8 });

  const fuselage = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), body);
  fuselage.scale.set(2.3, 1.2, 1.1);
  g.add(fuselage);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), glass);
  cockpit.scale.set(1.0, 0.8, 0.95);
  cockpit.position.set(1.35, 0.25, 0);
  g.add(cockpit);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.35, 4.2, 10), body);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-3.7, 0.25, 0);
  g.add(boom);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.08), body);
  fin.position.set(-5.6, 0.75, 0);
  fin.rotation.z = -0.3;
  g.add(fin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.5, 8), dark);
  mast.position.set(0, 1.35, 0);
  g.add(mast);

  const rotor = new THREE.Group();
  rotor.position.set(0, 1.65, 0);
  for (let i = 0; i < 2; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.04, 0.28), dark);
    blade.rotation.y = i * (Math.PI / 2);
    rotor.add(blade);
  }
  g.add(rotor);
  const tail = new THREE.Group();
  tail.position.set(-5.65, 0.8, 0.12);
  tail.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.18), dark));
  tail.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 1.0), dark));
  g.add(tail);

  for (const z of [-0.85, 0.85]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 8), dark);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.2, -1.35, z);
    g.add(skid);
    for (const x of [-0.7, 0.9]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), dark);
      strut.position.set(x, -0.95, z * 0.9);
      g.add(strut);
    }
  }
  g.userData.update = (t) => {
    rotor.rotation.y = t * 38;
    tail.rotation.z = t * 45;
    g.position.y += 0; // hover handled by caller
  };
  return g;
}

// ---------- stylised satellite
function panelTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#16356b'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#5f8fd6'; g.lineWidth = 2;
  for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
  for (let y = 0; y <= 128; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

export function createSatellite() {
  const g = new THREE.Group();
  const foil = new THREE.MeshStandardMaterial({ color: 0xd9b44a, metalness: 0.6, roughness: 0.35, emissive: 0x2a2208 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 0.8, roughness: 0.35 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(3, 3, 4), foil));
  const tex = panelTexture();
  const pm = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 8), metal);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(s * 2.6, 0, 0);
    g.add(arm);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(8, 0.06, 3.6), pm);
    panel.position.set(s * 7.1, 0, 0);
    g.add(panel);
  }
  // dish on the +Z face (faces Earth after lookAt)
  const pts = [];
  for (let i = 0; i <= 12; i++) { const r = (i / 12) * 1.4; pts.push(new THREE.Vector2(r, (r * r) / 2.2)); }
  const dish = new THREE.Mesh(new THREE.LatheGeometry(pts, 32), new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }));
  dish.rotation.x = Math.PI / 2; // bowl opens toward +Z
  dish.position.set(0, 0, 2.3);
  g.add(dish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), metal);
  mast.rotation.x = Math.PI / 2;
  mast.position.set(0, 0, 3.0);
  g.add(mast);
  g.scale.setScalar(1.3);
  return g;
}
