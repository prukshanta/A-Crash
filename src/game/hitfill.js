// Hit volumes that follow the visible body.
//
// Every creature file lists a handful of hand-placed hit spheres (torso, rump, head ...). They are fine for the big masses, but they leave gaps:
// the neck, the legs, the tail, a dinosaur's feet, the shoulder in front of the torso sphere. A shot that visibly strikes the animal went straight through.
//
// autoFill() takes those authored spheres and the creature's real mesh, looks for the parts of the surface that no sphere covers, and adds small
// spheres there until the whole silhouette is covered. It never changes the authored spheres, so head-shot spheres stay exactly where they were
// and keep their flag. The result is computed once per species, in the creature's own frame (x forward, y up, z to the side, origin on the ground).
//
//   autoFill(geometry, [[x, y, r, isHead?], ...]) -> [[x, y, r, isHead, z], ...]
//
// coverage(geometry, spheres) tells how much of the surface is inside the spheres (used by dev/hit_cover.mjs).

const MAX_SPHERES = 56;

function verts(geo, maxN = 7000) {
  const p = geo.attributes.position, n = p.count, step = Math.max(1, Math.floor(n / maxN)), out = [];
  for (let i = 0; i < n; i += step) out.push(p.getX(i), p.getY(i), p.getZ(i));
  return new Float32Array(out);
}

const inside = (s, x, y, z, tol = 0) => { const dx = x - s[0], dy = y - s[1], dz = z - (s[4] || 0), r = s[2] + tol; return dx * dx + dy * dy + dz * dz <= r * r; };

/** share of the vertices that lie inside at least one sphere */
export function coverage(geo, spheres, tol = 0) {
  const v = verts(geo), n = v.length / 3; let hit = 0;
  for (let i = 0; i < n; i++) { const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2]; if (spheres.some((s) => inside(s, x, y, z, tol))) hit++; }
  return hit / n;
}

export function autoFill(geo, authored) {
  const out = authored.map((h) => [h[0], h[1], h[2], h[3] ? 1 : 0, h[4] || 0]);
  if (!geo || !geo.attributes || !geo.attributes.position) return out;
  const v = verts(geo), n = v.length / 3;
  let top = -1e9, bot = 1e9; for (let i = 0; i < n; i++) { top = Math.max(top, v[i * 3 + 1]); bot = Math.min(bot, v[i * 3 + 1]); }
  const hgt = Math.max(0.3, top - bot), cell = Math.min(0.7, Math.max(0.1, hgt * 0.08));
  for (let iter = 0; iter < 60 && out.length < MAX_SPHERES; iter++) {
    const bins = new Map(); let unc = 0;
    for (let i = 0; i < n; i++) {
      const x = v[i * 3], y = v[i * 3 + 1], z = v[i * 3 + 2];
      if (out.some((s) => inside(s, x, y, z))) continue; unc++;
      const key = Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
      let b = bins.get(key); if (!b) { b = { n: 0, x: 0, y: 0, z: 0, idx: [] }; bins.set(key, b); } b.n++; b.x += x; b.y += y; b.z += z; b.idx.push(i);
    }
    if (unc / n < 0.003) break;
    let best = null; for (const b of bins.values()) if (!best || b.n > best.n) best = b;
    if (!best || best.n < 3) break;
    const cx = best.x / best.n, cy = best.y / best.n, cz = best.z / best.n; let r = cell * 0.6;
    for (const i of best.idx) r = Math.max(r, Math.hypot(v[i * 3] - cx, v[i * 3 + 1] - cy, v[i * 3 + 2] - cz) * 0.95);
    out.push([cx, cy, Math.min(r, cell * 1.7), 0, cz]);
  }
  return out;
}

/** the filled-in hit volume of one species (cached on the species object): { list, y, r } with a bounding sphere centred y above the ground */
export function hitVolume(sp, kind, authored) {
  const c = sp._hv || (sp._hv = {});
  if (c[kind]) return c[kind];
  const list = autoFill(sp.geo, authored || sp.hit || []);
  let cy = 0; for (const s of list) cy += s[1]; cy /= Math.max(1, list.length);
  let r = 0; for (const s of list) r = Math.max(r, Math.hypot(s[0], s[1] - cy, s[4] || 0) + s[2]);
  return (c[kind] = { list, y: cy, r });
}
