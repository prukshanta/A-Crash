// Procedural models for the jeep and the dirt bike. Every part is merged into a handful of geometries that carry a vertex
// colour and a per-vertex (roughness, metalness) pair, so one draw call renders paint, chrome, rubber and leather together.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { limb } from './animals.js';
import { tube as lofted, blob as ellip } from './animal_geo.js';
import { vnoise, clamp } from './noise.js';

const TAU = Math.PI * 2;
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export const rgb = (r, g, b) => [lin(r), lin(g), lin(b)];
const COL = {
  jeep: rgb(170, 48, 26), jeepDark: rgb(112, 30, 18), black: rgb(22, 22, 24), dgray: rgb(54, 56, 58), steel: rgb(142, 146, 146), chrome: rgb(214, 218, 220), rubber: rgb(15, 15, 16), seat: rgb(58, 46, 36),
  khaki: rgb(104, 112, 78), skin: rgb(196, 148, 118), jean: rgb(40, 52, 78), boot: rgb(30, 24, 20), can: rgb(86, 100, 54), canvas: rgb(150, 138, 108),
  truck: rgb(22, 92, 206), truckDark: rgb(10, 40, 100), flameA: rgb(236, 46, 14), flameB: rgb(255, 134, 12), flameC: rgb(255, 214, 54), spring: rgb(226, 38, 28), orange: rgb(238, 98, 18), white: rgb(236, 236, 230), silver: rgb(168, 170, 176), blue: rgb(28, 62, 140), visor: rgb(18, 20, 26), gold: rgb(196, 160, 60), red: rgb(190, 24, 24),
};

// ------------------------------------------------------------------ geometry primitives
/** Rounded box (super-ellipsoid). c: centre, h: half extents, e: roundness (small = boxy). */
export function sq(c, h, e = 0.16, seg = 8) {
  const rows = seg, cols = seg * 2, pos = [], idx = [], f = (u, n) => Math.sign(u) * Math.pow(Math.abs(u), n);
  for (let i = 0; i <= rows; i++) {
    const th = -Math.PI / 2 + Math.PI * i / rows, ct = f(Math.cos(th), e), st = f(Math.sin(th), e);
    for (let j = 0; j <= cols; j++) { const ph = -Math.PI + TAU * j / cols; pos.push(h[0] * ct * f(Math.cos(ph), e), h[1] * st, h[2] * ct * f(Math.sin(ph), e)); }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.translate(c[0], c[1], c[2]); return g;
}
export function blob(c, r, seg = 12, rings = 8) { // ellipsoid with the pole on the y axis (same winding as sq)
  return sq(c, r, 1, Math.max(seg >> 1, rings));
}
export function xf(g, t = [0, 0, 0], r = [0, 0, 0]) {
  if (r[0] || r[1] || r[2]) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(r[0], r[1], r[2], 'XYZ')));
  g.translate(t[0], t[1], t[2]); return g;
}
const tube = (a, b, r0, r1 = r0, seg = 6) => limb(a, b, r0, r1, seg);
function quad(p0, p1, p2, p3) { // p0..p3 counter-clockwise seen from the front; double sided by the material
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...p0, ...p1, ...p2, ...p3], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
}

/** Merges parts; each part has a colour (or colour function) and a (roughness, metalness) pair. */
export class VB {
  constructor(grime = null) { this.parts = []; this.grime = grime; }
  add(geo, col, rough = 0.6, metal = 0.05) {
    let g = geo;
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.normal) g.deleteAttribute('normal');
    if (g.index && g.attributes.position.count < 20000) g = mergeVertices(g, 1e-4);
    g.computeVertexNormals();
    if (g.index) g = g.toNonIndexed();
    const n = g.attributes.position.count, P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(n * 3), m = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      let k = typeof col === 'function' ? col(P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)) : col;
      if (this.grime) k = this.grime(k, P.getX(i), P.getY(i), P.getZ(i), N.getY(i), metal > 0.5);
      c[i * 3] = k[0]; c[i * 3 + 1] = k[1]; c[i * 3 + 2] = k[2]; m[i * 2] = rough; m[i * 2 + 1] = metal;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(m, 2));
    this.parts.push(g); return this;
  }
  build() { const g = mergeGeometries(this.parts, false); g.computeBoundingSphere(); return g; }
}
// dust and mud: darkens/browns the lower body, cheap ambient occlusion from the height
const mudGrime = (mud, base) => (k, x, y, z, ny, metal) => {
  const low = clamp((-0.12 - y) * 3.2, 0, 1), n = vnoise(x * 5 + z * 3, y * 6 + z * 4, 17);
  const m = clamp(low * (0.35 + 0.9 * n) - 0.12, 0, 0.9) * (metal ? 0.6 : 1);
  const ao = 0.8 + 0.2 * clamp((y + 0.45) * 1.6, 0, 1);
  return [(k[0] + (mud[0] - k[0]) * m) * ao, (k[1] + (mud[1] - k[1]) * m) * ao, (k[2] + (mud[2] - k[2]) * m) * ao];
};

// ------------------------------------------------------------------ materials
export function makeVehicleMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMat; varying vec2 vMat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vMat = aMat;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vMat;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;');
  };
  m.customProgramCacheKey = () => 'vehmat';
  return m;
}

