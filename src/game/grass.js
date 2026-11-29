// GPU-driven grass & flowers: blades are hashed into a wrap-around tile that follows the player,
// heights/densities come from the heightmap + control textures (no CPU per-blade work at all).
import * as THREE from 'three';
import { mulberry32 } from './noise.js';
import { U, GLSL_NOISE, GLSL_WORLD, COMMON_V, addShared, replaceChunk } from './shaderlib.js';
import { GRASS } from './custom/grass.js';

function bladeGeometry(n, seedKind) {
  const g = new THREE.InstancedBufferGeometry();
  // 2 segments, tapered: 5 vertices
  const pos = [], idx = [];
  for (let s = 0; s < 2; s++) { const t = s / 2; pos.push(-0.5 * (1 - t * 0.6), t, 0, 0.5 * (1 - t * 0.6), t, 0); }
  pos.push(0, 1, 0);
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const R = mulberry32(seedKind), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = R(); a[i * 4 + 1] = R(); a[i * 4 + 2] = R(); a[i * 4 + 3] = R(); }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}
function flowerGeometry(n) {
  const g = new THREE.InstancedBufferGeometry();
  const pos = [], part = [], idx = [];
  // stem: 2 quads
  for (let s = 0; s <= 2; s++) { const t = s / 2; pos.push(-1, t, 0, 1, t, 0); part.push(0, 0); }
  idx.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4);
  // head: 7 petals as triangles around centre
  const c = pos.length / 3; pos.push(0, 1, 0); part.push(2);
  const np = 7;
  for (let i = 0; i < np; i++) { const a = i / np * 6.283; pos.push(Math.cos(a), 1, Math.sin(a)); part.push(1); }
  for (let i = 0; i < np; i++) { const a = c + 1 + i, b = c + 1 + (i + 1) % np; idx.push(c, a, b); idx.push(c, b, a); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(idx);
  const R = mulberry32(991), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = R(); a[i * 4 + 1] = R(); a[i * 4 + 2] = R(); a[i * 4 + 3] = R(); }
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  return g;
}

const COMMON_VS = /* glsl */`
attribute vec4 aSeed;
uniform float uTile, uRadius, uBladeH, uBladeW, uDensity, uDensK, uModelW;
uniform vec3 uGDk, uGLt, uGDry;
uniform sampler2D uCtrl; uniform sampler2D uMacro;
${GLSL_NOISE}
${GLSL_WORLD}
varying vec3 vBladeCol;
`;
const BLADE_VS = /* glsl */`
  vec2 bsd = aSeed.xy * uTile;
  vec2 pc = uPlayer.xz;
  vec2 wp = bsd + floor((pc - bsd) / uTile + 0.5) * uTile;
  float dist = length(wp - pc);
  float h0 = groundHeight(wp);
  vec4 ctrl = texture2D(uCtrl, ((wp + uWorld.x) / uWorld.y + 0.5) / uWorld.z);
  vec4 mac = texture2D(uMacro, wp * 0.0017);
  float dens = ctrl.g * uDensity * uDensK * mix(1.0, 0.7, ctrl.r);
  float keep = step(aSeed.z, dens);
  float fade = 1.0 - smoothstep(uRadius * 0.72, uRadius, dist);
  float sc = keep * fade;
  float tH = position.y;
  float rnd2 = fract(aSeed.w * 37.13), rnd3 = fract(aSeed.w * 91.7);
  float hgt = uBladeH * (0.5 + 1.1 * aSeed.w) * (0.65 + 0.7 * mac.g) * (1.0 + 0.5 * smoothstep(0.5, 0.9, mac.r));
  float ang = rnd2 * 6.2831;
  vec2 dir = vec2(cos(ang), sin(ang));
  vec3 side = vec3(-dir.y, 0.0, dir.x);
#ifdef GRASS_MODEL
  float wid = hgt * uModelW;
  vec3 bpos = vec3(wp.x, h0, wp.y) + side * position.x * wid + vec3(dir.x, 0.0, dir.y) * position.z * wid;
#else
  float wid = uBladeW * (0.8 + 0.5 * rnd3) * (1.0 + 0.8 * smoothstep(uRadius * 0.4, uRadius, dist));
  vec3 bpos = vec3(wp.x, h0, wp.y) + side * position.x * wid;
#endif
  float lean = 0.2 + 0.55 * rnd3;
  bpos.xz += dir * lean * tH * tH * hgt;
  bpos.y += tH * hgt * (1.0 - 0.22 * lean * tH);
  // wind
  float wph = dot(wp, uWind.xy) * 0.17 + uTime * (1.1 + uWind.z * 1.3);
  float wv = (sin(wph) * 0.5 + 0.5) + sin(wph * 2.3 + wp.x * 0.4) * 0.28;
  bpos.xz += uWind.xy * wv * (0.05 + 0.22 * uWind.z) * tH * tH * hgt * 1.6;
  bpos.xz += vec2(-uWind.y, uWind.x) * sin(uTime * 2.1 + wp.x * 1.3 + wp.y) * 0.03 * tH * hgt * uWind.z;
  // trampling
  vec2 pd = wp - pc; float pl = length(pd);
  float push = (1.0 - smoothstep(0.0, 1.0, pl)) * (1.0 - smoothstep(1.2, 3.2, uPlayer.y - h0));
  bpos.xz += pd / (pl + 0.02) * push * tH * hgt * 0.9; bpos.y -= push * tH * hgt * 0.3;
  bpos = mix(vec3(wp.x, h0 - 0.5, wp.y), bpos, sc);
  // colour
  vec3 bc = mix(uGDk, uGLt, pow(tH, 0.75)) * (0.7 + 0.6 * rnd3);
  bc = mix(bc, uGDry * (0.5 + 0.7 * tH), smoothstep(0.5, 0.78, mac.a) * 0.65);
  bc *= 1.0 - 0.35 * ctrl.r;
#ifdef GRASS_FILE
  bc = color * (0.85 + 0.3 * rnd3) * (1.0 - 0.35 * ctrl.r);
#endif
  vBladeCol = bc; vColor = vec4(bc, 1.0);
  vec3 objectNormal = normalize(vec3(0.0, 1.0, 0.0) + side * position.x * 0.45 + vec3(dir.x, 0.0, dir.y) * 0.22);
`;

