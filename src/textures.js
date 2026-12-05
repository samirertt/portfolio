import * as THREE from 'three';

// ---- deterministic noise helpers (periodic variants tile seamlessly)
export const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const mod = (a, p) => ((a % p) + p) % p;
function vnoise(x, y, p) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const X0 = p ? mod(xi, p) : xi, X1 = p ? mod(xi + 1, p) : xi + 1;
  const Y0 = p ? mod(yi, p) : yi, Y1 = p ? mod(yi + 1, p) : yi + 1;
  const a = hash(X0, Y0), b = hash(X1, Y0), c = hash(X0, Y1), d = hash(X1, Y1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** fractal noise in 0..1. `period` makes the base lattice wrap (for tiling textures). */
export function fbm(x, y, oct = 5, period = 0) {
  let s = 0, a = 0.5, f = 1, norm = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, period ? period * f : 0);
    norm += a;
    f *= 2;
    a *= 0.5;
  }
  return s / norm;
}

function canvasTex(size, draw, { repeat = true, srgb = true, w = size, h = size } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function pixels(size, fn, opts = {}) {
  return canvasTex(size, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const [r, gg, b] = fn(x / w, y / h, x, y);
      const i = (y * w + x) * 4;
      img.data[i] = r; img.data[i + 1] = gg; img.data[i + 2] = b; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, opts);
}

const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (A, B, t) => [mix(A[0], B[0], t), mix(A[1], B[1], t), mix(A[2], B[2], t)];

/** dry grass / earth, tileable */
export function groundTexture() {
  const A = [86, 98, 62], B = [128, 118, 74], C = [70, 66, 48];
  return pixels(512, (u, v, x, y) => {
    const n1 = fbm(u * 6, v * 6, 4, 6), n2 = fbm(u * 48, v * 48, 3, 48);
    let c = mix3(A, B, n1);
    c = mix3(c, C, Math.max(0, n2 - 0.45) * 1.6);
    const sp = hash(x, y) > 0.965 ? 22 : 0;
    const k = 0.82 + 0.3 * n2;
    return [c[0] * k + sp, c[1] * k + sp, c[2] * k + sp * 0.8];
  });
}

/** grey detail multiplier for terrain and rocks, tileable */
export function detailTexture() {
  return pixels(512, (u, v, x, y) => {
    const n = 0.6 * fbm(u * 10, v * 10, 4, 10) + 0.4 * fbm(u * 80, v * 80, 3, 80);
    const k = 150 + n * 105 + (hash(x, y) - 0.5) * 18;
    return [k, k, k];
  });
}

export function concreteTexture() {
  return pixels(256, (u, v, x, y) => {
    const n = fbm(u * 24, v * 24, 4, 24);
    const k = 128 + n * 70 + (hash(x, y) - 0.5) * 22;
    return [k, k * 0.99, k * 0.96];
  });
}

/** crinkled gold insulation foil (colour + usable as bump) */
export function foilTexture() {
  return pixels(256, (u, v) => {
    const n = fbm(u * 14, v * 14, 4, 14), r = fbm(u * 40 + 5, v * 40, 3, 40);
    const k = 0.55 + 0.45 * Math.pow(n, 1.2) + (r - 0.5) * 0.3;
    return [235 * k, 182 * k, 70 * k];
  });
}

export function foilBump() {
  return pixels(256, (u, v) => {
    const n = fbm(u * 14, v * 14, 4, 14), r = fbm(u * 40 + 5, v * 40, 3, 40);
    const k = (0.6 * n + 0.4 * r) * 255;
    return [k, k, k];
  }, { srgb: false });
}

/** silicon solar cells in a frame */
export function solarTexture() {
  return canvasTex(512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#12306a');
    grad.addColorStop(1, '#0b2150');
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
    const cols = 8, rows = 4;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = (i * w) / cols, y = (j * h) / rows;
      g.fillStyle = `rgb(${18 + ((i * 7 + j * 3) % 6)}, ${48 + ((i + j) % 5) * 2}, ${108 + ((i * 3 + j) % 7)})`;
      g.fillRect(x + 4, y + 4, w / cols - 8, h / rows - 8);
      g.strokeStyle = 'rgba(190,205,230,0.55)';
      g.lineWidth = 1;
      for (let k = 1; k < 6; k++) { // busbars
        g.beginPath(); g.moveTo(x + 4 + (k * (w / cols - 8)) / 6, y + 4); g.lineTo(x + 4 + (k * (w / cols - 8)) / 6, y + h / rows - 4); g.stroke();
      }
    }
  }, { repeat: false });
}