// ------------------------------------------------------------------ wheel (axis = z, +z is the outer face)
export function makeWheel(o) {
  const { R, w, rimR, lug = 0.025, nl = 16, spokes = 0, rim = COL.steel, hub = COL.dgray, wallCol = [0.05, 0.05, 0.055], bolts = 5, bolt = 0.014 } = o;
  const B = new VB();
  const seg = nl * 2, prof = [[rimR * 1.02, -w * 0.46], [R * 0.84, -w * 0.5], [R * 0.95, -w * 0.43], [R, -w * 0.3], [R, w * 0.3], [R * 0.95, w * 0.43], [R * 0.84, w * 0.5], [rimR * 1.02, w * 0.46]];
  const pos = [], idx = [], col = [];
  for (let k = 0; k < prof.length; k++) for (let j = 0; j <= seg; j++) {
    const a = TAU * j / seg, tread = k >= 3 && k <= 4, edge = k === 2 || k === 5;
    const block = (j & 1) ? 0 : 1, lg = tread ? lug * block : edge ? lug * 0.55 * block : 0;
    const r = prof[k][0] + lg;
    pos.push(Math.cos(a) * r, Math.sin(a) * r, prof[k][1]);
    const v = tread ? (block ? 0.045 : 0.022) : edge ? 0.04 : wallCol[0]; col.push(v, v, v * 1.05);
  }
  for (let k = 0; k < prof.length - 1; k++) for (let j = 0; j < seg; j++) { const a = k * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  B.add(g, (x, y, z) => { const r = Math.hypot(x, y); const t = clamp((r - R * 0.82) / (R * 0.15), 0, 1), blk = r > R * 0.97 ? 0.03 : 0.065; return [blk * (0.7 + 0.5 * t), blk * (0.7 + 0.5 * t), blk * (0.75 + 0.5 * t)]; }, 0.92, 0.0);
  // rim barrel + face
  const barrel = new THREE.CylinderGeometry(rimR, rimR, w * 0.86, 24, 1, true); barrel.rotateX(Math.PI / 2); B.add(barrel, rim, 0.35, 0.8);
  if (spokes) {
    for (let i = 0; i < spokes; i++) { const a = TAU * i / spokes, b = a + 0.09 * (i & 1 ? 1 : -1), zz = (i & 1 ? 1 : -1) * w * 0.14; B.add(tube([Math.cos(b) * rimR * 0.17, Math.sin(b) * rimR * 0.17, zz], [Math.cos(a) * rimR * 0.98, Math.sin(a) * rimR * 0.98, 0], 0.0045, 0.0045, 3), COL.chrome, 0.3, 0.9); }
    const hubG = new THREE.CylinderGeometry(rimR * 0.2, rimR * 0.2, w * 1.2, 12); hubG.rotateX(Math.PI / 2); B.add(hubG, hub, 0.5, 0.7);
    const disc = new THREE.RingGeometry(rimR * 0.34, rimR * 0.62, 32); disc.translate(0, 0, -w * 0.62); B.add(disc, COL.silver, 0.4, 0.8);
  } else {
    const face = new THREE.CircleGeometry(rimR * 0.99, 24); face.translate(0, 0, w * 0.2); B.add(face, (x, y) => { const r = Math.hypot(x, y) / rimR; return r < 0.3 ? COL.steel : r > 0.9 ? COL.steel : [0.05, 0.052, 0.055]; }, 0.6, 0.35);
    const bk = new THREE.CircleGeometry(rimR * 0.99, 24); bk.rotateY(Math.PI); bk.translate(0, 0, -w * 0.2); B.add(bk, COL.dgray, 0.7, 0.4);
    const cap = new THREE.CylinderGeometry(rimR * 0.3, rimR * 0.34, w * 0.1, 14); cap.rotateX(Math.PI / 2); cap.translate(0, 0, w * 0.26); B.add(cap, COL.steel, 0.35, 0.6);
    for (let i = 0; i < bolts; i++) { const a = TAU * i / bolts, b = new THREE.CylinderGeometry(bolt, bolt, bolt * 2.2, 6); b.rotateX(Math.PI / 2); b.translate(Math.cos(a) * rimR * 0.55, Math.sin(a) * rimR * 0.55, w * 0.22); B.add(b, COL.chrome, 0.3, 0.9); }
  }
  return B.build();
}

// ------------------------------------------------------------------ JEEP
export const JEEP = {
  // chassis frame: origin at the centre of mass, +x forward, +y up, +z right
  mass: 1450, inertia: [640, 1900, 1800], hCom: 0.67, wb: 2.42, wbe: 2.42,
  wheels: [
    { x: 1.22, y: 0.15, z: -0.86, front: true, drive: 1, steer: 1, brake: 1.0, hand: 0 }, { x: 1.22, y: 0.15, z: 0.86, front: true, drive: 1, steer: 1, brake: 1.0, hand: 0 },
    { x: -1.2, y: 0.15, z: -0.86, front: false, drive: 1, steer: 0, brake: 0.8, hand: 1 }, { x: -1.2, y: 0.15, z: 0.86, front: false, drive: 1, steer: 0, brake: 0.8, hand: 1 },
  ],
  R: 0.41, w: 0.3, rest: 0.5, bump: 0.26, droop: 0.2, staticComp: 0.09,
  body: [[1.5, -0.42, 0.66], [1.5, -0.42, -0.66], [-1.5, -0.42, 0.66], [-1.5, -0.42, -0.66], [1.85, -0.28, 0.8], [1.85, -0.28, -0.8], [-1.7, -0.28, 0.8], [-1.7, -0.28, -0.8],
    [0.4, 1.1, 0.62], [0.4, 1.1, -0.62], [-0.8, 1.18, 0.62], [-0.8, 1.18, -0.62], [1.55, 0.3, 0.55], [1.55, 0.3, -0.55], [-1.5, 0.25, 0.65], [-1.5, 0.25, -0.65]],
  circles: [[1.15, 0.95], [0, 0.95], [-1.15, 0.95]],
  eye: [-0.1, 0.94, -0.34], seatHeight: 0.9, headlights: [[1.84, 0.12, -0.6], [1.84, 0.12, 0.6]], tails: [[-1.64, 0.15, -0.58], [-1.64, 0.15, 0.58]],
};
export function buildJeep() {
  const B = new VB(mudGrime(rgb(112, 84, 56), COL.jeep)), P = COL.jeep, K = COL.black, G = COL.dgray, S = COL.steel;
  // floor, doors, cowl, hood
  B.add(sq([-0.42, -0.22, 0], [1.2, 0.2, 0.7], 0.1), COL.dgray, 0.8, 0.2);
  B.add(sq([-0.32, 0.17, -0.66], [0.82, 0.2, 0.045], 0.18), P, 0.32, 0.35).add(sq([-0.32, 0.17, 0.66], [0.82, 0.2, 0.045], 0.18), P, 0.32, 0.35);
  for (const s of [-1, 1]) {
    B.add(sq([-1.26, 0.2, s * 0.66], [0.38, 0.24, 0.045], 0.18), P, 0.32, 0.35);
    B.add(sq([-0.3, 0.38, s * 0.66], [0.8, 0.018, 0.05], 0.3), S, 0.3, 0.8);
    B.add(sq([-0.32, 0.0, s * 0.62], [0.8, 0.02, 0.02], 0.3), K, 0.8, 0);
  }
  B.add(sq([-1.58, 0.18, 0], [0.04, 0.22, 0.7], 0.16), P, 0.32, 0.35).add(sq([0.5, 0.2, 0], [0.12, 0.2, 0.7], 0.15), P, 0.32, 0.35);
  B.add(sq([1.2, 0.0, 0], [0.64, 0.31, 0.64], 0.11), P, 0.3, 0.38);                       // hood + front body
  B.add(sq([1.22, 0.34, 0], [0.52, 0.02, 0.5], 0.4), COL.jeepDark, 0.4, 0.3);              // hood centre panel
  B.add(sq([0.62, 0.24, 0], [0.05, 0.06, 0.62], 0.3), K, 0.7, 0.1);                         // cowl vent
  for (const s of [-1, 1]) {
    B.add(sq([1.22, 0.2, s * 0.97], [0.53, 0.05, 0.19], 0.25), P, 0.3, 0.38).add(sq([-1.22, 0.2, s * 0.97], [0.54, 0.05, 0.19], 0.25), P, 0.3, 0.38);
    B.add(sq([1.22, 0.12, s * 1.16], [0.53, 0.05, 0.025], 0.3), K, 0.8, 0).add(sq([-1.22, 0.12, s * 1.16], [0.54, 0.05, 0.025], 0.3), K, 0.8, 0);
    B.add(sq([1.22, 0.12, s * 0.78], [0.53, 0.07, 0.04], 0.25), P, 0.3, 0.38).add(sq([-1.22, 0.12, s * 0.78], [0.54, 0.07, 0.04], 0.25), P, 0.3, 0.38);
    // headlight buckets + chrome bezels
    const bz = new THREE.CylinderGeometry(0.155, 0.17, 0.12, 18); bz.rotateZ(Math.PI / 2); bz.translate(1.78, 0.14, s * 0.6); B.add(bz, COL.chrome, 0.2, 0.95);
    // mirrors
    B.add(tube([0.56, 0.5, s * 0.64], [0.6, 0.66, s * 0.86], 0.014, 0.014, 5), K, 0.5, 0.3).add(sq([0.6, 0.68, s * 0.9], [0.025, 0.07, 0.055], 0.3), G, 0.3, 0.7);
  }
  // grille and bumpers
  B.add(sq([1.835, 0.04, 0], [0.025, 0.27, 0.46], 0.2), K, 0.6, 0.1);
  for (let k = -3; k <= 3; k++) B.add(sq([1.855, 0.04, k * 0.118], [0.02, 0.21, 0.03], 0.35), P, 0.3, 0.38);
  B.add(sq([1.94, -0.3, 0], [0.09, 0.09, 0.88], 0.3), S, 0.35, 0.75).add(sq([-1.74, -0.3, 0], [0.09, 0.09, 0.84], 0.3), S, 0.35, 0.75);
  for (const s of [-1, 1]) B.add(sq([1.98, -0.3, s * 0.35], [0.05, 0.03, 0.05], 0.3), COL.red, 0.5, 0.4);
  B.add(sq([0.1, -0.44, 0], [1.5, 0.03, 0.55], 0.3), K, 0.9, 0);
  // axle stubs, shocks (static look)
  for (const x of [1.22, -1.2]) B.add(tube([x, -0.28, -0.74], [x, -0.28, 0.74], 0.055, 0.055, 6), K, 0.7, 0.3);
  // windshield frame
  for (const s of [-1, 1]) B.add(tube([0.56, 0.38, s * 0.64], [0.4, 0.98, s * 0.64], 0.03, 0.03, 6), K, 0.5, 0.3).add(tube([0.56, 0.38, s * 0.64], [0.56, 0.5, s * 0.64], 0.04, 0.04, 6), S, 0.3, 0.8);
  B.add(tube([0.4, 0.98, -0.64], [0.4, 0.98, 0.64], 0.028, 0.028, 6), K, 0.5, 0.3).add(tube([0.55, 0.4, -0.64], [0.55, 0.4, 0.64], 0.025, 0.025, 6), K, 0.5, 0.3);
  B.add(tube([0.48, 0.7, -0.64], [0.48, 0.7, 0.64], 0.02, 0.02, 5), K, 0.5, 0.3);
  // roll bar
  for (const s of [-1, 1]) {
    B.add(tube([-0.74, 0.34, s * 0.64], [-0.8, 1.14, s * 0.6], 0.035, 0.035, 7), K, 0.45, 0.4);
    B.add(tube([-0.8, 1.14, s * 0.6], [-1.5, 0.36, s * 0.64], 0.03, 0.03, 7), K, 0.45, 0.4);
    B.add(tube([-0.8, 1.14, s * 0.6], [0.4, 0.98, s * 0.64], 0.026, 0.026, 7), K, 0.45, 0.4);
  }
  B.add(tube([-0.8, 1.14, -0.6], [-0.8, 1.14, 0.6], 0.032, 0.032, 7), K, 0.45, 0.4).add(tube([-1.15, 0.78, -0.62], [-1.15, 0.78, 0.62], 0.024, 0.024, 6), K, 0.45, 0.4);
  // seats
  for (const s of [-1, 1]) {
    B.add(sq([-0.25, 0.1, s * 0.34], [0.25, 0.08, 0.22], 0.35), COL.seat, 0.9, 0);
    B.add(xf(sq([0, 0, 0], [0.065, 0.3, 0.21], 0.35), [-0.53, 0.4, s * 0.34], [0, 0, -0.12]), COL.seat, 0.9, 0);
  }
  B.add(sq([-1.0, 0.1, 0], [0.24, 0.08, 0.6], 0.35), COL.seat, 0.9, 0).add(xf(sq([0, 0, 0], [0.065, 0.28, 0.6], 0.35), [-1.26, 0.38, 0], [0, 0, -0.12]), COL.seat, 0.9, 0);
  // dash, steering wheel
  B.add(sq([0.4, 0.4, 0], [0.12, 0.06, 0.62], 0.3), G, 0.7, 0.1).add(tube([0.34, 0.32, -0.34], [0.14, 0.5, -0.34], 0.024, 0.024, 6), K, 0.5, 0.3);
  const sw = new THREE.TorusGeometry(0.17, 0.02, 6, 20); B.add(xf(sw, [0.1, 0.52, -0.34], [0.5, Math.PI / 2, 0.0]), K, 0.6, 0.1);
  B.add(sq([0.02, 0.5, -0.34], [0.02, 0.02, 0.02], 0.3), K, 0.5, 0.2);
  // tail, jerry can, tow hitch, spare
  B.add(sq([-1.5, 0.52, -0.5], [0.1, 0.17, 0.17], 0.25), COL.can, 0.5, 0.4).add(tube([-1.5, 0.7, -0.57], [-1.5, 0.7, -0.43], 0.02, 0.02, 5), K, 0.5, 0.3);
  B.add(sq([-1.8, -0.26, 0], [0.07, 0.05, 0.12], 0.3), S, 0.4, 0.8);
  const spare = makeWheel({ R: 0.41, w: 0.3, rimR: 0.26, lug: 0.03, nl: 16 }); spare.rotateY(-Math.PI / 2); spare.translate(-1.8, 0.26, 0);
  // the spare is already a finished VB geometry - append directly
  B.parts.push(spare);
  const chassis = B.build();

  // glass
  const gl = mergeGeometries([quad([0.55, 0.4, -0.6], [0.55, 0.4, 0.6], [0.41, 0.95, 0.6], [0.41, 0.95, -0.6]), ...[-1, 1].map((s) => quad([0.06, 0.44, s * 0.55], [0.06, 0.44, s * 0.7], [0.06, 0.38, s * 0.7], [0.06, 0.38, s * 0.55]))].map((g) => g.toNonIndexed()));
  gl.computeVertexNormals();
  // emissive parts (basic material)
  const lamp = new VB();
  for (const s of [-1, 1]) { const l = new THREE.CircleGeometry(0.125, 16); l.rotateY(Math.PI / 2); l.translate(1.842, 0.14, s * 0.6); lamp.add(l, [1, 1, 1], 1, 0); }
  const lampG = lamp.build();
  const tail = new VB(); for (const s of [-1, 1]) { const l = sq([-1.625, 0.16, s * 0.58], [0.02, 0.06, 0.07], 0.3, 3); tail.add(l, [1, 1, 1], 1, 0); tail.add(sq([1.86, -0.1, s * 0.74], [0.02, 0.04, 0.05], 0.3, 3), [1, 0.6, 0.1], 1, 0); }
  const tailG = tail.build();

  // driver
  const D = new VB(), skin = COL.skin, shirt = COL.khaki;
  D.add(sq([-0.3, 0.46, -0.34], [0.12, 0.26, 0.19], 0.45), shirt, 0.9, 0).add(sq([-0.2, 0.84, -0.34], [0.11, 0.12, 0.1], 1), skin, 0.7, 0)
    .add(sq([-0.2, 0.9, -0.34], [0.125, 0.07, 0.115], 0.6), COL.canvas, 0.9, 0).add(sq([-0.1, 0.88, -0.34], [0.09, 0.015, 0.11], 0.5), COL.canvas, 0.9, 0);
  for (const s of [-1, 1]) {
    const zz = -0.34 + s * 0.2;
    D.add(tube([-0.28, 0.62, zz], [0.0, 0.62 - s * 0.0 + 0.0, -0.34 + s * 0.17], 0.045, 0.04, 6), shirt, 0.9, 0).add(tube([0.0, 0.62, -0.34 + s * 0.17], [0.1, 0.55, -0.34 + s * 0.15], 0.038, 0.032, 6), skin, 0.7, 0);
    D.add(tube([-0.3, 0.22, -0.34 + s * 0.1], [0.12, 0.2, -0.34 + s * 0.1], 0.07, 0.06, 6), COL.jean, 0.9, 0).add(tube([0.12, 0.2, -0.34 + s * 0.1], [0.28, -0.14, -0.34 + s * 0.1], 0.06, 0.05, 6), COL.jean, 0.9, 0);
    D.add(sq([0.34, -0.2, -0.34 + s * 0.1], [0.1, 0.045, 0.05], 0.4), COL.boot, 0.8, 0);
  }
  return { chassis, glass: gl, lamp: lampG, tail: tailG, driver: D.build(), wheel: makeWheel({ R: JEEP.R, w: JEEP.w, rimR: 0.26, lug: 0.03, nl: 18 }) };
}

// ------------------------------------------------------------------ DIRT BIKE
export const BIKE = {
  mass: 235, inertia: [48, 105, 110], hCom: 0.72, wb: 1.52, wbe: 1.52,
  wheels: [{ x: 0.8, y: 0.0, z: 0, front: true, drive: 0, steer: 1, brake: 0.8, hand: 0 }, { x: -0.72, y: 0.0, z: 0, front: false, drive: 1, steer: 0, brake: 1.0, hand: 1 }],
  R: 0.34, w: 0.12, rest: 0.46, bump: 0.2, droop: 0.16, staticComp: 0.08,
  body: [[0.85, 0.5, 0.2], [0.85, 0.5, -0.2], [-0.95, 0.35, 0.2], [-0.95, 0.35, -0.2], [0.05, -0.5, 0.18], [0.05, -0.5, -0.18], [0.3, 0.98, 0], [-0.1, 0.9, 0.3], [-0.1, 0.9, -0.3], [0.5, 0.25, 0.4], [0.5, 0.25, -0.4]],
  circles: [[0.7, 0.5], [-0.65, 0.5]],
  eye: [0.3, 1.02, 0], seatHeight: 0.75, headlights: [[1.0, 0.45, 0]], tails: [[-1.0, 0.32, 0]],
  steerPivot: [0.52, 0.48, 0], hubRest: [0.8, -0.38], swingPivot: [-0.18, -0.26, 0],
};
export function buildBike() {
  const B = new VB(mudGrime(rgb(118, 92, 62), COL.orange)), O = COL.orange, K = COL.black, W = COL.white, S = COL.silver;
  // engine, frame
  B.add(sq([0.04, -0.28, 0], [0.26, 0.2, 0.15], 0.25), S, 0.5, 0.8).add(sq([0.0, -0.42, 0], [0.3, 0.025, 0.1], 0.3), COL.steel, 0.4, 0.9);
  B.add(sq([-0.12, -0.18, 0], [0.12, 0.16, 0.17], 0.3), COL.dgray, 0.5, 0.7);
  const P0 = [0.52, 0.48, 0];
  B.add(tube(P0, [-0.05, 0.28, 0.07], 0.03, 0.03, 6), COL.dgray, 0.5, 0.7).add(tube(P0, [-0.05, 0.28, -0.07], 0.03, 0.03, 6), COL.dgray, 0.5, 0.7);
  B.add(tube([0.5, 0.42, 0.06], [0.14, -0.34, 0.08], 0.03, 0.03, 6), COL.dgray, 0.5, 0.7).add(tube([0.5, 0.42, -0.06], [0.14, -0.34, -0.08], 0.03, 0.03, 6), COL.dgray, 0.5, 0.7);
  B.add(tube([-0.02, 0.28, 0.07], [-0.2, -0.3, 0.1], 0.028, 0.028, 6), COL.dgray, 0.5, 0.7).add(tube([-0.02, 0.28, -0.07], [-0.2, -0.3, -0.1], 0.028, 0.028, 6), COL.dgray, 0.5, 0.7);
  B.add(tube([-0.05, 0.3, 0.08], [-0.78, 0.32, 0.07], 0.024, 0.024, 6), COL.dgray, 0.5, 0.7).add(tube([-0.05, 0.3, -0.08], [-0.78, 0.32, -0.07], 0.024, 0.024, 6), COL.dgray, 0.5, 0.7);
  B.add(tube([-0.2, 0.3, 0], [-0.55, 0.0, 0], 0.03, 0.025, 6), COL.dgray, 0.5, 0.7);
  // tank, shrouds, seat, fenders
  B.add(sq([0.26, 0.24, 0], [0.31, 0.15, 0.13], 0.5), O, 0.28, 0.1);
  for (const s of [-1, 1]) {
    B.add(xf(sq([0, 0, 0], [0.3, 0.12, 0.03], 0.4), [0.34, 0.2, s * 0.155], [0, 0, 0.1]), O, 0.3, 0.1);
    B.add(xf(sq([0, 0, 0], [0.26, 0.04, 0.035], 0.4), [-0.02, 0.17, s * 0.15], [0, 0, 0.0]), W, 0.3, 0.1);
    B.add(xf(sq([0, 0, 0], [0.13, 0.1, 0.03], 0.4), [0.5, 0.16, s * 0.145], [0, 0, 0.0]), O, 0.3, 0.1);
  }
  B.add(sq([-0.3, 0.26, 0], [0.5, 0.055, 0.115], 0.3), K, 0.85, 0).add(sq([-0.3, 0.2, 0], [0.5, 0.025, 0.11], 0.3), W, 0.5, 0.1);
  B.add(xf(sq([0, 0, 0], [0.34, 0.015, 0.1], 0.3), [-0.88, 0.37, 0], [0, 0, 0.32]), O, 0.3, 0.1);
  B.add(sq([-1.02, 0.46, 0], [0.04, 0.03, 0.09], 0.3), COL.red, 0.5, 0.2);
  // exhaust
  B.add(tube([0.2, -0.16, 0.14], [-0.2, -0.08, 0.19], 0.026, 0.026, 6), COL.steel, 0.3, 0.9).add(tube([-0.2, -0.08, 0.19], [-0.5, 0.06, 0.2], 0.03, 0.03, 6), COL.steel, 0.3, 0.9);
  B.add(tube([-0.45, 0.07, 0.2], [-1.0, 0.3, 0.17], 0.055, 0.045, 8), COL.silver, 0.35, 0.9).add(tube([-1.0, 0.3, 0.17], [-1.04, 0.31, 0.17], 0.035, 0.035, 6), K, 0.5, 0.2);
  // shock, pegs, brake pedal
  B.add(tube([-0.22, 0.24, 0], [-0.46, -0.14, 0], 0.025, 0.02, 6), COL.gold, 0.3, 0.8);
  for (const s of [-1, 1]) B.add(sq([-0.02, -0.46, s * 0.2], [0.06, 0.012, 0.045], 0.3), COL.steel, 0.4, 0.8);
  // radiator
  for (const s of [-1, 1]) B.add(sq([0.4, 0.08, s * 0.1], [0.08, 0.15, 0.04], 0.4), K, 0.7, 0.3);
  B.add(sq([0.16, -0.46, 0], [0.18, 0.02, 0.09], 0.3), COL.steel, 0.5, 0.8);
  const body = B.build();

  // steering assembly (origin at the head tube; rotates about the fork axis)
  const hub = BIKE.hubRest, Pv = BIKE.steerPivot, ax = [hub[0] - Pv[0], hub[1] - Pv[1]], len = Math.hypot(ax[0], ax[1]);
  const F = new VB(mudGrime(rgb(118, 92, 62), COL.orange));
  const dir = [ax[0] / len, ax[1] / len, 0], hubL = [ax[0], ax[1], 0];
  for (const s of [-1, 1]) {
    F.add(tube([0, 0.0, s * 0.085], [hubL[0], hubL[1], s * 0.085], 0.03, 0.026, 7), COL.gold, 0.25, 0.9);
    F.add(tube([dir[0] * len * 0.38, dir[1] * len * 0.38, s * 0.085], [hubL[0], hubL[1], s * 0.085], 0.036, 0.034, 7), COL.silver, 0.35, 0.8);
  }
  F.add(sq([0.01, 0.0, 0], [0.04, 0.04, 0.12], 0.3), COL.dgray, 0.5, 0.7);
  F.add(tube([0.0, 0.1, 0], [0.0, 0.04, 0], 0.03, 0.03, 6), COL.dgray, 0.5, 0.7);
  F.add(tube([-0.02, 0.12, -0.38], [-0.02, 0.12, 0.38], 0.014, 0.014, 6), K, 0.4, 0.5);
  for (const s of [-1, 1]) { F.add(tube([-0.02, 0.12, s * 0.28], [-0.02, 0.12, s * 0.4], 0.02, 0.02, 6), K, 0.9, 0); F.add(tube([0.0, 0.14, s * 0.3], [0.1, 0.12, s * 0.33], 0.006, 0.006, 4), COL.silver, 0.3, 0.8); }
  F.add(sq([0.1, 0.06, 0], [0.04, 0.11, 0.1], 0.35), W, 0.4, 0.1).add(sq([0.145, 0.06, 0], [0.012, 0.075, 0.075], 0.35), O, 0.4, 0.1);
  // front fender follows the fork
  F.add(xf(sq([0, 0, 0], [0.26, 0.015, 0.09], 0.3), [hubL[0] + 0.0, hubL[1] + 0.44, 0], [0, 0, -0.16]), O, 0.3, 0.1);
  const fork = F.build();
  // swing-arm (origin at the pivot) + rear wheel mount
  const sp = BIKE.swingPivot, rh = [-0.72 - sp[0], -0.38 - sp[1]];
  const Sw = new VB(mudGrime(rgb(118, 92, 62), COL.orange));
  for (const s of [-1, 1]) Sw.add(tube([0, 0, s * 0.1], [rh[0], rh[1], s * 0.09], 0.028, 0.022, 6), COL.silver, 0.35, 0.8);
  Sw.add(tube([rh[0], rh[1] + 0.0, -0.09], [rh[0], rh[1], 0.09], 0.02, 0.02, 6), COL.steel, 0.4, 0.8);
  Sw.add(sq([rh[0] + 0.0, rh[1] + 0.02, 0.1], [0.04, 0.04, 0.02], 0.4), COL.steel, 0.4, 0.8);
  const swing = Sw.build();

  const riderM = buildRider();
  const rider = riderM.body;

  const lamp = new VB(); { const l = new THREE.CircleGeometry(0.075, 14); l.rotateY(Math.PI / 2); l.translate(0.205, 0.17, 0); lamp.add(l, [1, 1, 1], 1, 0); }
  const tail = new VB(); tail.add(sq([-1.06, 0.46, 0], [0.012, 0.025, 0.06], 0.3, 3), [1, 1, 1], 1, 0);
  const wheelF = makeWheel({ R: BIKE.R, w: BIKE.w, rimR: 0.255, lug: 0.034, nl: 14, spokes: 24 }), wheelR = makeWheel({ R: BIKE.R, w: BIKE.w * 1.1, rimR: 0.245, lug: 0.034, nl: 14, spokes: 24 });
  return { body, fork, swing, rider, riderM, lamp: lamp.build(), tail: tail.build(), wheelF, wheelR, hubRest: hub, steerPivot: Pv, swingPivot: sp, axis: dir };
}

// ------------------------------------------------------------------ DIRT-BIKE RIDER
// A motocross rider: lofted torso (jersey + chest protector), full-face helmet with goggles and peak, and limbs that are separate
// rigid meshes solved with two-bone IK every frame (vehicles.js) so hands stay on the grips and boots stay on the pegs while the body
// leans. Every part is expressed in the bike's frame; limb meshes run along +x from their root so a quaternion is all they need.
export const RIDER = { shoulder: [0.09, 0.86, 0.215], hip: [-0.2, 0.4, 0.125], arm: [0.3, 0.27], leg: [0.42, 0.42], grip: [-0.02, 0.12, 0.34], wrist: [-0.07, 0.045, 0], peg: [-0.02, -0.448, 0.2], ankle: [-0.1, 0.123, 0] };
function buildRider() {
  const K = COL.black, W = COL.white, O = COL.orange, BL = COL.blue, SK = COL.skin, G = COL.dgray;
  const pants = (x, y, z, nx, ny, nz) => (ny > 0.62 || ny < -0.7 ? rgb(190, 192, 196) : rgb(228, 228, 224)), jersey = (x, y, z, nx, ny, nz) => { // blue with a white hem and orange shoulder yoke
    if (y < 0.5) return W; if (y > 0.83 && ny > 0.2) return O; return BL;
  };
  const helm = (x, y, z, nx, ny, nz) => { // white shell, blue + orange stripes down the centreline
    const c = Math.abs(z); if (c < 0.03 && ny > 0.3) return O; if (c > 0.045 && c < 0.07 && ny > 0.3) return BL; return W;
  };
  const R = new VB();
  // pelvis + torso (z = half width, b = half depth)
  R.add(ellip([-0.2, 0.4, 0], [0.15, 0.11, 0.185], 0, 14, 8), pants, 0.8, 0);
  R.add(lofted({ pts: [[-0.2, 0.43, 0], [-0.14, 0.58, 0], [-0.04, 0.73, 0], [0.06, 0.85, 0], [0.09, 0.915, 0]], a: [0.155, 0.175, 0.2, 0.225, 0.17], b: [0.105, 0.12, 0.135, 0.115, 0.075], e: [2.4, 2.5, 2.4, 2.3, 2.2], up: [0, 0, 1], seg: 18, sub: 3, capS: 0.07, capE: 0.04 }), jersey, 0.85, 0);
  // chest protector, collar, backpack-style roost guard
  R.add(lofted({ pts: [[-0.06, 0.62, 0], [-0.0, 0.73, 0], [0.07, 0.83, 0]], a: [0.14, 0.165, 0.17], b: [0.03, 0.035, 0.03], e: [2.6, 2.6, 2.6], up: [0, 0, 1], seg: 14, sub: 3, capS: 0.02, capE: 0.02 }).translate(0.05, 0.0, 0), (x, y, z) => (Math.abs(z) < 0.012 ? O : G), 0.5, 0.2);
  R.add(ellip([0.11, 0.93, 0], [0.075, 0.04, 0.095], 0, 12, 8), K, 0.85, 0);
  for (const s of [-1, 1]) R.add(ellip([RIDER.shoulder[0], RIDER.shoulder[1], s * RIDER.shoulder[2]], [0.075, 0.075, 0.075], 0, 10, 8), BL, 0.85, 0).add(ellip([0.07, 0.9, s * 0.2], [0.065, 0.028, 0.06], 0, 10, 6), K, 0.6, 0.1);
  // neck and head
  R.add(lofted({ pts: [[0.1, 0.9, 0], [0.15, 0.98, 0]], a: 0.048, b: 0.05, seg: 12, sub: 1, capE: 0.01 }), SK, 0.6, 0);
  R.add(ellip([0.245, 1.085, 0], [0.165, 0.15, 0.135], -0.12, 18, 12), helm, 0.28, 0.05);                    // shell
  R.add(ellip([0.2, 1.06, 0], [0.155, 0.13, 0.12], 0, 12, 8), helm, 0.3, 0.05);                              // back of the shell
  R.add(lofted({ pts: [[0.275, 1.0, -0.1], [0.355, 0.985, -0.075], [0.405, 0.98, 0], [0.355, 0.985, 0.075], [0.275, 1.0, 0.1]], a: 0.036, b: 0.038, seg: 10, sub: 3, capS: 0.03, capE: 0.03 }), W, 0.3, 0.05); // chin bar
  R.add(ellip([0.382, 0.965, 0], [0.03, 0.028, 0.045], 0, 10, 6), K, 0.5, 0.1);                               // vent
  R.add(lofted({ pts: Array.from({ length: 25 }, (_, i) => { const ph = 0.55 + (Math.PI * 2 - 1.1) * i / 24; return [0.245 + 0.172 * Math.cos(ph), 1.1 - 0.012 * Math.cos(ph), 0.137 * Math.sin(ph)]; }), a: 0.017, b: 0.02, seg: 6, sub: 1 }), BL, 0.85, 0); // goggle strap
  R.add(ellip([0.385, 1.1, 0], [0.05, 0.05, 0.115], 0, 14, 8), K, 0.6, 0.1);                                 // goggle frame
  R.add(ellip([0.412, 1.1, 0], [0.022, 0.036, 0.095], 0, 14, 8), rgb(255, 148, 40), 0.08, 0.7);              // iridium lens
  R.add(ellip([0.3, 1.0, 0], [0.12, 0.11, 0.115], 0, 12, 8), W, 0.3, 0.05);                              // lower face of the shell
  R.add(xf(ellip([0, 0, 0], [0.14, 0.016, 0.15], 0, 12, 6), [0.36, 1.2, 0], [0, 0, 0.14]), O, 0.35, 0.1);   // peak
  R.add(ellip([0.1, 0.95, 0], [0.05, 0.03, 0.06], 0, 8, 6), K, 0.8, 0);
  const body = R.build();

  // ---- limb meshes (length along +x from the root joint)
  const limbGeo = (L, r0, r1, joint, col, jointCol, bulge = 1.08) => {
    const V = new VB();
    V.add(lofted({ pts: [[0, 0, 0], [L * 0.45, 0, 0], [L, 0, 0]], a: [r0, r0 * bulge, r1], b: [r0, r0 * bulge, r1], seg: 12, sub: 3, capS: r0 * 0.5, capE: r1 * 0.6 }), col, 0.85, 0);
    if (joint) V.add(ellip([0, 0, 0], [joint, joint, joint], 0, 10, 8), jointCol || col, 0.7, 0.05);
    return V.build();
  };
  const upperArm = limbGeo(RIDER.arm[0], 0.052, 0.043, 0.056, BL, BL);
  const foreArm = limbGeo(RIDER.arm[1], 0.043, 0.036, 0.047, BL, BL);
  const thigh = limbGeo(RIDER.leg[0], 0.082, 0.064, 0.085, pants, pants, 1.1);
  const shin = (() => {
    const V = new VB();
    V.add(lofted({ pts: [[0, 0, 0], [0.18, 0, 0], [0.42, 0, 0]], a: [0.064, 0.058, 0.05], b: [0.064, 0.058, 0.05], seg: 12, sub: 3, capS: 0.03, capE: 0.01 }), pants, 0.85, 0);
    V.add(ellip([0.03, 0.02, 0], [0.085, 0.085, 0.085], 0, 10, 8), BL, 0.55, 0.15);                                  // knee guard
    V.add(lofted({ pts: [[0.24, 0, 0], [0.42, 0, 0]], a: [0.062, 0.058], b: [0.062, 0.058], seg: 12, sub: 2 }), K, 0.55, 0.1); // boot shaft (lower shin)
    return V.build();
  })();
  // glove: palm on the grip with four fingers wrapped around it (origin = centre of the grip)
  const gl = new VB();
  gl.add(ellip([0.0, 0.032, 0], [0.058, 0.03, 0.052], 0, 10, 8), K, 0.8, 0).add(ellip([0.033, 0.045, 0], [0.032, 0.016, 0.05], 0, 8, 6), O, 0.5, 0.1).add(ellip([-0.065, 0.04, 0], [0.034, 0.042, 0.042], 0, 8, 6), K, 0.8, 0);
  for (let f = 0; f < 4; f++) {
    const z = (f - 1.5) * 0.026, pts = []; for (let k = 0; k <= 7; k++) { const ph = 1.5 - 4.0 * k / 7; pts.push([0.034 * Math.cos(ph), 0.034 * Math.sin(ph), z]); }
    gl.add(lofted({ pts, a: 0.0115, b: 0.0115, seg: 6, sub: 1, capE: 0.01 }), K, 0.8, 0);
  }
  const glove = gl.build();
  // boot (origin = ankle, toe along +x, sole 0.123 below); the shin's boot shaft already covers the leg above
  const bt = new VB();
  bt.add(lofted({ pts: [[-0.03, 0.12, 0], [-0.01, 0.04, 0], [0.06, -0.045, 0], [0.18, -0.085, 0]], a: [0.062, 0.064, 0.06, 0.044], b: [0.064, 0.066, 0.055, 0.034], e: [2.2, 2.3, 2.4, 2.4], up: [0, 0, 1], seg: 12, sub: 3, capS: 0.02, capE: 0.04 }), K, 0.55, 0.1);
  bt.add(sq([0.07, -0.105, 0], [0.145, 0.018, 0.058], 0.3), rgb(14, 14, 16), 0.9, 0);
  bt.add(sq([0.03, 0.0, 0], [0.012, 0.012, 0.066], 0.3), W, 0.4, 0.2).add(sq([0.04, 0.07, 0], [0.012, 0.012, 0.066], 0.3), O, 0.4, 0.2).add(sq([0.1, -0.05, 0], [0.012, 0.012, 0.055], 0.3), W, 0.4, 0.2);
  const boot = bt.build();
  return { body, upperArm, foreArm, thigh, shin, glove, boot };
}

/** Creates the limb meshes (children of the rider body mesh); gloves are added by the caller to the steering group. */
export function makeRig(RM, parent, mk) {
  const limb = (geo) => { const m = mk(geo); parent.add(m); return m; };
  return { ua: [limb(RM.upperArm), limb(RM.upperArm)], fa: [limb(RM.foreArm), limb(RM.foreArm)], th: [limb(RM.thigh), limb(RM.thigh)], sh: [limb(RM.shin), limb(RM.shin)], bt: [limb(RM.boot), limb(RM.boot)], gl: [] };
}
const _X = new THREE.Vector3(1, 0, 0), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _d = new THREE.Vector3(), _pl = new THREE.Vector3(), _mid = new THREE.Vector3(), _end = new THREE.Vector3(), _qi = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);
const PIV = new THREE.Vector3(-0.12, 0.4, 0);
function ik2(root, tgt, l1, l2, pole, mid, end) {
  _d.subVectors(tgt, root); const reach = _d.length(), len = Math.min(Math.max(reach, 0.05), (l1 + l2) * 0.998); _d.multiplyScalar(1 / Math.max(reach, 1e-5));
  const a = (l1 * l1 - l2 * l2 + len * len) / (2 * len), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  _pl.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); mid.copy(root).addScaledVector(_d, a).addScaledVector(_pl, h); end.copy(root).addScaledVector(_d, len);
}
const aim = (m, from, to) => { m.position.copy(from); _d.subVectors(to, from).normalize(); m.quaternion.setFromUnitVectors(_X, _d); };
/** Two-bone IK for the arms (shoulder -> wrist on the grips) and legs (hip -> ankle on the pegs). rg pivots at PIV, steerG carries the gloves. */
export function poseRider(R, rg, steerG) {
  _qi.copy(rg.quaternion).invert(); steerG.updateMatrix(); _m4.compose(steerG.position, steerG.quaternion, _one);
  const toL = (p) => p.sub(PIV).applyQuaternion(_qi).add(PIV);
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1; if (R.gl[i]) R.gl[i].visible = true;
    _p0.set(RIDER.shoulder[0], RIDER.shoulder[1], s * RIDER.shoulder[2]);
    _p1.set(RIDER.grip[0] + RIDER.wrist[0], RIDER.grip[1] + RIDER.wrist[1], s * RIDER.grip[2]).applyMatrix4(_m4); toL(_p1);
    _pl.set(-0.2, 0.55, s).applyQuaternion(_qi); ik2(_p0, _p1, RIDER.arm[0], RIDER.arm[1], _pl, _mid, _end);
    aim(R.ua[i], _p0, _mid); R.fa[i].position.copy(_mid); _d.subVectors(_p1, _mid).normalize(); R.fa[i].quaternion.setFromUnitVectors(_X, _d);
    _p0.set(RIDER.hip[0], RIDER.hip[1], s * RIDER.hip[2]);
    _p1.set(RIDER.peg[0] + RIDER.ankle[0], RIDER.peg[1] + RIDER.ankle[1], s * RIDER.peg[2]); toL(_p1);
    _pl.set(1, 0.18, s * 0.5).applyQuaternion(_qi); ik2(_p0, _p1, RIDER.leg[0], RIDER.leg[1], _pl, _mid, _end);
    aim(R.th[i], _p0, _mid); R.sh[i].position.copy(_mid); _d.subVectors(_p1, _mid).normalize(); R.sh[i].quaternion.setFromUnitVectors(_X, _d);
    R.bt[i].position.copy(_p1); R.bt[i].quaternion.copy(_qi);
  }
}

