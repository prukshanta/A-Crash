// Shared loader / fitter for the "your own model" options (vehicles, birds, rocks, grass).
//
//   one small config file per category in this folder   ->   a block like  { file: 'my-car.glb', facing: '+z', size: 4.2 ... }
//   the .glb goes in  public/models/   (the same folder the creature models use)
//
// A file that is missing, corrupt, empty or takes too long never breaks the game: the built-in model simply stays, and the reason is written to
// the browser console and to  STATUS  (the Models Lab at /models shows it too).
import * as THREE from 'three';
import { loadFile, modelUrl, makeTemplate, instantiate, MODEL_DEFAULTS } from '../creatures/model_runtime.js';

export { MODEL_DEFAULTS, makeTemplate, instantiate, modelUrl, loadFile };
/** id -> { state: 'builtin' | 'loading' | 'using' | 'fallback', file, reason }   e.g. STATUS['vehicle.car'] */
export const STATUS = {};
export function setStatus(id, s) {
  STATUS[id] = { ...(STATUS[id] || {}), ...s };
  if (typeof console !== 'undefined') {
    if (s.state === 'fallback') console.warn(`[custom model] ${id}: ${s.reason} - the built-in model is used instead`);
    else if (s.state === 'using') console.info(`[custom model] ${id}: using ${s.file || 'build()'}${s.note ? ' (' + s.note + ')' : ''}`);
  }
}

/** ground / texture files live in  public/textures/  (next to the models folder) */
export function textureUrl(file) {
  if (/^(https?:|blob:|data:|\/)/i.test(file)) return file;
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return new URL('textures/' + file, base).href;
}
/** load an image file; resolves an HTMLImageElement or rejects with a readable reason (never hangs: `ms` limit) */
export function loadImage(url, ms = 15000) {
  return new Promise((res, rej) => {
    const im = new Image(), t = setTimeout(() => rej(new Error('took longer than ' + ms / 1000 + ' s to load')), ms);
    im.crossOrigin = 'anonymous';
    im.onload = () => { clearTimeout(t); im.naturalWidth > 0 ? res(im) : rej(new Error('the image is empty')); };
    im.onerror = () => { clearTimeout(t); rej(new Error('could not load ' + url + ' (missing or not an image)')); };
    im.src = url;
  });
}
/** triangle count of a geometry */
export const triCount = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

/** the file a config block asks for (variant i picks files[i % length]), or null for "use the built-in" */
export const pickFile = (cfg, i = 0) => (cfg && (cfg.files && cfg.files.length ? cfg.files[i % cfg.files.length] : cfg.file)) || null;

/** load a config's file (timeout = ms to wait at most, 0 = no limit: things that swap in later, like vehicles, just wait). Resolves a gltf, or null (reason logged + stored in STATUS). */
export async function loadConfigured(id, file, timeout = 0) {
  if (!file) { setStatus(id, { state: 'builtin' }); return null; }
  setStatus(id, { state: 'loading', file });
  let timer;
  try {
    const p = loadFile(modelUrl(file));
    if (!timeout) return await p;
    return await Promise.race([p, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error('took longer than ' + timeout / 1000 + ' s to load')), timeout); })]);
  } catch (e) { setStatus(id, { state: 'fallback', file, reason: (e && e.message) || String(e) }); return null; } finally { clearTimeout(timer); }
}

/** a fitted, ready-to-add copy of a loaded model: origin between the wheels / feet on y = 0, facing +x, sized by cfg.fit / cfg.size */
export function fitModel(gltf, cfg, target) {
  const tpl = makeTemplate(gltf, { ...MODEL_DEFAULTS, ...cfg, anim: {}, offset: cfg.offset || [0, 0, 0] }, target);
  return { tpl, body: instantiate(tpl) };
}

/** every mesh of a fitted model baked into the root's own space: [{ geo, mat, name }]  (for InstancedMesh use: birds, rocks, grass) */
export function bakeParts(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), parts = [], m = new THREE.Matrix4();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry.clone(); g.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); parts.push({ geo: g, mat: o.material, name: o.name });
  });
  return parts;
}

/** wheel detection for a vehicle model: the top-most nodes whose name contains wheel / tyre / tire, matched to the vehicle's own wheels by position.
 *  wheelPos = [{x, z}] in the model's frame (+x forward, +z right). Returns [{ node, c: Vector3 }] in the order of wheelPos, or null if they do not match up. */
export function findWheels(root, wheelPos, pattern = /wheel|tyre|tire/i) {
  root.updateMatrixWorld(true);
  let found = [];
  const walk = (o) => { for (const ch of o.children) { if (pattern.test(ch.name || '')) found.push(ch); else walk(ch); } };
  walk(root);
  if (found.length !== wheelPos.length) {            // a group called "Wheels" holding all of them: use its children instead
    const ex = []; for (const n of found) { if (n.children.length >= 2 && n.children.every((c) => !c.isLight)) ex.push(...n.children); else ex.push(n); }
    if (ex.length === wheelPos.length) found = ex;
  }
  if (found.length !== wheelPos.length) return null;
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), cen = found.map((n) => new THREE.Box3().setFromObject(n).getCenter(new THREE.Vector3()).applyMatrix4(inv));
  const used = new Set(), out = [];
  for (const wp of wheelPos) {                       // nearest unused node to each of the vehicle's wheel positions
    let best = -1, bd = 1e9; cen.forEach((c, i) => { if (used.has(i)) return; const d = Math.hypot(c.x - wp.x, c.z - wp.z); if (d < bd) { bd = d; best = i; } });
    used.add(best); out.push({ node: found[best], c: cen[best].clone() });
  }
  return out;
}

/** small helpers for build-your-own models (vehicles): everything is plain three.js, these just save typing */
export const kit = {
  THREE,
  mat: (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.15, ...o }),
  /** a box w x h x d centred at (x, y, z) */
  box(w, h, d, x, y, z, material) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; },
  /** a cylinder (radius r, length len) centred at (x, y, z); axis 'z' = a wheel seen from the side, 'y' = a post, 'x' = a barrel along the car */
  cyl(r, len, x, y, z, material, axis = 'y', seg = 20) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), material); m.position.set(x, y, z);
    if (axis === 'z') m.rotation.x = Math.PI / 2; else if (axis === 'x') m.rotation.z = Math.PI / 2; m.castShadow = m.receiveShadow = true; return m;
  },
  /** a group named like a wheel, centred on the wheel: add the tyre and rim to it. Names the game recognises: wheel_fl wheel_fr wheel_rl wheel_rr (bike: wheel_f wheel_r) */
  wheel(name, r, w, x, y, z, tyreMat, rimMat) {
    const g = new THREE.Group(); g.name = name; g.position.set(x, y, z);
    g.add(kit.cyl(r, w, 0, 0, 0, tyreMat, 'z', 24), kit.cyl(r * 0.55, w * 1.04, 0, 0, 0, rimMat, 'z', 16)); return g;
  },
};
