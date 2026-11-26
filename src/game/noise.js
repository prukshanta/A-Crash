// Deterministic noise toolbox (value-noise w/ analytic derivatives, tileable noise, voronoi, rng)
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(e0, e1, x) {
  let t = (x - e0) / (e1 - e0);
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return t * t * (3 - 2 * t);
}

let SEED = 1337;
export function setSeed(s) { SEED = s | 0; }

function ihash(x, y, s) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const hash2 = (x, y, s = SEED) => ihash(x, y, s);

const _o = { v: 0, dx: 0, dy: 0 };
// value noise with derivatives; returns shared object {v,dx,dy}
export function noiseD(x, y, s = SEED) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const dux = 30 * fx * fx * (fx - 1) * (fx - 1);
  const duy = 30 * fy * fy * (fy - 1) * (fy - 1);
  const a = ihash(ix, iy, s), b = ihash(ix + 1, iy, s), c = ihash(ix, iy + 1, s), d = ihash(ix + 1, iy + 1, s);
  const k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  _o.v = a + k1 * ux + k2 * uy + k4 * ux * uy;
  _o.dx = dux * (k1 + k4 * uy);
  _o.dy = duy * (k2 + k4 * ux);
  return _o;
}
export function vnoise(x, y, s = SEED) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = ihash(ix, iy, s), b = ihash(ix + 1, iy, s), c = ihash(ix, iy + 1, s), d = ihash(ix + 1, iy + 1, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x, y, oct = 5, s = SEED) {
  let a = 0.5, sum = 0, nrm = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * vnoise(x, y, s + i * 17);
    nrm += a;
    x = x * 2.03 + 11.7; y = y * 2.03 - 5.3; a *= 0.5;
  }
  return sum / nrm;
}
// erosion-like fbm (iq): accumulated derivatives damp amplitude on slopes
export function fbmErode(x, y, oct = 7, s = SEED) {
  let a = 0.5, sum = 0, dx = 0, dy = 0;
  for (let i = 0; i < oct; i++) {
    const n = noiseD(x, y, s + i * 31);
    dx += n.dx; dy += n.dy;
    sum += a * n.v / (1 + dx * dx + dy * dy);
    // rotate to break axis alignment
    const nx = 1.6 * x - 1.2 * y + 7.1, ny = 1.2 * x + 1.6 * y - 3.3;
    x = nx; y = ny; dx *= 1.0; a *= 0.5;
  }
  return sum;
}
export function ridged(x, y, oct = 6, s = SEED) {
  let a = 0.5, sum = 0, dx = 0, dy = 0, w = 1;
  for (let i = 0; i < oct; i++) {
    const n = noiseD(x, y, s + i * 13);
    dx += n.dx; dy += n.dy;
    const r = 1 - Math.abs(n.v * 2 - 1);
    sum += a * r * r * w / (1 + 0.6 * (dx * dx + dy * dy));
    w = clamp(r * 2, 0, 1);
    x = x * 2.02 + 3.7; y = y * 2.02 - 9.1; a *= 0.5;
  }
  return sum;
}

// ---- tileable noise on unit square (period p lattice cells) ----
function thash(ix, iy, p, s) { return ihash(((ix % p) + p) % p, ((iy % p) + p) % p, s); }
export function tnoise(u, v, p, s = 1) {
  const x = u * p, y = v * p;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = thash(ix, iy, p, s), b = thash(ix + 1, iy, p, s), c = thash(ix, iy + 1, p, s), d = thash(ix + 1, iy + 1, p, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function tfbm(u, v, p, oct = 5, s = 1) {
  let a = 0.5, sum = 0, nrm = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * tnoise(u, v, p, s + i * 7);
    nrm += a; p *= 2; a *= 0.5;
  }
  return sum / nrm;
}
// tileable worley: returns [f1, f2]
const _w = [0, 0];
export function tvoronoi(u, v, p, s = 1) {
  const x = u * p, y = v * p;
  const ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j;
    const px = cx + thash(cx, cy, p, s), py = cy + thash(cx, cy, p, s + 91);
    const d = Math.hypot(px - x, py - y);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
  }
  _w[0] = f1; _w[1] = f2;
  return _w;
}

// height (Float32Array w*h, tileable) -> tangent normal map RGBA8
export function normalsFromHeight(hf, w, h, strength) {
  const out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xl = hf[y * w + ((x - 1 + w) % w)], xr = hf[y * w + ((x + 1) % w)];
    const yu = hf[((y - 1 + h) % h) * w + x], yd = hf[((y + 1) % h) * w + x];
    let nx = (xl - xr) * strength, ny = (yu - yd) * strength, nz = 1;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const i = (y * w + x) * 4;
    out[i] = (nx * 0.5 + 0.5) * 255; out[i + 1] = (ny * 0.5 + 0.5) * 255; out[i + 2] = (nz * 0.5 + 0.5) * 255; out[i + 3] = 255;
  }
  return out;
}

// ---- anisotropic tileable noise (separate periods) ----
function thashXY(ix, iy, px, py, s) { return ihash(((ix % px) + px) % px, ((iy % py) + py) % py, s); }
export function tnoiseXY(u, v, px, py, s = 1) {
  const x = u * px, y = v * py;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = thashXY(ix, iy, px, py, s), b = thashXY(ix + 1, iy, px, py, s), c = thashXY(ix, iy + 1, px, py, s), d = thashXY(ix + 1, iy + 1, px, py, s);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function tfbmXY(u, v, px, py, oct = 4, s = 1) {
  let a = 0.5, sum = 0, nrm = 0;
  for (let i = 0; i < oct; i++) { sum += a * tnoiseXY(u, v, px, py, s + i * 7); nrm += a; px *= 2; py *= 2; a *= 0.5; }
  return sum / nrm;
}
