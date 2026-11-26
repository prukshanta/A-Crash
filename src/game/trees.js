// Procedural tree models: branching wood tubes + alpha-card foliage, per-vertex wind, LOD + impostors.
import * as THREE from 'three';
import { mulberry32, lerp, clamp } from './noise.js';
import { U, COMMON_V, addShared, replaceChunk } from './shaderlib.js';
import { bakeImpostor, makeBillboardMaterial, billboardGeometry } from './lodfield.js';

const V = THREE.Vector3;
const UP = new V(0, 1, 0);

export class GB {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.wnd = []; this.idx = []; }
  v(p, n, u, v, ao = 1, w = 0) { const i = this.pos.length / 3; this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(u, v); this.col.push(ao, ao, ao); this.wnd.push(w); return i; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aWind', new THREE.Float32BufferAttribute(this.wnd, 1));
    g.setIndex(this.pos.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// tapered tube along polyline
export function tube(gb, pts, radii, seg, o = {}) {
  const n = pts.length, vScale = o.vScale || 1.8;
  const uRep = Math.max(1, Math.round(2 * Math.PI * radii[0] / 0.9));
  const T0 = new V().subVectors(pts[1], pts[0]).normalize();
  const N = (Math.abs(T0.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0)).cross(T0).normalize();
  const T = new V(), B = new V(), dir = new V(), p = new V(), nn = new V();
  let len = 0; const base = gb.pos.length / 3;
  for (let i = 0; i < n; i++) {
    if (i === 0) T.copy(T0); else if (i === n - 1) T.subVectors(pts[i], pts[i - 1]).normalize(); else T.subVectors(pts[i + 1], pts[i - 1]).normalize();
    N.addScaledVector(T, -N.dot(T)).normalize(); B.crossVectors(T, N);
    if (i > 0) len += pts[i].distanceTo(pts[i - 1]);
    const w = o.wind ? o.wind(pts[i]) : 0, ao = o.ao ? o.ao(pts[i]) : 1;
    for (let k = 0; k <= seg; k++) {
      const a = k / seg * Math.PI * 2;
      dir.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      p.copy(pts[i]).addScaledVector(dir, radii[i]);
      gb.v(p, dir, k / seg * uRep, len / vScale, ao, w);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = base + i * (seg + 1) + k, b = a + 1, c = a + seg + 1, d = c + 1;
    gb.idx.push(a, b, c, b, d, c);
  }
}

// quad: centre c, local axes ax (width/u), ay (height/v). Normals radial from crown centre cc.
export function card(gb, c, ax, ay, w, h, cc, upBias, aoFn, windFn) {
  const base = gb.pos.length / 3, p = new V(), n = new V();
  for (let q = 0; q < 4; q++) {
    const sx = (q === 1 || q === 2) ? 0.5 : -0.5, sy = q >= 2 ? 0.5 : -0.5;
    p.copy(c).addScaledVector(ax, sx * w).addScaledVector(ay, sy * h);
    n.subVectors(p, cc); n.y *= 0.55; n.normalize(); n.addScaledVector(UP, upBias).normalize();
    gb.v(p, n, sx + 0.5, sy + 0.5, aoFn(p), windFn(p));
  }
  gb.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
export function perp(a, ang, ref = UP) { // unit vector perpendicular to a, rotated by ang about a
  const p = new V().crossVectors(a, Math.abs(a.dot(ref)) > 0.95 ? new V(1, 0, 0) : ref).normalize();
  return p.applyAxisAngle(a, ang);
}

// ------------------------------------------------------------------ SPRUCE
function genSpruce(seed, lod) {
  const R = mulberry32(seed), C = mulberry32(seed * 977 + 13);
  const H = 17 + R() * 8, r0 = 0.27 + R() * 0.1;
  const wood = new GB(), leaf = new GB();
  const lean = (R() - 0.5), lz = (R() - 0.5);
  const tp = (t) => new V(lean * t * t * H * 0.05, H * t, lz * t * t * H * 0.05);
  const pts = [], rad = [], NT = 10;
  for (let i = 0; i <= NT; i++) { const t = i / NT; pts.push(tp(t)); rad.push(r0 * Math.pow(1 - t, 0.85) * (i === 0 ? 1.25 : 1) + 0.012); }
  const wf = (p) => Math.pow(p.y / H, 1.8) * 0.5;
  tube(wood, pts, rad, lod ? 5 : 8, { vScale: 1.8, wind: wf, ao: (p) => 0.55 + 0.45 * Math.min(1, p.y / 4) });
  const cc = new V(0, H * 0.45, 0);
  const y0 = H * 0.13; let y = y0;
  while (y < H * 0.985) {
    const t = (y - y0) / (H - y0), base = tp(y / H);
    const len = lerp(4.3, 0.55, Math.pow(t, 0.82)) * (H / 21) * (0.85 + 0.3 * R());
    const cnt = t > 0.88 ? 5 : t > 0.6 ? 6 : 7, off = R() * 6.283;
    for (let i = 0; i < cnt; i++) {
      const az = off + (i + R() * 0.5) / cnt * 6.283, d = new V(Math.cos(az), 0, Math.sin(az));
      const L = len * (0.85 + 0.3 * R()), a = lerp(0.14, 0.5, t), b = lerp(0.46, 0.12, t);
      const bp = [], br = [];
      for (let s = 0; s <= 3; s++) { const f = s / 3; bp.push(base.clone().addScaledVector(d, L * f).add(new V(0, L * (a * f - b * f * f), 0))); br.push(Math.max(0.006, (0.03 + 0.018 * L / 4) * (1 - f * 0.9))); }
      const bw = (p) => wf(p) + 0.25 * Math.hypot(p.x - base.x, p.z - base.z) / 4;
      if (!lod) tube(wood, bp, br, 4, { vScale: 1, wind: bw, ao: () => 0.7 });
      const p0 = bp[0].clone().lerp(bp[1], 0.3), cv = new V().subVectors(bp[3], p0), Lc = cv.length(), ax = cv.clone().divideScalar(Lc);
      const length = Lc * 1.12 + 0.5, wid = Math.max(1.0, length * 0.78) * (lod ? 1.2 : 1);
      const ctr = p0.clone().addScaledVector(ax, length * 0.5 - 0.1);
      const aoF = (p) => (0.5 + 0.5 * Math.min(1, p.y / H * 1.6)) * (0.62 + 0.38 * Math.min(1, Math.hypot(p.x - base.x, p.z - base.z) / (L + 0.5)));
      const wF = (p) => bw(p) * 1.15 + 0.15;
      const phis = lod ? [(C() - 0.5) * 0.5, 1.0 + C() * 0.3] : [(C() - 0.5) * 0.5, 0.95 + C() * 0.3, -(0.95 + C() * 0.3), 0.45 + C() * 0.2, -(0.45 + C() * 0.2)];
      for (const phi of phis) {
        const ay = perp(ax, phi + (Math.abs(phi) < 0.6 ? 0 : 0), UP);
        const sc = Math.abs(phi) < 0.6 ? 1 : 0.8;
        card(leaf, ctr, ax, ay, length * sc, wid * sc, new V(base.x, base.y + 2, base.z).setY(base.y - 0.5), 0.7, aoF, wF);
      }
    }
    y += 0.52 * (0.85 + 0.3 * R());
  }
  // leader
  for (let k = 0; k < 2; k++) {
    const ay = new V(Math.cos(k * 1.57 + 0.4), 0, Math.sin(k * 1.57 + 0.4));
    card(leaf, tp(0.96).add(new V(0, 0.3, 0)), UP, ay, 3.2, 1.5, new V(0, H * 0.9, 0), 0.5, () => 1, (p) => wf(p) + 0.2);
  }
  return { wood: wood.geometry(), leaf: leaf.geometry(), H, r0 };
}

// ------------------------------------------------------------------ PINE
function genPine(seed, lod) {
  const R = mulberry32(seed + 500), C = mulberry32(seed * 313 + 7);
  const H = 15 + R() * 9, r0 = 0.3 + R() * 0.1, ph = R() * 6;
  const wood = new GB(), leaf = new GB();
  const tp = (t) => new V(Math.sin(t * 3.4 + ph) * 0.9 * t, H * t, Math.cos(t * 2.7 + ph) * 0.8 * t);
  const pts = [], rad = [], NT = 12;
  for (let i = 0; i <= NT; i++) { const t = i / NT; pts.push(tp(t)); rad.push(r0 * Math.pow(1 - t, 0.7) * (i === 0 ? 1.3 : 1) + 0.02); }
  const wf = (p) => Math.pow(p.y / H, 1.6) * 0.45;
  tube(wood, pts, rad, lod ? 5 : 8, { vScale: 2.4, wind: wf, ao: (p) => 0.6 + 0.4 * Math.min(1, p.y / 5) });
  const cc = new V(0, H * 0.78, 0), nb = 13 + (R() * 4 | 0);
  const pad = (c, size) => {
    const aoF = (p) => 0.55 + 0.45 * clamp((p.y - H * 0.5) / (H * 0.5), 0, 1);
    const wF = (p) => wf(p) + 0.3;
    const az = C() * 6.28, A = new V(Math.cos(az), 0, Math.sin(az)), B = new V(-Math.sin(az), 0, Math.cos(az));
    const sz = size * (lod ? 1.2 : 1);
    card(leaf, c, A, UP, sz, sz * 0.8, cc, 0.5, aoF, wF);
    card(leaf, c, B, UP, sz, sz * 0.8, cc, 0.5, aoF, wF);
    if (!lod) card(leaf, c.clone().add(new V(0, 0.15, 0)), A, B, sz * 0.9, sz * 0.9, cc, 0.7, aoF, wF);
  };
  for (let i = 0; i < nb; i++) {
    const t = lerp(0.55, 0.97, i / nb) + R() * 0.02, base = tp(t), az = i * 2.399 + R() * 0.4;
    const len = lerp(3.0, 0.9, (t - 0.55) / 0.42) * (0.8 + 0.4 * R()), up = lerp(0.2, 0.75, (t - 0.55) / 0.42);
    const d = new V(Math.cos(az), up, Math.sin(az)).normalize();
    const bp = [], br = [];
    for (let s = 0; s <= 3; s++) { const f = s / 3; bp.push(base.clone().addScaledVector(d, len * f).add(new V(0, len * 0.12 * f * f, 0))); br.push(Math.max(0.01, 0.07 * (1 - t * 0.6) * (1 - f * 0.85))); }
    if (!lod) tube(wood, bp, br, 4, { vScale: 1, wind: (p) => wf(p) + 0.2, ao: () => 0.75 });
    pad(bp[3].clone().add(new V(0, 0.3, 0)), 2.4 + len * 0.55);
    pad(bp[1].clone().lerp(bp[2], 0.5).add(new V(0, 0.35, 0)), 1.7 + len * 0.3);
  }
  pad(tp(0.985).add(new V(0, 0.4, 0)), 2.2);
  return { wood: wood.geometry(), leaf: leaf.geometry(), H, r0 };
}

// ------------------------------------------------------------------ recursive broadleaf (birch / oak)
function genBroad(seed, lod, kind) {
  const R = mulberry32(seed + (kind === 'oak' ? 900 : 1300)), C = mulberry32(seed * 131 + 3);
  const oak = kind === 'oak';
  const H = oak ? 11 + R() * 4 : 11 + R() * 5, r0 = oak ? 0.5 + R() * 0.18 : 0.11 + R() * 0.05;
  const wood = new GB(), leaf = new GB();
  const cardSize = oak ? 2.6 : 1.7;
  const cc = new V(0, H * (oak ? 0.68 : 0.62), 0);
  const wf = (p) => Math.pow(clamp(p.y / H, 0, 1), 1.5) * 0.35 + 0.35 * Math.hypot(p.x, p.z) / (oak ? 7 : 3);
  const aoF = (p) => clamp(0.42 + 0.7 * (Math.hypot(p.x, p.z) / (oak ? 7.5 : 3.5)) + 0.25 * (p.y / H), 0.4, 1.0);
  const wl = (p) => wf(p) * 1.1 + 0.25;
  let cardCount = 0;
  const cluster = (c, size, n) => {
    for (let i = 0; i < n; i++) {
      const rnd = C(), keep = !lod || (cardCount++ % 2 === 0);
      const a1 = C() * 6.283, tilt = Math.pow(C(), 0.7) * 1.1;
      const nrm = new V(Math.cos(a1) * Math.sin(tilt), Math.cos(tilt), Math.sin(a1) * Math.sin(tilt));
      const ax = perp(nrm, C() * 6.283), ay = new V().crossVectors(nrm, ax);
      if (!keep) continue;
      const s = size * (0.8 + 0.5 * rnd) * (lod ? 1.3 : 1);
      card(leaf, c.clone().add(new V((C() - 0.5) * size * 0.5, (C() - 0.5) * size * 0.35, (C() - 0.5) * size * 0.5)), ax, ay, s, s, cc, 0.35, aoF, wl);
    }
  };
  const limb = (start, dir, len, rad, depth, maxDepth) => {
    const pts = [start.clone()], rr = [rad]; let d = dir.clone(); const NS = 4;
    for (let k = 1; k <= NS; k++) {
      d.add(new V((R() - 0.5) * (oak ? 0.55 : 0.35), (oak ? 0.06 : -0.02) + (R() - 0.5) * 0.1, (R() - 0.5) * (oak ? 0.55 : 0.35))).normalize();
      pts.push(pts[k - 1].clone().addScaledVector(d, len / NS)); rr.push(Math.max(0.012, rad * (1 - 0.62 * k / NS)));
    }
    tube(wood, pts, rr, lod ? 4 : (rad > 0.15 ? 7 : 5), { vScale: 1.8, wind: wf, ao: () => 0.8 });
    if (depth < maxDepth) {
      const nc = depth === 0 ? 2 + (R() * 2 | 0) : 2;
      for (let c = 0; c < nc; c++) {
        const k = 2 + (R() * 3 | 0), pk = pts[Math.min(k, NS)], dk = new V().subVectors(pts[Math.min(k + 1, NS)], pts[Math.min(k, NS)]).normalize();
        const ang = 0.55 + R() * 0.5, az = R() * 6.283;
        const nd = dk.clone().applyAxisAngle(perp(dk, az), ang).add(new V(0, 0.12, 0)).normalize();
        limb(pk, nd, len * (0.6 + R() * 0.15), rr[Math.min(k, NS)] * 0.7, depth + 1, maxDepth);
      }
      // leaf cluster along limb
      cluster(pts[3].clone(), cardSize * 0.8, oak ? 2 : 2);
    }
    cluster(pts[NS].clone().add(d.clone().multiplyScalar(0.3)), cardSize, oak ? (depth === maxDepth ? 4 : 3) : 3);
  };
  if (oak) {
    const hs = 2.8 + R() * 1.6, lx = (R() - 0.5) * 0.8;
    const pts = [], rr = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new V(lx * t * t, hs * t, 0)); rr.push(r0 * (1 - 0.18 * t) * (i === 0 ? 1.35 : 1)); }
    tube(wood, pts, rr, lod ? 6 : 10, { vScale: 1.8, wind: (p) => p.y / H * 0.1, ao: (p) => 0.55 + 0.45 * Math.min(1, p.y / 3) });
    const nl = 4 + (R() * 2 | 0);
    for (let i = 0; i < nl; i++) {
      const az = i / nl * 6.283 + R() * 0.7, el = 0.5 + R() * 0.55;
      const d = new V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
      limb(pts[5].clone(), d, 5.2 + R() * 2.2, r0 * 0.62, 0, 2);
    }
    cluster(pts[5].clone().add(new V(0, 2.2, 0)), cardSize * 1.1, 4);
  } else {
    const pts = [], rr = [], hl = H * 0.74, ph = R() * 6;
    for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new V(Math.sin(t * 2.5 + ph) * 0.35 * t, hl * t, Math.cos(t * 2.1 + ph) * 0.3 * t)); rr.push(r0 * Math.pow(1 - t * 0.9, 0.9) * (i === 0 ? 1.3 : 1) + 0.01); }
    tube(wood, pts, rr, lod ? 5 : 8, { vScale: 1.2, wind: (p) => Math.pow(p.y / H, 1.5) * 0.3, ao: (p) => 0.6 + 0.4 * Math.min(1, p.y / 3) });
    const nb = 15;
    for (let i = 0; i < nb; i++) {
      const t = lerp(0.3, 0.97, i / nb), i0 = Math.min(7, Math.floor(t * 8)), base = pts[i0].clone().lerp(pts[i0 + 1], t * 8 - i0);
      const az = i * 2.399 + R() * 0.5, el = lerp(0.5, 0.95, t) * (0.8 + R() * 0.4);
      const d = new V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).normalize();
      limb(base, d, lerp(3.4, 1.2, t) * (0.8 + R() * 0.4), 0.045 + 0.04 * (1 - t), 1, 2);
    }
    cluster(pts[8].clone().add(new V(0, 0.8, 0)), cardSize * 1.1, 4);
  }
  return { wood: wood.geometry(), leaf: leaf.geometry(), H, r0 };
}

