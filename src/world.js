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
  const far = stars(1800, 16000, 1.3, 0xbfd4ff);
  const near = stars(500, 12000, 2.2, 0xffffff);
  group.add(far, near);

  // sky dome: morning at the ground, fading into space as the camera climbs
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 32, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uDay: { value: 1 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; uniform float uDay;
        void main(){
          float h = clamp(vP.y, 0.0, 1.0);
          vec3 horizon = vec3(1.0, 0.82, 0.62);   // warm morning haze
          vec3 zenith  = vec3(0.30, 0.56, 0.88);
          vec3 day = mix(horizon, zenith, pow(h, 0.5));
          vec3 space = vec3(0.02, 0.027, 0.06);
          gl_FragColor = vec4(mix(space, day, uDay), 1.0);
        }`,
    }),
  );
  sky.renderOrder = -100;
  group.add(sky);

  // the planet, seen from space (flat ground disc covers the area around the antenna)
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 96, 48),
    new THREE.MeshStandardMaterial({ color: 0x4f6a52, roughness: 1, metalness: 0 }),
  );
  earth.position.y = -6000.6;
  group.add(earth);

  // ground
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x55604a, roughness: 1, metalness: 0 }),
  );
  group.add(ground);
  const grid = new THREE.GridHelper(160, 64, 0x7d8a6e, 0x66725a);
  grid.position.y = 0.01;
  grid.material.transparent = true;
  grid.material.opacity = 0.35;
  group.add(grid);

  // lights: low warm sun plus sky fill
  const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x4a5a40, 1.3);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b8, 3.0);
  sun.position.set(-30, 22, -18);
  group.add(sun);
  const rim = new THREE.DirectionalLight(0x38e8ff, 0.0);
  rim.position.set(25, 6, -20);
  group.add(rim);

  const dayC = new THREE.Color(0xe9cfb0), spaceC = new THREE.Color(0x05070f), tmp = new THREE.Color();

  const world = {
    group,
    update(progress, camera, scene) {
      const day = THREE.MathUtils.clamp(1 - (camera.position.y - 12) / 650, 0, 1);
      scene.fog.near = 80 + camera.position.y * 3;
      scene.fog.far = 420 + camera.position.y * 8;
      world.onDay?.(day);
      sky.material.uniforms.uDay.value = day;
      sky.position.copy(camera.position);
      scene.fog.color.copy(tmp.copy(spaceC).lerp(dayC, day));
      hemi.intensity = 0.25 + 1.05 * day;
      sun.intensity = 0.8 + 2.2 * day;
      rim.intensity = 0.25 * (1 - day);
      far.material.opacity = 0.85 * (1 - day);
      near.material.opacity = 0.85 * (1 - day);
      far.rotation.y = progress * 0.15;
      near.rotation.y = progress * 0.35;
      far.position.copy(camera.position);
      near.position.copy(camera.position);
    },
  };
  return world;
}