function patchGrass(mat, layer, shared) {
  mat.onBeforeCompile = (shader) => {
    addShared(shader, { uTile: { value: layer.tile }, uRadius: { value: layer.radius }, uBladeH: { value: layer.h }, uBladeW: { value: layer.w }, uDensity: shared.uDensity, uMacro: shared.uMacro, uDensK: shared.uDensK, uModelW: shared.uModelW, uGDk: shared.uGDk, uGLt: shared.uGLt, uGDry: shared.uGDry });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON_V + COMMON_VS);
    shader.vertexShader = replaceChunk(shader.vertexShader, 'beginnormal_vertex', BLADE_VS);
    shader.vertexShader = replaceChunk(shader.vertexShader, 'begin_vertex', 'vec3 transformed = bpos;');
    shader.vertexShader = replaceChunk(shader.vertexShader, 'color_vertex', '');
    shader.vertexShader = shader.vertexShader.replace('varying vec3 vBladeCol;', 'varying vec3 vBladeCol;');
    let fs = shader.fragmentShader;
    fs = replaceChunk(fs, 'normal_fragment_begin', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
    fs = fs.replace('#include <common>', '#include <common>\nuniform vec3 uSunViewDir; uniform vec3 uLightCol;');
    fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float trl = clamp(-dot(normalize(vViewPosition), uSunViewDir), 0.0, 1.0); totalEmissiveRadiance += diffuseColor.rgb * uLightCol * pow(trl, 2.5) * 0.28; }`);
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => 'grass-' + layer.name + (mat.defines && mat.defines.GRASS_MODEL ? '-model' + (mat.defines.GRASS_FILE ? 'f' : '') : '');
  return mat;
}

function patchFlower(mat, layer, shared) {
  mat.onBeforeCompile = (shader) => {
    addShared(shader, { uTile: { value: layer.tile }, uRadius: { value: layer.radius }, uBladeH: { value: layer.h }, uBladeW: { value: layer.w }, uDensity: shared.uDensity, uMacro: shared.uMacro, uDensK: { value: 1 }, uModelW: { value: 1 }, uGDk: shared.uGDk, uGLt: shared.uGLt, uGDry: shared.uGDry });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON_V + COMMON_VS + 'attribute float aPart;\n');
    const FL = /* glsl */`
  vec2 bsd = aSeed.xy * uTile;
  vec2 pc = uPlayer.xz;
  vec2 wp = bsd + floor((pc - bsd) / uTile + 0.5) * uTile;
  float dist = length(wp - pc);
  float h0 = groundHeight(wp);
  vec4 ctrl = texture2D(uCtrl, ((wp + uWorld.x) / uWorld.y + 0.5) / uWorld.z);
  float keep = step(aSeed.z, ctrl.a * uDensity);
  float sc = keep * (1.0 - smoothstep(uRadius * 0.7, uRadius, dist));
  float hgt = uBladeH * (0.7 + 0.7 * aSeed.w);
  float tH = position.y;
  float lean = (fract(aSeed.w * 91.7) - 0.5) * 0.25;
  float wph = dot(wp, uWind.xy) * 0.17 + uTime * (1.1 + uWind.z * 1.3);
  vec2 sway = uWind.xy * ((sin(wph) * 0.5 + 0.5) * (0.04 + 0.12 * uWind.z)) * hgt + vec2(lean) * hgt;
  vec3 top = vec3(wp.x, h0 + hgt, wp.y) + vec3(sway.x, 0.0, sway.y);
  vec3 stem = vec3(wp.x, h0, wp.y) + vec3(sway.x, 0.0, sway.y) * tH * tH + vec3(0.0, tH * hgt, 0.0);
  float headR = 0.032 + 0.02 * fract(aSeed.w * 53.1);
  vec3 bpos = (aPart < 0.5) ? stem + vec3(position.x * 0.004, 0.0, 0.0) : top + vec3(position.x, 0.0, position.z) * headR * ((aPart > 1.5) ? 0.0 : 1.0);
  bpos.y += (aPart > 0.5) ? position.x * 0.3 * headR : 0.0;
  bpos = mix(vec3(wp.x, h0 - 0.5, wp.y), bpos, sc);
  float pick = fract(aSeed.w * 7.31 + aSeed.x * 3.7);
  vec3 pc0 = pick < 0.28 ? vec3(0.82, 0.8, 0.72) : pick < 0.5 ? vec3(0.85, 0.55, 0.03) : pick < 0.68 ? vec3(0.35, 0.14, 0.6) : pick < 0.82 ? vec3(0.8, 0.22, 0.38) : pick < 0.93 ? vec3(0.18, 0.28, 0.85) : vec3(0.75, 0.07, 0.05);
  vBladeCol = (aPart < 0.5) ? vec3(0.02, 0.07, 0.01) : (aPart > 1.5) ? vec3(0.8, 0.5, 0.02) : pc0 * 0.9; vColor = vec4(vBladeCol, 1.0);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0);
