// Anatomical animal meshes built from lofted tubes (spline paths with per-station elliptical cross-sections).
// All animals face +x, stand on y = 0, z is the lateral axis. Every vertex carries rig + material attributes so the
// whole animal stays ONE draw call (legs, neck, trunk, tail and ears are animated in the vertex shader, see animal_mat.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, vnoise, clamp } from './noise.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
export const S = (r, g, b) => [Math.pow(r / 255, 2.2), Math.pow(g / 255, 2.2), Math.pow(b / 255, 2.2)];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const n2 = (x, z, s) => vnoise(x, z, s);
export const scl = (c, f) => [c[0] * f, c[1] * f, c[2] * f];

// ---------------------------------------------------------------- legacy primitives (the vehicle models still use limb())
export function ellipsoid(c, r, rotZ = 0, seg = 14, rings = 9) {
  const pos = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const th = Math.PI * i / rings, ct = Math.cos(th), st = Math.sin(th);
    for (let j = 0; j <= seg; j++) { const ph = TAU * j / seg; pos.push(r[0] * ct, r[1] * st * Math.cos(ph), r[2] * st * Math.sin(ph)); }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (rotZ) g.applyMatrix4(new THREE.Matrix4().makeRotationZ(rotZ));
  g.translate(c[0], c[1], c[2]); return g;
}
export function limb(p0, p1, r0, r1, seg = 8) {
  const a = new V3(...p0), b = new V3(...p1), axis = b.clone().sub(a), len = axis.length(); axis.normalize();
  const up = Math.abs(axis.y) > 0.95 ? new V3(1, 0, 0) : new V3(0, 1, 0), u = new V3().crossVectors(axis, up).normalize(), v = new V3().crossVectors(axis, u).normalize();
  const rings = [], th = [0, 0.5, 1.0, 1.3];
  for (const t of th) rings.push([-r0 * Math.cos(t), r0 * Math.sin(t)]);
  rings.push([len * 0.5, (r0 + r1) / 2]);
  for (const t of th.slice().reverse()) rings.push([len + r1 * Math.cos(t), r1 * Math.sin(t)]);
  const pos = [], idx = [];
  for (const [s, rad] of rings) for (let j = 0; j <= seg; j++) {
    const ph = TAU * j / seg, cx = Math.cos(ph) * rad, cy = Math.sin(ph) * rad;
    pos.push(a.x + axis.x * s + u.x * cx + v.x * cy, a.y + axis.y * s + u.y * cx + v.y * cy, a.z + axis.z * s + u.z * cx + v.z * cy);
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < seg; j++) { const k = i * (seg + 1) + j, m = k + seg + 1; idx.push(k, m, k + 1, k + 1, m, m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- lofting
function catmull(a, b, c, d, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); }
function spline(ctrl, sub) {
  const n = ctrl.length, k = ctrl[0].length, out = [];
  if (n === 1) return [ctrl[0].slice()];
  for (let i = 0; i < n - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(n - 1, i + 2)];
    for (let s = 0; s < sub; s++) { const t = s / sub, v = new Array(k); for (let c = 0; c < k; c++) v[c] = catmull(p0[c], p1[c], p2[c], p3[c], t); out.push(v); }
  }
  out.push(ctrl[n - 1].slice()); return out;
}
export const pathAt = (ctrl, sub = 10) => spline(ctrl, sub);
const _s = new V3(), _u = new V3(), _t = new V3(), _a = new V3(), _b = new V3(), _n = new V3();

// tube({pts, a, b, e, up, seg, sub, capS, capE, rip})
//   a = radius along the "up" axis, b = radius along the side axis (numbers or per-control arrays)
//   e = super-ellipse exponent (2 = ellipse, >2 boxier);  capS / capE: rounded end cap length (null = open, 0 = flat disc)
export function tube(o) {
  const { pts, seg = 12, sub = 3 } = o, n = pts.length, U = new V3(...(o.up || [0, 1, 0]));
  const arr = (v, d) => Array.isArray(v) ? v : new Array(n).fill(v ?? d);
  const A = arr(o.a, 0.1), B = arr(o.b ?? o.a, 0.1), E = arr(o.e, 2);
  const st = spline(pts.map((p, i) => [p[0], p[1], p[2], A[i], B[i], E[i]]), sub), m = st.length;
  if (o.rip) for (let i = 0; i < m; i++) { const f = 1 + o.rip[0] * Math.sin(i / (m - 1) * o.rip[1]) * (0.4 + 0.6 * i / (m - 1)); st[i][3] *= f; st[i][4] *= f; }
  const tan = st.map((s, i) => { const p = st[Math.max(0, i - 1)], q = st[Math.min(m - 1, i + 1)]; return new V3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(); });
  // station list incl. caps: {c, T, a, b, e, k (scale)}
  const rings = [], capPsi = [0, 0.38, 0.75, 1.1, 1.38];
  const mk = (i, k, shift) => ({ c: new V3(st[i][0], st[i][1], st[i][2]).addScaledVector(tan[i], shift), T: tan[i], a: st[i][3], b: st[i][4], e: st[i][5], k });
  if (o.capS != null) { if (o.capS > 0) for (const ps of capPsi) rings.push(mk(0, Math.sin(ps), -o.capS * Math.cos(ps))); else rings.push(mk(0, 0, 0)); }
  for (let i = 0; i < m; i++) rings.push(mk(i, 1, 0));
  if (o.capE != null) { if (o.capE > 0) for (const ps of capPsi.slice().reverse()) rings.push(mk(m - 1, Math.sin(ps), o.capE * Math.cos(ps))); else rings.push(mk(m - 1, 0, 0)); }
  const R = rings.length, pos = new Float32Array(R * (seg + 1) * 3), grid = [];
  for (let i = 0; i < R; i++) {
    const r = rings[i]; _s.crossVectors(r.T, U); if (_s.lengthSq() < 1e-5) _s.crossVectors(r.T, Math.abs(r.T.x) < 0.9 ? _a.set(1, 0, 0) : _a.set(0, 0, 1)); _s.normalize(); _u.crossVectors(_s, r.T).normalize();
    const row = [], p2 = 2 / Math.max(1.2, r.e);
    for (let k = 0; k <= seg; k++) {
      const ph = TAU * k / seg, c = Math.cos(ph), sn = Math.sin(ph), cx = Math.sign(c) * Math.pow(Math.abs(c), p2), sy = Math.sign(sn) * Math.pow(Math.abs(sn), p2);
      const v = r.c.clone().addScaledVector(_s, r.b * r.k * cx).addScaledVector(_u, r.a * r.k * sy); row.push(v);
      const q = (i * (seg + 1) + k) * 3; pos[q] = v.x; pos[q + 1] = v.y; pos[q + 2] = v.z;
    }
    grid.push(row);
  }
  // optional outward displacement (muscle / bone / fold definition): disp(x, y, z, t, ph) -> metres along the ring's outward direction
  if (o.disp) for (let i = 0; i < R; i++) for (let k = 0; k <= seg; k++) {
    const v = grid[i][k]; _n.copy(v).sub(rings[i].c); const l = _n.length(); if (l < 1e-6) continue;
    const dd = o.disp(v.x, v.y, v.z, i / (R - 1), k / seg); if (!dd) continue; v.addScaledVector(_n, dd / l);
    const q = (i * (seg + 1) + k) * 3; pos[q] = v.x; pos[q + 1] = v.y; pos[q + 2] = v.z;
  }
  // normals from the grid (seam-free), pointing away from the centre line
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < R; i++) for (let k = 0; k <= seg; k++) {
    const kp = k === 0 ? seg - 1 : k - 1, kn = k === seg ? 1 : k + 1, ip = Math.max(0, i - 1), inx = Math.min(R - 1, i + 1);
    _a.subVectors(grid[i][kn], grid[i][kp]); _b.subVectors(grid[inx][k], grid[ip][k]); _n.crossVectors(_a, _b);
    const out = grid[i][k].clone().sub(rings[i].c);
    if (_n.lengthSq() < 1e-14) { _n.copy(rings[i].T); if (i < R / 2) _n.negate(); if (rings[i].k === 0 && i > 0 && i < R - 1) _n.copy(out); } else if (_n.dot(out) < 0) _n.negate();
    _n.normalize(); const q = (i * (seg + 1) + k) * 3; nor[q] = _n.x; nor[q + 1] = _n.y; nor[q + 2] = _n.z;
  }
  // winding: make front faces point outward (test on a mid ring)
  const im = R >> 1, p00 = grid[im][0], p01 = grid[im][1], p10 = grid[Math.min(R - 1, im + 1)][0];
  _a.subVectors(p01, p00); _b.subVectors(p10, p00); _n.crossVectors(_a, _b); const flip = _n.dot(p00.clone().sub(rings[im].c)) < 0;
  const idx = [];
  for (let i = 0; i < R - 1; i++) for (let k = 0; k < seg; k++) {
    const a = i * (seg + 1) + k, b = a + seg + 1;
    if (!flip) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
// ellipsoid with proper normals: radii [rx, ry, rz] along x/y/z, optionally rotated about Z
export function blob(c, r, rotZ = 0, seg = 12, rings = 9) {
  const d = new V3(Math.cos(rotZ), Math.sin(rotZ), 0), pts = [], a = [], b = [];
  for (let i = 0; i <= rings; i++) { const th = Math.PI * i / rings; pts.push([c[0] + d.x * r[0] * Math.cos(th), c[1] + d.y * r[0] * Math.cos(th), c[2]]); const k = Math.sin(th); a.push(r[1] * k); b.push(r[2] * k); }
  return tube({ pts, a, b, seg, sub: 1, up: [-d.y, d.x, 0] });
}

// gaussian bumps in object space for tube({disp}): list of [cx, cy, cz, rx, ry, rz, amp, mirror?]; entries are mirrored about z = 0 unless mirror === 0
export const bump = (list) => (x, y, z) => {
  let s = 0;
  for (const b of list) { const dx = (x - b[0]) / b[3], dy = (y - b[1]) / b[4], dz = ((b[7] === 0 ? z : Math.abs(z)) - b[2]) / b[5], q = dx * dx + dy * dy + dz * dz; if (q < 9) s += b[6] * Math.exp(-q); }
  return s;
};
// ring of small tube around a point (eyelid rims, nostril rims): centre c, plane normal n, radius R, tube radius r
export function ringAt(c, n, R, r, seg = 5, N = 10) {
  const nn = new V3(...n).normalize(), u = new V3().crossVectors(nn, Math.abs(nn.y) < 0.9 ? new V3(0, 1, 0) : new V3(1, 0, 0)).normalize(), v = new V3().crossVectors(nn, u), pts = [];
  for (let i = 0; i <= N; i++) { const a = TAU * i / N; pts.push([c[0] + (u.x * Math.cos(a) + v.x * Math.sin(a)) * R, c[1] + (u.y * Math.cos(a) + v.y * Math.sin(a)) * R, c[2] + (u.z * Math.cos(a) + v.z * Math.sin(a)) * R]); }
  return tube({ pts, a: r, seg, sub: 1 });
}

// ---------------------------------------------------------------- builder: merges parts and writes rig / material attributes
// part ids: 0 body, 1 front-left, 2 front-right, 3 back-left, 4 back-right, 5 head+neck, 6 trunk, 7 tail, 8 ear
// material ids: 0 coat, 1 keratin (hoof/horn/claw), 2 eye, 3 wet skin (nose), 4 ivory, 5 long hair (mane, tail brush)
const MATID = { hoof: 1, horn: 1, claw: 1, nail: 1, eye: 2, pupil: 2, nose: 3, tongue: 3, lip: 3, nostril: 3, tusk: 4, mane: 5, switch: 5, brush: 5, lock: 5 };
const DEFAULT_FLOW = [Math.PI + 0.2, -Math.PI / 2, -Math.PI / 2, -Math.PI / 2, -Math.PI / 2, -0.3, -Math.PI / 2, -Math.PI / 2, Math.PI / 2];
export class Builder {
  constructor(colorFn, aoFn = null) { this.geos = []; this.colorFn = colorFn; this.aoFn = aoFn; }
  // o: {knee:[x,y], len, bend, flow}
  add(geo, tag, part = 0, pivot = [0, 0, 0], o = {}) {
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const n = geo.attributes.position.count, col = new Float32Array(n * 3), rig = new Float32Array(n * 4), rig2 = new Float32Array(n * 4), info = new Float32Array(n * 4);
    const P = geo.attributes.position, N = geo.attributes.normal, mat = MATID[tag] || 0, flow0 = o.flow ?? DEFAULT_FLOW[part], fnFlow = typeof flow0 === 'function';
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i);
      const c = this.colorFn(tag, x, y, z, nx, ny, nz, part);
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
      const flow = fnFlow ? flow0(x, y, z, nx, ny, nz) : flow0;
      rig[i * 4] = part; rig[i * 4 + 1] = pivot[0]; rig[i * 4 + 2] = pivot[1]; rig[i * 4 + 3] = pivot[2];
      rig2[i * 4] = o.knee ? o.knee[0] : 0; rig2[i * 4 + 1] = o.knee ? o.knee[1] : -100; rig2[i * 4 + 2] = o.len || 1; rig2[i * 4 + 3] = o.bend ?? 1;
      let ao = 1 - 0.4 * sm(0.05, -0.9, ny);
      if (part >= 1 && part <= 4) ao *= 1 - 0.5 * sm(0.15, 0.9, -Math.sign(pivot[2] || 1) * nz);
      if (this.aoFn) ao *= this.aoFn(x, y, z, nx, ny, nz, part, tag);
      info[i * 4] = mat; info[i * 4 + 1] = flow; info[i * 4 + 2] = mat === 0 ? 1 : 0; info[i * 4 + 3] = ao;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aRig', new THREE.BufferAttribute(rig, 4));
    geo.setAttribute('aRig2', new THREE.BufferAttribute(rig2, 4)); geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    this.geos.push(geo); return this;
  }
  build() { const g = mergeGeometries(this.geos, false); g.computeBoundingSphere(); g.boundingSphere.radius += 1.5; return g; }
}

// body loft from [x, top, bottom, half-width, exponent?] stations
export const bodyTube = (st, o = {}) => tube({ pts: st.map((s) => [s[0], (s[1] + s[2]) / 2, 0]), a: st.map((s) => (s[1] - s[2]) / 2), b: st.map((s) => s[3]), e: st.map((s) => s[4] || 2.3), seg: o.seg || 20, sub: o.sub || 4, capS: o.capS ?? 0.14, capE: o.capE ?? 0.12 });
// leg loft from [x, y, fore-aft radius, lateral radius] stations, hanging down at lateral offset z
export const legTube = (st, z, o = {}) => tube({ pts: st.map((s) => [s[0], s[1], z]), a: st.map((s) => s[2]), b: st.map((s) => s[3]), up: [1, 0, 0], seg: o.seg || 10, sub: o.sub || 3, e: o.e || 2, capS: o.capS ?? st[0][2] * 0.9 });
// a ground-contact foot: a short flared tube closed at the bottom
export const hoofTube = (x, z, h, ra, rb, o = {}) => tube({ pts: [[x, h, z], [x + (o.fwd || 0.01), h * 0.45, z], [x + (o.fwd || 0.01) * 2, 0, z]], a: [ra * 0.82, ra, ra * 1.12], b: [rb * 0.82, rb, rb * 1.12], up: [1, 0, 0], seg: o.seg || 10, sub: 2, capE: 0, e: o.e || 2.4 });
// tapered hair strand (mane / tail)
export const strand = (pts, r0, r1, seg = 5) => tube({ pts, a: pts.map((_, i) => r0 + (r1 - r0) * i / (pts.length - 1)), seg, sub: 2, capE: r1 * 2 });
// flat hair lock (ribbon): w = width / thickness ratio, side axis chosen by `up`
export const lock = (pts, r0, r1, w = 2.2, up = [0, 0, 1], seg = 4) => tube({ pts, a: pts.map((_, i) => r0 + (r1 - r0) * i / (pts.length - 1)), b: pts.map((_, i) => (r0 + (r1 - r0) * i / (pts.length - 1)) * w), up, seg, sub: 2, capE: r1 * 2 });
export const eyeAt = (B, c, r, side, part, pivot, fwd = 0.35) => {
  const d = new V3(fwd, 0.05, side * 0.9).normalize();
  B.add(blob(c, [r, r, r], 0, 10, 8), 'eye', part, pivot, { flow: 0 });
  B.add(blob([c[0] + d.x * r * 0.82, c[1] + d.y * r * 0.82, c[2] + d.z * r * 0.82], [r * 0.42, r * 0.42, r * 0.42], 0, 8, 6), 'pupil', part, pivot, { flow: 0 });
};

// ---------------------------------------------------------------- species registry
// The bodies themselves live one-per-file in ./creatures/ (cow.js, horse.js, ...). creatures/index.js registers each one here.
export const SPECIES = {};