export const TREE_SPECS = [
  { kind: 'spruce', seed: 11 }, { kind: 'spruce', seed: 23 }, { kind: 'spruce', seed: 37 },
  { kind: 'pine', seed: 41 }, { kind: 'pine', seed: 53 },
  { kind: 'birch', seed: 61 }, { kind: 'birch', seed: 73 },
  { kind: 'oak', seed: 83 }, { kind: 'oak', seed: 97 }, { kind: 'oak', seed: 109 },
];
const GEN = { spruce: genSpruce, pine: genPine, birch: (s, l) => genBroad(s, l, 'birch'), oak: (s, l) => genBroad(s, l, 'oak') };

// ------------------------------------------------------------------ materials
const WIND_VS_PARS = COMMON_V + 'attribute float aWind;\nvarying float vTint;\n';
function windCode(leaf) {
  return /* glsl */`
#ifdef USE_INSTANCING
  vec3 ip = instanceMatrix[3].xyz;
#else
  vec3 ip = vec3(0.0);
#endif
  {
    float ph = ip.x * 0.071 + ip.z * 0.053;
    vec2 wd = uWind.xy; float ws = uWind.z;
    float gust = sin(uTime * 0.8 + ph + dot(ip.xz, wd) * 0.02) * 0.5 + 0.5;
    float sw = sin(uTime * 1.7 + ph * 3.0) * 0.6 + sin(uTime * 2.9 + ph * 1.7) * 0.4;
    float amt = aWind * (0.08 + ws * 0.7 * gust) * (0.75 + 0.25 * sw);
    transformed.xz += wd * amt * 0.7 + vec2(-wd.y, wd.x) * sw * aWind * 0.05 * ws;
    ${leaf ? 'transformed += normal * sin(uTime * 7.0 + position.x * 5.0 + position.z * 4.0 + ph * 9.0) * 0.035 * (0.25 + ws) * smoothstep(0.1, 0.5, aWind);' : ''}
    vTint = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453);
  }`;
}
export function patchTreeMat(mat, leaf) {
  mat.onBeforeCompile = (shader) => {
    addShared(shader);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + WIND_VS_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + windCode(leaf));
    let fs = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTint; uniform vec3 uSunViewDir; uniform vec3 uLightCol;');
    if (leaf) {
      fs = replaceChunk(fs, 'normal_fragment_begin', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
      fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.82 + 0.36 * vTint;');
      fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float trl = clamp(-dot(normalize(vViewPosition), uSunViewDir), 0.0, 1.0);
          totalEmissiveRadiance += diffuseColor.rgb * uLightCol * pow(trl, 3.0) * 0.20 * (0.3 + 0.7 * vColor.r); }`);
    }
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'tree-' + (leaf ? 'leaf' : 'wood');
  return mat;
}
export function makeTreeMaterials(barks, foliage) {
  const wood = {}, leaf = {};
  for (const k of ['spruce', 'pine', 'oak', 'birch']) {
    wood[k] = patchTreeMat(new THREE.MeshStandardMaterial({ map: barks[k].albedo, normalMap: barks[k].normal, normalScale: new THREE.Vector2(1.2, 1.2), vertexColors: true, roughness: 0.92 }), false);
    const tex = foliage[k === 'spruce' ? 'spruce' : k];
    leaf[k] = patchTreeMat(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), true);
  }
  return { wood, leaf };
}

// ------------------------------------------------------------------ variants
export function buildTreeVariants(renderer, barks, foliage, mats, dists) {
  const defs = [], meta = [];
  for (const spec of TREE_SPECS) {
    const g0 = GEN[spec.kind](spec.seed, 0), g1 = GEN[spec.kind](spec.seed, 1);
    g0.leaf.computeBoundingBox();
    const bb = g0.leaf.boundingBox, crownR = Math.max(Math.abs(bb.min.x), bb.max.x, Math.abs(bb.min.z), bb.max.z);
    const H = Math.max(g0.H, bb.max.y);
    const bakeW = crownR * 2.1, bakeH = H * 1.03;
    const tex = bakeImpostor(renderer, [
      new THREE.Mesh(g0.wood, new THREE.MeshBasicMaterial({ map: barks[spec.kind].albedo, vertexColors: true })),
      new THREE.Mesh(g0.leaf, new THREE.MeshBasicMaterial({ map: foliage[spec.kind], vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true })),
    ], bakeW, bakeH, 384);
    defs.push({
      lods: [
        { parts: [{ geo: g0.wood, mat: mats.wood[spec.kind], cast: true }, { geo: g0.leaf, mat: mats.leaf[spec.kind], cast: true }], dist: dists[0] },
        { parts: [{ geo: g1.wood, mat: mats.wood[spec.kind], cast: false }, { geo: g1.leaf, mat: mats.leaf[spec.kind], cast: false }], dist: dists[1] },
      ],
      billboard: { geo: billboardGeometry(), mat: makeBillboardMaterial(tex, bakeW, bakeH), dist: dists[2] },
      cap: [500, 2500, 9000],
    });
    meta.push({ kind: spec.kind, H, crownR, trunkR: g0.r0 });
  }
  return { defs, meta };
}