/** soft fractal-looking cumulus puff, top lit */
export function cloudTexture(seed) {
  return canvasTex(256, (g, w, h) => {
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 38; i++) {
      const x = w * (0.2 + rnd() * 0.6), y = h * (0.35 + rnd() * 0.3), r = w * (0.08 + rnd() * 0.16);
      const gr = g.createRadialGradient(x, y - r * 0.25, r * 0.1, x, y, r);
      const shade = 195 + Math.round((1 - y / h) * 60);
      gr.addColorStop(0, `rgba(255,255,255,0.55)`);
      gr.addColorStop(0.55, `rgba(${shade},${shade},${shade + 4},0.28)`);
      gr.addColorStop(1, 'rgba(210,218,232,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // flat grey-blue underside
    const under = g.createLinearGradient(0, h * 0.5, 0, h * 0.8);
    under.addColorStop(0, 'rgba(140,152,175,0)');
    under.addColorStop(1, 'rgba(120,132,160,0.35)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = under;
    g.fillRect(0, h * 0.5, w, h * 0.5);
  }, { repeat: false });
}

/** radial alpha mask: opaque in the middle, fading to nothing at the rim */
export function radialFade(start = 0.65) {
  return canvasTex(256, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, (w / 2) * start, w / 2, h / 2, w / 2);
    gr.addColorStop(0, '#fff');
    gr.addColorStop(1, '#000');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  }, { repeat: false, srgb: false });
}

/** equirect planet. The point under the antenna (u 0.25, v 0.5 after rotation) is forced to be land. */
export function earthTexture() {
  const W = 1024, H = 512;
  return pixels(W, (u, v) => {
    const du = Math.min(Math.abs(u - 0.25), 1 - Math.abs(u - 0.25)) * 2, dv = (v - 0.5);
    const near = Math.sqrt(du * du + dv * dv * 4);
    let land = fbm(u * 5, v * 3, 6) + Math.max(0, 0.18 - near) * 3.5;
    const sea = [14, 48, 96], shallow = [30, 96, 140];
    const grass = [84, 104, 66], dry = [132, 118, 82], high = [150, 146, 134];
    let c;
    if (land < 0.5) c = mix3(sea, shallow, Math.max(0, (land - 0.38) / 0.12));
    else {
      const e = fbm(u * 18, v * 11, 4);
      c = mix3(grass, dry, Math.min(1, Math.max(0, (e - 0.4) * 3)));
      c = mix3(c, high, Math.min(1, Math.max(0, (land - 0.62) * 4)));
    }
    if (near < 0.06) c = mix3(c, [90, 99, 68], 0.8 * (1 - near / 0.06));
    const cl = Math.max(0, fbm(u * 9 + 3, v * 6 + 8, 6) - 0.52) * 3;
    const w = Math.min(0.85, cl);
    return [mix(c[0], 255, w), mix(c[1], 255, w), mix(c[2], 255, w)];
  }, { repeat: false, w: W, h: H });
}

/** soft cloud cover for a thin shell around the planet (RGBA, tiles in longitude) */
export function earthCloudTexture() {
  const W = 1024, H = 512, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    const n = fbm(u * 8, v * 5, 6, 8) * 0.75 + fbm(u * 24 + 4, v * 14, 3) * 0.25;
    const a = Math.min(1, Math.max(0, (n - 0.5) * 3.2));
    const o = (y * W + x) * 4;
    img.data[o] = 250; img.data[o + 1] = 252; img.data[o + 2] = 255; img.data[o + 3] = a * 235;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}
