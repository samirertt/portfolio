import * as THREE from 'three';

function stars(count, radius, size, color) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    // upper hemisphere biased, full sphere so the sky holds while camera climbs
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    pos.set([radius * r * Math.cos(th), radius * u, radius * r * Math.sin(th)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false });
  return new THREE.Points(g, m);
}

export function createWorld() {
  const group = new THREE.Group();

  // parallax star layers
  const far = stars(1800, 900, 1.3, 0xbfd4ff);
  const near = stars(500, 600, 2.2, 0xffffff);
  group.add(far, near);

  // ground
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(160, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0a1020, roughness: 1, metalness: 0 }),
  );
  group.add(ground);
  const grid = new THREE.GridHelper(160, 64, 0x1d3a52, 0x0f1c2e);
  grid.position.y = 0.01;
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  group.add(grid);

  // horizon glow
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(300, 300, 90, 64, 1, true),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, transparent: true, depthWrite: false, fog: false,
      vertexShader: 'varying float h; void main(){ h = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying float h; void main(){ float a = pow(1.0-h, 3.0)*0.55; gl_FragColor = vec4(0.10,0.28,0.45,a); }',
    }),
  );
  glow.position.y = 40;
  group.add(glow);

  // lights
  group.add(new THREE.HemisphereLight(0x6f8fc8, 0x0a0f1a, 0.9));
  const moon = new THREE.DirectionalLight(0xbcd6ff, 1.8);
  moon.position.set(-20, 30, 25);
  group.add(moon);
  const rim = new THREE.DirectionalLight(0x38e8ff, 0.8);
  rim.position.set(25, 6, -20);
  group.add(rim);

  return {
    group,
    update(progress, camera) {
      far.rotation.y = progress * 0.15;
      near.rotation.y = progress * 0.35;
      far.position.copy(camera.position);
      near.position.copy(camera.position);
    },
  };
}
