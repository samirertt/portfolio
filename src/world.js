import * as THREE from 'three';
import { groundTexture, detailTexture, concreteTexture, radialFade, earthTexture, earthCloudTexture, fbm } from './textures.js';

export const SUN_DIR = new THREE.Vector3(0.7, 0.3, 0.35).normalize();

const SKY_FRAG = `
varying vec3 vP; uniform float uDay; uniform vec3 uSun;
void main(){
  vec3 d = normalize(vP);
  float h = d.y;
  vec3 horizon = vec3(0.98, 0.80, 0.62);
  vec3 mid     = vec3(0.50, 0.70, 0.93);
  vec3 zenith  = vec3(0.16, 0.35, 0.72);
  float t = clamp(h, 0.0, 1.0);
  vec3 sky = mix(horizon, mid, smoothstep(0.0, 0.28, t));
  sky = mix(sky, zenith, smoothstep(0.18, 0.85, t));
  float sd = max(dot(d, uSun), 0.0);
  // sun: wide warm glow, tight glow, disc
  sky += vec3(1.0, 0.68, 0.40) * pow(sd, 6.0) * 0.30;
  sky += vec3(1.0, 0.85, 0.62) * pow(sd, 60.0) * 0.55;
  sky += vec3(1.0, 0.95, 0.85) * smoothstep(0.9993, 0.9997, sd) * 9.0;
  // haze hugging the horizon, stronger toward the sun
  sky = mix(sky, horizon * 1.05, exp(-max(h, 0.0) * 12.0) * (0.35 + 0.35 * sd));
  if (h < 0.0) sky = mix(horizon * 0.92, vec3(0.45, 0.43, 0.34), smoothstep(0.0, -0.3, h));
  vec3 space = vec3(0.010, 0.014, 0.034);
  vec3 sunSpace = vec3(1.0, 0.97, 0.9) * smoothstep(0.9996, 0.99985, sd) * 12.0;
  gl_FragColor = vec4(mix(space + sunSpace, sky, uDay), 1.0);
}`;

function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uDay: { value: 1 }, uSun: { value: SUN_DIR.clone() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: SKY_FRAG,
  });
}