`;
    shader.vertexShader = replaceChunk(shader.vertexShader, 'beginnormal_vertex', FL);
    shader.vertexShader = replaceChunk(shader.vertexShader, 'begin_vertex', 'vec3 transformed = bpos;');
    shader.vertexShader = replaceChunk(shader.vertexShader, 'color_vertex', '');
    shader.fragmentShader = replaceChunk(shader.fragmentShader, 'normal_fragment_begin', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''));
  };
  mat.customProgramCacheKey = () => 'flower-' + layer.name;
  return mat;
}

const BUILTIN_COL = { root: [0.022, 0.06, 0.010], tip: [0.17, 0.32, 0.055], dry: [0.26, 0.23, 0.07] };   // linear colours (custom/grass.js shows them as sRGB hex)
const pickCol = (hex, def) => (hex == null ? new THREE.Vector3(...def) : (() => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r, c.g, c.b); })());

export function makeGrass(scene, macro, q) {
  const C = GRASS.colors || {}, hk = Math.max(0.1, +GRASS.height || 1), wk = Math.max(0.1, +GRASS.width || 1);
  const shared = { uDensity: { value: 1 }, uMacro: { value: macro }, uDensK: { value: Math.max(0, GRASS.density == null ? 1 : +GRASS.density) }, uModelW: { value: wk },
    uGDk: { value: pickCol(C.root, BUILTIN_COL.root) }, uGLt: { value: pickCol(C.tip, BUILTIN_COL.tip) }, uGDry: { value: pickCol(C.dry, BUILTIN_COL.dry) } };
  const group = new THREE.Group(); scene.add(group);
  const layers = [
    { name: 'near', tile: 36, radius: 16, h: 0.30 * hk, w: 0.052 * wk, n: q.grassNear },
    { name: 'mid', tile: 110, radius: 50, h: 0.36 * hk, w: 0.105 * wk, n: q.grassMid },
  ].filter((l) => l.n > 0);
  const meshes = [];
  for (const l of layers) {
    const mat = patchGrass(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), l, shared);
    const m = new THREE.Mesh(bladeGeometry(l.n, 17 + l.n), mat); m.userData.layer = l;
    m.frustumCulled = false; m.receiveShadow = true; m.castShadow = false; group.add(m); meshes.push(m);
  }
  if (q.flowers > 0) {
    const l = { name: 'flowers', tile: 90, radius: 42, h: 0.34, w: 1, n: q.flowers };
    const mat = patchFlower(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), l, shared);
    const m = new THREE.Mesh(flowerGeometry(l.n), mat); m.frustumCulled = false; m.receiveShadow = true; group.add(m); meshes.push(m);
  }
  /** swap the blade for a custom model ({ geo, tris, fileLook, mat }) - see custom/grass_runtime.js */
  function useModel(c) {
    const lm = meshes.filter((m) => m.userData.layer);
    for (const m of lm) {
      const l = m.userData.layer, n = Math.min(l.n, Math.max(3000, Math.floor(l.n * 3 * 1.2 / Math.max(1, c.tris))));
      const g = new THREE.InstancedBufferGeometry();
      for (const k of Object.keys(c.geo.attributes)) g.setAttribute(k, c.geo.attributes[k]);
      g.setIndex(c.geo.index);
      const R = mulberry32(17 + l.n), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R();
      g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
      mat.defines = { GRASS_MODEL: 1 }; if (c.fileLook) { mat.defines.GRASS_FILE = 1; mat.map = c.mat.map || null; mat.color.copy(c.mat.color || new THREE.Color(1, 1, 1)); }
      if (c.mat.alphaTest > 0 || c.mat.transparent) mat.alphaTest = c.mat.alphaTest > 0 ? c.mat.alphaTest : 0.5;
      patchGrass(mat, l, shared);
      const old = m.geometry, oldMat = m.material; m.geometry = g; m.material = mat; old.dispose(); oldMat.dispose();
      l.n = n;
    }
  }
  return { group, meshes, shared, useModel };
}
