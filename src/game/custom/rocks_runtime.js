// Turns the files named in custom/rocks.js into LODField variants (same shape as props.js buildRockVariants returns).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROCKS } from './rocks.js';
import { loadConfigured, bakeParts, setStatus, triCount } from './runtime.js';

const MAX_TRIS = 12000;

/** one rock model fitted to the game's rock frame (centred, widest side = cfg.size, on the ground). Returns { parts: [{ geo, mat }], tris }; throws a readable Error. */
export function fitRock(gltf, cfg, rockMat) {
  const ROCKS = cfg;
  const parts = bakeParts(gltf.scene);
  if (!parts.length) throw new Error('the model has no meshes');
  const box = new THREE.Box3();
  for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
  const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const wide = Math.max(sz.x, sz.z) || sz.y || 1, k = (ROCKS.size || 2) / wide, fl = Math.min(2, Math.max(0.2, ROCKS.flatten || 1));
  const lift = -box.min.y * k * fl - (ROCKS.sink == null ? 0.12 : Math.min(0.5, Math.max(0, ROCKS.sink))) * sz.y * k * fl;
  let tris = 0;
  for (const p of parts) {
    p.geo.translate(-c.x, 0, -c.z); p.geo.scale(k, k * fl, k); p.geo.translate(0, lift, 0);
    if (!p.geo.attributes.normal) p.geo.computeVertexNormals();
    p.geo.computeBoundingBox(); p.geo.computeBoundingSphere(); tris += triCount(p.geo);
  }
  if (tris > MAX_TRIS) throw new Error(`${Math.round(tris)} triangles is too many for a rock (the limit is ${MAX_TRIS}) - reduce it in Blender / gltf-transform`);
  let outParts;
  if (ROCKS.look === 'file') outParts = parts.map((p) => ({ geo: p.geo, mat: p.mat }));
  else {                                                             // the game's stone texture over your shape: position + normal + a little shading from height
    const hh = Math.max(1e-3, sz.y * k * fl), y0 = -lift;
    const gs = parts.map((p) => {
      let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      const pos = g.attributes.position, col = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) { const t = Math.min(1, Math.max(0, (pos.getY(i) + y0) / hh)), a = 0.62 + 0.38 * t; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = a; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
    });
    const g = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
    if (!g) throw new Error('could not combine the model\'s meshes');
    outParts = [{ geo: g, mat: rockMat }];
  }
  return { parts: outParts, tris };
}

/** resolves 5 variant defs (the world picks a variant 0..4 per rock), or null = keep the built-in rocks */
export async function loadCustomRocks(rockMat) {
  const files = (ROCKS.files && ROCKS.files.length ? ROCKS.files : ROCKS.file ? [ROCKS.file] : []).slice(0, 5);
  if (!files.length) { setStatus('rocks', { state: 'builtin' }); return null; }
  const shapes = [];
  for (const f of files) {
    const gltf = await loadConfigured('rocks', f);
    if (!gltf) return null;                                              // the reason is already logged and shown in STATUS
    try {
      const r = fitRock(gltf, ROCKS, rockMat);
      shapes.push(r);
    } catch (e) { setStatus('rocks', { state: 'fallback', file: f, reason: (e && e.message) || String(e) }); return null; }
  }
  const defs = [];
  for (let v = 0; v < 5; v++) {
    const s = shapes[v % shapes.length], t = Math.max(1, s.tris);
    defs.push({
      lods: [
        { parts: s.parts.map((p) => ({ geo: p.geo, mat: p.mat, cast: true })), dist: 120 },
        { parts: s.parts.map((p) => ({ geo: p.geo, mat: p.mat, cast: false })), dist: 650 },
      ],
      billboard: null, cap: [Math.max(40, Math.min(400, Math.floor(150000 / t))), Math.max(60, Math.min(3000, Math.floor(250000 / t)))],
    });
  }
  setStatus('rocks', { state: 'using', file: files.join(', '), note: `${shapes.map((s) => Math.round(s.tris)).join(' / ')} triangles` });
  return defs;
}
