// Loads the grass model named in custom/grass.js and prepares it for grass.js (makeGrass().useModel).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GRASS } from './grass.js';
import { loadConfigured, bakeParts, setStatus, triCount } from './runtime.js';

const MAX_TRIS = 64;

/** a grass model fitted to height 1 standing on y = 0. Returns { geo, tris, fileLook, mat }; throws a readable Error. */
export function fitGrass(gltf, GRASS) {
    const parts = bakeParts(gltf.scene);
    if (!parts.length) throw new Error('the model has no meshes');
    const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); }
    const sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3()), k = 1 / Math.max(1e-6, sz.y);
    const fileLook = GRASS.look === 'file';
    const gs = parts.map((p) => {
      let g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
      g.translate(-c.x, -box.min.y, -c.z); g.scale(k, k, k);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.color) { const n = g.attributes.position.count, a = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      else if (g.attributes.color.itemSize === 4) { const s = g.attributes.color, a = new Float32Array(s.count * 3); for (let i = 0; i < s.count; i++) { a[i * 3] = s.getX(i); a[i * 3 + 1] = s.getY(i); a[i * 3 + 2] = s.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
      const keep = ['position', 'normal', 'color'].concat(fileLook && p.mat && p.mat.map ? ['uv'] : []);
      for (const n of Object.keys(g.attributes)) if (!keep.includes(n)) g.deleteAttribute(n);
      return g;
    });
    const geo = gs.length > 1 ? mergeGeometries(gs, false) : gs[0];
    if (!geo) throw new Error('could not combine the model\'s meshes');
    const tris = triCount(geo);
    if (tris > MAX_TRIS) throw new Error(`${Math.round(tris)} triangles is too many for grass (the limit is ${MAX_TRIS}) - use a simple tuft or a few crossed blades`);
    const mat = parts[0].mat && !Array.isArray(parts[0].mat) ? parts[0].mat : (Array.isArray(parts[0].mat) ? parts[0].mat[0] : null) || new THREE.MeshStandardMaterial();
    return { geo, tris, fileLook, mat };
}

/** resolves { geo, tris, fileLook, mat } or null (= keep the built-in blade) */
export async function loadCustomGrass() {
  if (!GRASS.file) { setStatus('grass', { state: 'builtin' }); return null; }
  const gltf = await loadConfigured('grass', GRASS.file);
  if (!gltf) return null;
  try {
    const r = fitGrass(gltf, GRASS);
    setStatus('grass', { state: 'using', file: GRASS.file, note: `${Math.round(r.tris)} triangles` });
    return r;
  } catch (e) { setStatus('grass', { state: 'fallback', file: GRASS.file, reason: (e && e.message) || String(e) }); return null; }
}