// ------------------------------------------------------------------ MONSTER TRUCK
// Origin at the centre of mass, ground is 1.2 m below it. 66-inch tyres (R 0.86), long-travel suspension, four-wheel steering.
export const TRUCK = {
  mass: 3400, inertia: [2700, 7600, 7200], hCom: 1.2, wb: 3.4, wbe: 2.2,
  wheels: [
    { x: 1.7, y: 0.26, z: -1.5, front: true, drive: 1, steer: 1, brake: 1.0, hand: 0 }, { x: 1.7, y: 0.26, z: 1.5, front: true, drive: 1, steer: 1, brake: 1.0, hand: 0 },
    { x: -1.7, y: 0.26, z: -1.5, front: false, drive: 1, steer: -0.55, brake: 0.9, hand: 1 }, { x: -1.7, y: 0.26, z: 1.5, front: false, drive: 1, steer: -0.55, brake: 0.9, hand: 1 },
  ],
  R: 0.86, w: 0.72, rest: 0.8, bump: 0.45, droop: 0.4, staticComp: 0.2,
  body: [[2.45, 0.16, 0.9], [2.45, 0.16, -0.9], [-2.55, 0.16, 0.9], [-2.55, 0.16, -0.9], [1.9, 0.0, 0.5], [1.9, 0.0, -0.5], [0, -0.02, 0.5], [0, -0.02, -0.5], [-1.9, 0.0, 0.5], [-1.9, 0.0, -0.5],
    [0.5, 2.0, 0.8], [0.5, 2.0, -0.8], [-0.75, 2.0, 0.8], [-0.75, 2.0, -0.8], [2.1, 1.05, 0.7], [2.1, 1.05, -0.7], [-2.3, 1.12, 0.8], [-2.3, 1.12, -0.8]],
  circles: [[2.0, 1.1], [0.1, 1.3], [-1.9, 1.1]],
  eye: [0.0, 1.7, -0.3], seatHeight: 1.6, headlights: [[2.25, 0.8, -0.55], [2.25, 0.8, 0.55]], tails: [[-2.4, 0.8, -0.6], [-2.4, 0.8, 0.6]],
  shockZ: 1.0, shockTop: 0.82,
};
const flameCol = (x, y) => { const sh = 0.86 + 0.2 * clamp((y - 0.3) * 0.6, 0, 1), B = COL.truck; return [B[0] * sh, B[1] * sh, B[2] * sh]; };
// one flame tongue as a triangle fan in the x/y plane at depth z (tip sweeps backwards, towards -x), scaled about its base
function tongue(x1, yb, L, H, z, sc, flip) {
  const pts = [], N = 10, xr = x1 - L - 0.18, cx = (x1 + xr) / 2;
  for (let i = 0; i <= N; i++) { const t = i / N; pts.push([x1 - L * Math.pow(t, 1.35), yb + H * Math.pow(Math.sin(t * Math.PI / 2), 0.7)]); }
  for (let i = 1; i <= N; i++) { const t = i / N; pts.push([(x1 - L) + (xr - (x1 - L)) * t, yb + H * Math.pow(1 - t, 1.8)]); }
  const pos = [cx, yb + 0.02, z], idx = [];
  const q = (p) => [cx + (p[0] - cx) * sc, yb + (p[1] - yb) * sc];
  for (const p of pts) { const r = q(p); pos.push(r[0], r[1], z); }
  const n = pts.length; for (let i = 0; i < n; i++) { const a = 1 + i, b = 1 + ((i + 1) % n); if (flip) idx.push(0, a, b); else idx.push(0, b, a); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const truckGrime = (mud) => (k, x, y, z, ny, metal) => {
  const low = clamp((0.62 - y) * 1.5, 0, 1), n = vnoise(x * 4 + z * 2, y * 5 + z * 3, 23);
  const m = clamp(low * (0.3 + 0.9 * n) - 0.1, 0, 0.85) * (metal ? 0.5 : 1);
  const ao = 0.8 + 0.2 * clamp((y + 0.2) * 1.1, 0, 1);
  return [(k[0] + (mud[0] - k[0]) * m) * ao, (k[1] + (mud[1] - k[1]) * m) * ao, (k[2] + (mud[2] - k[2]) * m) * ao];
};
function helix(r, y0, y1, turns, wire) {
  const pts = [], n = Math.round(turns * 12);
  for (let i = 0; i <= n; i++) { const a = TAU * turns * i / n; pts.push(new THREE.Vector3(Math.cos(a) * r, y0 + (y1 - y0) * i / n, Math.sin(a) * r)); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, wire, 5, false);
}
export function buildTruck() {
  const K = COL.black, G = COL.dgray, S = COL.steel, CH = COL.chrome, mud = rgb(104, 80, 54);
  const B = new VB(truckGrime(mud));
  // ---- ladder frame, bumpers, tow hooks
  for (const s of [-1, 1]) {
    B.add(tube([-2.5, 0.1, s * 0.5], [2.4, 0.1, s * 0.5], 0.095, 0.095, 8), K, 0.6, 0.4);
    B.add(tube([2.45, 0.16, s * 0.9], [2.1, 0.12, s * 0.5], 0.06, 0.06, 6), K, 0.5, 0.5).add(tube([-2.55, 0.16, s * 0.9], [-2.2, 0.12, s * 0.5], 0.06, 0.06, 6), K, 0.5, 0.5);
    B.add(tube([2.45, 0.16, s * 0.62], [2.45, 0.95, s * 0.56], 0.045, 0.045, 7), CH, 0.2, 0.95);
    B.add(tube([2.45, 0.95, s * 0.56], [2.1, 0.95, s * 0.6], 0.04, 0.04, 6), CH, 0.2, 0.95);
    B.add(tube([-1.0, 0.95, s * 0.74], [-1.0, 2.3, s * 0.74], 0.07, 0.07, 9), CH, 0.18, 0.95).add(tube([-1.0, 2.3, s * 0.74], [-1.0, 2.44, s * 0.74], 0.07, 0.115, 9), CH, 0.2, 0.95);
    B.add(tube([-1.28, 0.95, s * 0.74], [-1.28, 2.2, s * 0.74], 0.07, 0.07, 9), CH, 0.18, 0.95).add(tube([-1.28, 2.2, s * 0.74], [-1.28, 2.34, s * 0.74], 0.07, 0.115, 9), CH, 0.2, 0.95);
    // roll cage / A-pillars / C-pillars / door bars
    B.add(tube([0.68, 1.1, s * 0.8], [0.3, 1.9, s * 0.8], 0.048, 0.04, 7), COL.truck, 0.32, 0.35);
    B.add(tube([-0.75, 1.1, s * 0.8], [-0.52, 1.9, s * 0.8], 0.055, 0.045, 7), COL.truck, 0.32, 0.35);
    B.add(tube([0.55, 1.35, s * 0.77], [-0.7, 1.35, s * 0.77], 0.028, 0.028, 6), K, 0.5, 0.4);
    // shock towers
    for (const x of [1.58, -1.58]) { B.add(tube([x, 0.1, s * 0.5], [x, 0.82, s * 1.0], 0.05, 0.05, 6), K, 0.5, 0.4); B.add(sq([x, 0.84, s * 1.0], [0.12, 0.03, 0.1], 0.4), S, 0.4, 0.8); B.add(tube([x, 0.7, s * 0.52], [x, 0.84, s * 0.98], 0.03, 0.03, 5), K, 0.5, 0.4); }
  }
  for (const x of [-2.3, -1.2, -0.2, 0.9, 1.9]) B.add(tube([x, 0.08, -0.5], [x, 0.08, 0.5], 0.065, 0.065, 6), K, 0.6, 0.4);
  B.add(tube([2.45, 0.16, -0.9], [2.45, 0.16, 0.9], 0.085, 0.085, 8), CH, 0.2, 0.95).add(tube([-2.55, 0.16, -0.9], [-2.55, 0.16, 0.9], 0.085, 0.085, 8), CH, 0.2, 0.95);
  B.add(tube([2.45, 0.95, -0.56], [2.45, 0.95, 0.56], 0.04, 0.04, 6), CH, 0.2, 0.95);
  B.add(sq([2.3, 0.02, 0], [0.2, 0.05, 0.5], 0.3), S, 0.5, 0.7).add(sq([2.28, 0.22, 0], [0.1, 0.1, 0.3], 0.35), G, 0.5, 0.7);       // skid plate + winch
  B.add(sq([0, 0.36, 0], [2.3, 0.04, 0.78], 0.3), G, 0.8, 0.2);                                                                         // floor
  // ---- fibreglass shell
  const P = flameCol;
  B.add(sq([1.38, 0.76, 0], [0.8, 0.3, 0.82], 0.2), P, 0.28, 0.35);                      // hood
  B.add(sq([-0.05, 0.8, 0], [0.82, 0.32, 0.82], 0.18), P, 0.28, 0.35);                   // lower cab
  B.add(sq([-1.6, 0.8, 0], [0.78, 0.32, 0.82], 0.2), P, 0.28, 0.35);                     // bed
  B.add(sq([-1.6, 1.1, 0], [0.64, 0.03, 0.66], 0.3), G, 0.8, 0.1);
  B.add(sq([-0.12, 1.93, 0], [0.54, 0.05, 0.84], 0.3), COL.truck, 0.28, 0.35).add(sq([0.52, 1.97, 0], [0.12, 0.016, 0.82], 0.3), COL.truckDark, 0.3, 0.3);
  B.add(sq([2.19, 0.72, 0], [0.03, 0.2, 0.62], 0.25), K, 0.6, 0.2);
  for (let k = -3; k <= 3; k++) B.add(sq([2.21, 0.72, k * 0.165], [0.012, 0.17, 0.02], 0.35), CH, 0.25, 0.9);
  for (const s of [-1, 1]) { const bz = new THREE.CylinderGeometry(0.125, 0.14, 0.1, 18); bz.rotateZ(Math.PI / 2); bz.translate(2.2, 0.82, s * 0.6); B.add(bz, CH, 0.2, 0.95); }
  // supercharger + intake scoop on the hood
  B.add(sq([1.2, 1.12, 0], [0.3, 0.17, 0.27], 0.5), CH, 0.2, 0.95).add(sq([1.3, 1.3, 0], [0.22, 0.1, 0.2], 0.35), K, 0.5, 0.3);
  for (const z of [-0.12, 0.12]) B.add(tube([1.4, 1.15, z], [1.5, 1.42, z], 0.05, 0.065, 7), CH, 0.2, 0.95);
  B.add(sq([-2.37, 0.8, 0], [0.03, 0.26, 0.76], 0.25), COL.truckDark, 0.4, 0.3);        // tailgate
  // flame decals on both sides (layered tongues: outline, yellow, orange, red)
  for (const side of [-1, 1]) {
    const z = side * 0.834, flip = side < 0;
    for (let i = 0; i < 7; i++) {
      const x1 = 2.12 - i * 0.7, L = 0.78 + 0.22 * Math.cos(i * 1.3), H = 0.34 + 0.2 * Math.sin(i * 1.9 + 0.6) + (i < 2 ? 0.08 : 0);
      B.add(tongue(x1 + 0.03, 0.465, L + 0.04, H + 0.05, z, 1.0, flip), [0.01, 0.015, 0.03], 0.5, 0.2);
      B.add(tongue(x1, 0.472, L, H, z + side * 0.004, 1.0, flip), COL.flameC, 0.4, 0.2);
      B.add(tongue(x1, 0.472, L, H, z + side * 0.008, 0.74, flip), COL.flameB, 0.4, 0.2);
      B.add(tongue(x1, 0.472, L, H, z + side * 0.012, 0.46, flip), COL.flameA, 0.4, 0.2);
    }
  }
  // roof light bar housing + visor
  B.add(sq([0.45, 2.0, 0], [0.07, 0.07, 0.78], 0.35), K, 0.5, 0.4);
  // ---- interior
  B.add(sq([-0.38, 1.02, -0.3], [0.22, 0.07, 0.24], 0.35), COL.seat, 0.9, 0).add(xf(sq([0, 0, 0], [0.06, 0.34, 0.24], 0.35), [-0.62, 1.36, -0.3], [0, 0, -0.1]), COL.seat, 0.9, 0);
  B.add(sq([0.5, 1.2, 0], [0.12, 0.07, 0.74], 0.3), G, 0.7, 0.1).add(tube([0.44, 1.14, -0.3], [0.24, 1.38, -0.3], 0.026, 0.026, 6), K, 0.5, 0.3);
  B.add(xf(new THREE.TorusGeometry(0.17, 0.022, 6, 20), [0.2, 1.44, -0.3], [0.62, Math.PI / 2, 0]), K, 0.6, 0.1);
  B.add(tube([-0.3, 1.9, -0.76], [-0.3, 1.9, 0.76], 0.03, 0.03, 6), K, 0.5, 0.4);
  const chassis = B.build();

  // ---- glass
  const gl = mergeGeometries([quad([0.7, 1.1, -0.8], [0.7, 1.1, 0.8], [0.3, 1.9, 0.8], [0.3, 1.9, -0.8]),
    ...[-1, 1].map((s) => quad([0.62, 1.12, s * 0.83], [-0.72, 1.12, s * 0.83], [-0.5, 1.88, s * 0.83], [0.24, 1.88, s * 0.83])),
    quad([-0.78, 1.1, -0.8], [-0.78, 1.1, 0.8], [-0.54, 1.88, 0.8], [-0.54, 1.88, -0.8])]); gl.computeVertexNormals();
  // ---- emissive lamps and tail lights
  const lamp = new VB();
  for (const s of [-1, 1]) { const l = new THREE.CircleGeometry(0.105, 16); l.rotateY(Math.PI / 2); l.translate(2.236, 0.82, s * 0.6); lamp.add(l, [1, 1, 1], 1, 0); }
  for (let k = -3; k <= 3; k++) { const l = new THREE.CircleGeometry(0.055, 12); l.rotateY(Math.PI / 2); l.translate(0.525, 2.0, k * 0.2); lamp.add(l, [1, 1, 1], 1, 0); }
  const tail = new VB(); for (const s of [-1, 1]) { tail.add(sq([-2.405, 0.82, s * 0.6], [0.02, 0.07, 0.14], 0.3, 3), [1, 1, 1], 1, 0); tail.add(sq([-2.405, 0.6, s * 0.6], [0.02, 0.04, 0.1], 0.3, 3), [1, 0.6, 0.1], 1, 0); }
  // ---- driver (visible in the chase view only)
  const D = new VB(), suit = COL.orange;
  D.add(sq([-0.36, 1.3, -0.3], [0.14, 0.3, 0.21], 0.45), suit, 0.9, 0).add(sq([-0.3, 1.74, -0.3], [0.15, 0.16, 0.14], 1), COL.white, 0.3, 0.1).add(sq([-0.16, 1.75, -0.3], [0.04, 0.07, 0.13], 0.5), COL.visor, 0.1, 0.4);
  for (const s of [-1, 1]) { D.add(tube([-0.34, 1.52, -0.3 + s * 0.22], [0.04, 1.42, -0.3 + s * 0.18], 0.05, 0.04, 6), suit, 0.9, 0).add(sq([0.2, 1.44, -0.3 + s * 0.16], [0.045, 0.04, 0.04], 0.6), K, 0.8, 0); D.add(tube([-0.4, 1.1, -0.3 + s * 0.1], [-0.05, 1.08, -0.3 + s * 0.1], 0.07, 0.06, 6), suit, 0.9, 0); }

  // ---- suspension pieces, unit length along +y, scaled/oriented at run time to follow the wheels
  const Ax = new VB(); Ax.add(tube([0, -0.5, 0], [0, 0.5, 0], 0.115, 0.115, 10), G, 0.5, 0.7); Ax.add(tube([0, -0.5, 0], [0, -0.44, 0], 0.17, 0.17, 10), S, 0.4, 0.8); Ax.add(tube([0, 0.44, 0], [0, 0.5, 0], 0.17, 0.17, 10), S, 0.4, 0.8);
  const Df = new VB(); Df.add(sq([0, 0, 0], [0.3, 0.2, 0.3], 0.7), S, 0.45, 0.8).add(sq([0, 0, 0], [0.18, 0.28, 0.18], 0.7), G, 0.5, 0.7);
  const Sh = new VB(); Sh.add(tube([0, -0.5, 0], [0, 0.5, 0], 0.05, 0.05, 8), COL.gold, 0.25, 0.9); Sh.add(helix(0.105, -0.4, 0.4, 8, 0.02), COL.spring, 0.4, 0.5);
  Sh.add(tube([0, -0.5, 0], [0, -0.44, 0], 0.13, 0.13, 10), G, 0.5, 0.7); Sh.add(tube([0, 0.44, 0], [0, 0.5, 0], 0.13, 0.13, 10), G, 0.5, 0.7); Sh.add(tube([0, 0.3, 0], [0, 0.5, 0], 0.075, 0.075, 8), CH, 0.2, 0.95);
  const Lk = new VB(); Lk.add(tube([0, -0.5, 0], [0, 0.5, 0], 0.045, 0.045, 6), K, 0.55, 0.5);
  const wheel = makeWheel({ R: TRUCK.R, w: TRUCK.w, rimR: 0.46, lug: 0.12, nl: 24, bolts: 8, bolt: 0.03, rim: COL.silver, hub: COL.dgray });
  return { chassis, glass: gl, lamp: lamp.build(), tail: tail.build(), driver: D.build(), wheel, axle: Ax.build(), diff: Df.build(), shock: Sh.build(), link: Lk.build() };
}