function stars(count, radius, size, color) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    pos.set([radius * r * Math.cos(th), radius * u, radius * r * Math.sin(th)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, opacity: 0.85, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
}

export function createWorld(renderer) {
  const group = new THREE.Group();

  // ---- sky dome, stars
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 24), skyMaterial());
  sky.renderOrder = -100;
  group.add(sky);
  const far = stars(2200, 16000, 1.3, 0xbfd4ff);
  const near = stars(600, 12000, 2.3, 0xffffff);
  group.add(far, near);

  // ---- image based lighting from the morning sky
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial()));
  const envMap = pmrem.fromScene(envScene, 0.03).texture;

  // ---- planet seen from space (+ atmosphere rim)
  const earthTex = earthTexture();
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(6000, 128, 64),
    new THREE.MeshStandardMaterial({ map: earthTex, roughness: 0.95, metalness: 0 }),
  );
  earth.rotation.x = -Math.PI / 2;
  earth.position.y = -6000.8;
  group.add(earth);

  // drifting cloud shell above the surface: parallax against the land and a softer, more lived-in Earth
  const cloudShell = new THREE.Mesh(
    new THREE.SphereGeometry(6000 * 1.005, 96, 48),
    new THREE.MeshStandardMaterial({ map: earthCloudTexture(), transparent: true, roughness: 1, metalness: 0, depthWrite: false }),
  );
  cloudShell.rotation.x = -Math.PI / 2;
  cloudShell.position.copy(earth.position);
  group.add(cloudShell);

  const atmoMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uAmt: { value: 0 } },
    vertexShader: 'varying vec3 vN; void main(){ vN = normalize(normalMatrix*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 vN; uniform float uAmt; void main(){ float i = pow(max(0.0, 0.62 - dot(vN, vec3(0.,0.,1.))), 3.0); gl_FragColor = vec4(vec3(0.35,0.62,1.0)*i*2.4*uAmt, i*uAmt); }',
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(6000 * 1.022, 96, 48), atmoMat);
  atmo.position.copy(earth.position);
  group.add(atmo);

  // ---- ground around the antenna: textured, fading into the planet
  const gtex = groundTexture();
  gtex.repeat.set(160, 160);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(900, 96).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: gtex, roughness: 1, alphaMap: radialFade(0.72), transparent: true }),
  );
  ground.receiveShadow = true;
  group.add(ground);

  // concrete pad under the antenna
  const ctex = concreteTexture();
  ctex.repeat.set(3, 3);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.3, 5.6), new THREE.MeshStandardMaterial({ map: ctex, color: 0x9a9a94, roughness: 0.92 }));
  pad.position.y = -0.14;
  pad.receiveShadow = true;
  group.add(pad);

  // distant ridge line for depth (ignores fog, tinted by the sky)
  const N = 240, pts = [], idx = [];
  const col = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const h = 22 + 70 * fbm(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5, 5) ** 1.4;
    for (const [y, c] of [[-6, 0.0], [h, 1.0]]) {
      pts.push(Math.cos(a) * 820, y, Math.sin(a) * 820);
      col.push(0.36 + 0.2 * c, 0.44 + 0.18 * c, 0.52 + 0.14 * c);
    }
    if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  rg.setIndex(idx);
  const ridgeMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false, transparent: true });
  const ridge = new THREE.Mesh(rg, ridgeMat);
  ridge.renderOrder = -50;
  group.add(ridge);

  // ---- lights
  const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x4a5a40, 0.35);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(innerWidth < 800 ? 1024 : 2048, innerWidth < 800 ? 1024 : 2048);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.09;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  group.add(sun, sun.target);
  const earthshine = new THREE.DirectionalLight(0x6f9bff, 0);
  earthshine.position.set(0, -1, 0);
  group.add(earthshine);

  const dayC = new THREE.Color(0xd9c4a8), spaceC = new THREE.Color(0x05070f), tmp = new THREE.Color();
  const smooth = THREE.MathUtils.smoothstep;

  const world = {
    group,
    sunDir: SUN_DIR,
    envMap,
    /** focus: point the shadow follows; half: shadow box half size */
    update(progress, camera, scene, focus, half) {
      const y = camera.position.y;
      const day = THREE.MathUtils.clamp(1 - (y - 12) / 650, 0, 1);
      world.onDay?.(day);
      scene.fog.near = 80 + y * 3;
      scene.fog.far = 420 + y * 8;
      scene.fog.color.copy(tmp.copy(spaceC).lerp(dayC, day));
      scene.environmentIntensity = 0.1 + 0.55 * day;
      sky.material.uniforms.uDay.value = day;
      sky.position.copy(camera.position);
      hemi.intensity = 0.1 + 0.3 * day;
      sun.intensity = 2.2 + 0.9 * day;
      earthshine.intensity = 0.9 * (1 - day) * smooth(y, 300, 900);
      far.material.opacity = 0.9 * (1 - day);
      near.material.opacity = 0.9 * (1 - day);
      far.position.copy(camera.position); near.position.copy(camera.position);
      far.rotation.y = progress * 0.15; near.rotation.y = progress * 0.3;
      atmoMat.uniforms.uAmt.value = smooth(y, 150, 900);
      cloudShell.rotation.z = progress * 0.35;
      cloudShell.visible = y > 300;
      ridgeMat.opacity = (1 - smooth(y, 40, 600)) * day;
      ridge.visible = ridgeMat.opacity > 0.01;
      ridge.position.x = camera.position.x * 0.0; // ridge stays around the origin

      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(SUN_DIR, 90);
      const cam = sun.shadow.camera;
      if (cam.right !== half) {
        cam.left = -half; cam.right = half; cam.top = half; cam.bottom = -half;
        cam.updateProjectionMatrix();
      }
    },
  };
  return world;
}
