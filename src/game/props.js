// Rocks, bushes, ferns, logs & stumps.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32, clamp, lerp, smoothstep } from './noise.js';
import { GB, tube, card, perp, patchTreeMat } from './trees.js';
import { addShared, replaceChunk, GLSL_NOISE } from './shaderlib.js';

const V = THREE.Vector3;
function h3(x, y, z, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vn3(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(ix, iy, iz, s), h3(ix + 1, iy, iz, s), u), l(h3(ix, iy + 1, iz, s), h3(ix + 1, iy + 1, iz, s), u), v),
    l(l(h3(ix, iy, iz + 1, s), h3(ix + 1, iy, iz + 1, s), u), l(h3(ix, iy + 1, iz + 1, s), h3(ix + 1, iy + 1, iz + 1, s), u), v), w);
}

// ------------------------------------------------------------------ rocks
function makeRock(seed, detail, flat, elong) {
  const R = mulberry32(seed);
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4);
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const planes = [];
  for (let i = 0; i < 7; i++) { const n = new V(R() - 0.5, (R() - 0.5) * 0.9 + 0.12, R() - 0.5).normalize(); planes.push([n, 0.62 + R() * 0.3]); }
  const p = new V();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    const n1 = vn3(p.x * 1.4 + seed, p.y * 1.4, p.z * 1.4, 1), n2 = vn3(p.x * 3.3, p.y * 3.3 + seed, p.z * 3.3, 2), n3 = vn3(p.x * 8, p.y * 8, p.z * 8 + seed, 3);
    let r = 1 + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.22 + (n3 - 0.5) * 0.06;
    for (const [n, d] of planes) { const dd = p.dot(n); if (dd > 0.05) r = Math.min(r, lerp(r, d / dd, 0.9)); }
    p.multiplyScalar(r);
    p.x *= elong; p.y *= flat;
    pos.setXYZ(i, p.x, p.y, p.z);
    const ao = 0.55 + 0.45 * smoothstep(-0.55, 0.5, p.y) * (0.85 + 0.3 * n3);
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  // sink the base slightly so rocks sit in the ground
  g.computeBoundingBox(); g.translate(0, -g.boundingBox.min.y * 0.88, 0);
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export function makeRockMaterial(arrays, macro) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    addShared(shader, { uAlb: { value: arrays.albedo }, uNrm: { value: arrays.normal } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos; varying vec3 vWN; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { mat4 im = modelMatrix * instanceMatrix; vWPos = (im * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(im) * normal); vSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453); }`);
    let fs = shader.fragmentShader;
    fs = replaceChunk(fs, 'common', `#include <common>
varying vec3 vWPos; varying vec3 vWN; varying float vSeed;
uniform highp sampler2DArray uAlb; uniform highp sampler2DArray uNrm;
${GLSL_NOISE}`);
    fs = fs.replace('#include <map_fragment>', `
      vec3 rN;
      {
        vec3 Nw = normalize(vWN);
        vec3 bw = pow(abs(Nw), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
        vec3 p = vWPos / 3.2;
        vec3 a = texture(uAlb, vec3(p.zy, 2.0)).rgb * bw.x + texture(uAlb, vec3(p.xz, 2.0)).rgb * bw.y + texture(uAlb, vec3(p.xy, 2.0)).rgb * bw.z;
        a *= 0.75 + 0.5 * vSeed;
        a = mix(a, a * vec3(1.15, 1.0, 0.85), step(0.6, vSeed));
        float moss = smoothstep(0.55, 0.9, Nw.y) * smoothstep(0.35, 0.65, fbm3(vWPos.xz * 1.7 + vSeed * 9.0));
        a = mix(a, vec3(0.10, 0.17, 0.045) * (0.7 + 0.6 * fbm3(vWPos.xz * 6.0)), moss * 0.85);
        diffuseColor.rgb = a;
        vec3 tX = texture(uNrm, vec3(p.zy, 2.0)).xyz * 2.0 - 1.0;
        vec3 tY = texture(uNrm, vec3(p.xz, 2.0)).xyz * 2.0 - 1.0;
        vec3 tZ = texture(uNrm, vec3(p.xy, 2.0)).xyz * 2.0 - 1.0;
        vec3 pert = vec3(0.0, tX.y, tX.x) * bw.x + vec3(tY.x, 0.0, tY.y) * bw.y + vec3(tZ.x, tZ.y, 0.0) * bw.z;
        rN = normalize(Nw + pert * 1.1 * (1.0 - moss * 0.7));
      }`);
    fs = fs.replace('#include <color_fragment>', '#include <color_fragment>');
    fs = replaceChunk(fs, 'normal_fragment_maps', 'normal = normalize((viewMatrix * vec4(rN, 0.0)).xyz);');
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'rock-v1';
  return mat;
}

export function buildRockVariants(rockMat) {
  const specs = [[1, 1, 0.78, 1.15], [2, 1, 0.55, 1.5], [3, 1, 1.05, 0.85], [4, 1, 0.62, 1.25], [5, 1, 0.9, 1.0]];
  return specs.map(([seed, , flat, elong]) => ({
    lods: [
      { parts: [{ geo: makeRock(seed * 17, 5, flat, elong), mat: rockMat, cast: true }], dist: 120 },
      { parts: [{ geo: makeRock(seed * 17, 2, flat, elong), mat: rockMat, cast: false }], dist: 650 },
    ],
    billboard: null, cap: [400, 3000],
  }));
}

// ------------------------------------------------------------------ bushes
function makeBush(seed, size) {
  const R = mulberry32(seed), leaf = new GB();
  const n = 18, cc = new V(0, size * 0.35, 0);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, el = Math.pow(R(), 0.8) * 1.3, r = size * (0.35 + R() * 0.55);
    const c = new V(Math.cos(a) * Math.cos(el) * r, Math.sin(el) * r * 0.8 + size * 0.12, Math.sin(a) * Math.cos(el) * r);
    const nrm = c.clone().sub(cc).normalize();
    const ax = perp(nrm, R() * 6.283), ay = new V().crossVectors(nrm, ax);
    const s = size * (0.85 + R() * 0.6);
    card(leaf, c, ax, ay, s, s, cc, 0.4, (p) => 0.45 + 0.6 * Math.min(1, p.y / (size * 1.1)), (p) => 0.18 + 0.4 * p.y / size);
  }
  return leaf.geometry();
}
export function buildBushVariants(foliage) {
  const mat = patchTreeMat(new THREE.MeshLambertMaterial({ map: foliage.bush, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true }), true);
  return [0, 1, 2].map((i) => ({
    lods: [{ parts: [{ geo: makeBush(70 + i, 0.85 + i * 0.15), mat, cast: false }], dist: 140 }],
    billboard: null, cap: [1500],
  }));
}

// ------------------------------------------------------------------ ferns
function makeFern(seed) {
  const R = mulberry32(seed), gb = new GB();
  const nf = 11;
  for (let f = 0; f < nf; f++) {
    const az = f / nf * 6.283 + R() * 0.4, Lf = 0.75 + R() * 0.55, Wf = Lf * 0.52;
    const rad = new V(Math.cos(az), 0, Math.sin(az)), side = new V(-Math.sin(az), 0, Math.cos(az));
    const roll = (R() - 0.5) * 0.5;
    const nS = 5, base = gb.pos.length / 3;
    for (let s = 0; s <= nS; s++) {
      const t = s / nS, h = Lf * 0.8 * Math.pow(t, 0.95), y = Lf * (1.15 * t - 1.05 * t * t) + 0.04;
      const c = rad.clone().multiplyScalar(h + 0.05).add(new V(0, y, 0));
      const tan = rad.clone().multiplyScalar(0.8).add(new V(0, 1.15 - 2.1 * t, 0)).normalize();
      const sd = side.clone().applyAxisAngle(tan, roll);
      const nrm = new V().crossVectors(sd, tan).normalize(); if (nrm.y < 0) nrm.negate();
      nrm.lerp(new V(0, 1, 0), 0.5).normalize();
      const w = Wf * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.9)));
      for (const sx of [-0.5, 0.5]) gb.v(c.clone().addScaledVector(sd, sx * w * 2), nrm, sx + 0.5, t, 0.5 + 0.5 * t, 0.25 + 0.6 * t);
    }
    for (let s = 0; s < nS; s++) { const a = base + s * 2; gb.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  return gb.geometry();
}
export function buildFernVariants(foliage) {
  const mat = patchTreeMat(new THREE.MeshLambertMaterial({ map: foliage.fern, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true }), true);
  return [0, 1].map((i) => ({ lods: [{ parts: [{ geo: makeFern(300 + i * 11), mat, cast: false }], dist: 65 }], billboard: null, cap: [3000] }));
}

// ------------------------------------------------------------------ logs & stumps
function makeLog(seed, len, r) {
  const R = mulberry32(seed), wood = new GB(), cap = new GB();
  const pts = [], rad = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new V((t - 0.5) * len, Math.sin(t * 3) * 0.05 + r, (R() - 0.5) * 0.05 + Math.sin(t * 2) * 0.08)); rad.push(r * (1 - 0.25 * t)); }
  tube(wood, pts, rad, 9, { vScale: 1.8 });
  // end caps
  for (const [k, dir] of [[0, -1], [6, 1]]) {
    const c = pts[k], base = cap.pos.length / 3, n = new V(dir, 0, 0);
    cap.v(c, n, 0.5, 0.5, 1, 0);
    for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283; cap.v(new V(c.x, c.y + Math.cos(a) * rad[k], c.z + Math.sin(a) * rad[k]), n, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, 0.85, 0); }
    for (let i = 0; i < 12; i++) { if (dir > 0) cap.idx.push(base, base + 1 + i, base + 2 + i); else cap.idx.push(base, base + 2 + i, base + 1 + i); }
  }
  return [wood.geometry(), cap.geometry()];
}
function makeStump(seed) {
  const R = mulberry32(seed), wood = new GB(), cap = new GB();
  const r = 0.28 + R() * 0.12, h = 0.45 + R() * 0.4, pts = [], rad = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4; pts.push(new V(0, -0.1 + h * t, 0)); rad.push(r * (1 + 0.35 * Math.pow(1 - t, 3))); }
  tube(wood, pts, rad, 10, { vScale: 1.8 });
  const base = cap.pos.length / 3, n = new V(0, 1, 0); cap.v(pts[4], n, 0.5, 0.5, 1, 0);
  for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283; cap.v(new V(Math.cos(a) * r, h - 0.1, Math.sin(a) * r), n, 0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5, 0.9, 0); }
  for (let i = 0; i < 12; i++) cap.idx.push(base, base + 2 + i, base + 1 + i);
  return [wood.geometry(), cap.geometry()];
}
export function buildLogVariants(woodMat) {
  const capMat = new THREE.MeshStandardMaterial({ color: 0xb89a6a, roughness: 0.9, vertexColors: true });
  const defs = [];
  for (const [seed, len, r] of [[5, 5.0, 0.26], [6, 3.6, 0.2], [7, 6.5, 0.32]]) {
    const [w, c] = makeLog(seed, len, r);
    defs.push({ lods: [{ parts: [{ geo: w, mat: woodMat, cast: true }, { geo: c, mat: capMat, cast: true }], dist: 140 }], billboard: null, cap: [300] });
  }
  for (const seed of [8, 9]) {
    const [w, c] = makeStump(seed);
    defs.push({ lods: [{ parts: [{ geo: w, mat: woodMat, cast: true }, { geo: c, mat: capMat, cast: true }], dist: 120 }], billboard: null, cap: [300] });
  }
  return defs;
}
