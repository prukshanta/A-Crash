// Story layout planner. Instead of scattering landmarks at random, the sites are placed as a chain: each site is a short walk
// from the one before it, and no other site, lake or volcano sits on any leg of the route. Pure functions (no world mutation), so
// the plan can be tested on its own.

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** true when c lies in the visual cone of the walk a -> b (or just beyond b): it would read as "another place on the way" */
export function inCone(c, a, b, deg) {
  const vx = b.x - a.x, vz = b.z - a.z, wx = c.x - a.x, wz = c.z - a.z, d1 = Math.hypot(vx, vz), d2 = Math.hypot(wx, wz);
  if (d2 < d1 * 0.4 || d2 > d1 + 240 || d1 < 1) return false;
  return (vx * wx + vz * wz) / (d1 * d2) > Math.cos(deg * Math.PI / 180);
}
/** distance from point p to segment a-b */
export function segDist(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

/** grid of candidate points that pass test(x, z, h) -> truthy (may return an object of extra fields) */
export function gridCands(ctx, cx, cz, rad, step, test) {
  const out = [];
  for (let z = cz - rad; z <= cz + rad; z += step) for (let x = cx - rad; x <= cx + rad; x += step) {
    if (Math.hypot(x - cx, z - cz) > rad) continue;
    const h = ctx.sampleH(x, z), r = test(x, z, h);
    if (r) out.push({ x, z, h, ...(r === true ? {} : r) });
  }
  return out;
}

/**
 * spec: {
 *   sites: [{ id, cls (key of cands, or fn(placed) -> array), R, parent, win:[min,max], near:[[id,[min,max]]], noLeg }],
 *   legs: extra legs [[idA, idB], ...] (each site's parent leg is added automatically),
 *   avoid: [{x,z,r}] static obstacles (volcano ...),
 *   sep: min distance between any two sites (centre to centre) on top of R sums
 * }
 */
export function planChain(ctx, cands, spec, rng, attempts = 600) {
  const sites = spec.sites, byId = Object.fromEntries(sites.map((s) => [s.id, s]));
  let best = null; const stats = { tried: 0, ok: 0, fail: {} };
  for (let pass = 0; pass < 4 && !best; pass++) {
    const wm = 1 + pass * 0.3, gapM = 1 - pass * 0.12;
    const clearOf = (id) => (byId[id].corr != null ? byId[id].corr : byId[id].R) + 26 * gapM;
    const coneOn = (a, b) => !spec.coneLegs || spec.coneLegs.includes(a + '>' + b);
    const cone = Math.max(6, (spec.cone != null ? spec.cone : 0) * (1 - pass * 0.3));
    for (let at = 0; at < attempts; at++) {
      stats.tried++;
      const placed = {}, legs = [];
      let ok = true;
      for (const s of sites) {
        const list = typeof s.cls === 'function' ? s.cls(placed) : cands[s.cls];
        if (!list || !list.length) { ok = false; stats.fail[s.id + ':empty'] = (stats.fail[s.id + ':empty'] || 0) + 1; break; }
        const par = s.parent ? placed[s.parent] : null;
        let pick = null, newLegs = null;
        for (let tr = 0; tr < 120 && !pick; tr++) {
          const c = list[(rng() * list.length) | 0];
          if (par && s.win) { const d = dist(c, par); if (d < s.win[0] / wm || d > s.win[1] * wm) continue; }
          let bad = false;
          for (const [id, w] of s.near || []) { const o = placed[id]; if (!o) continue; const d = dist(c, o); if (d < w[0] / wm || d > w[1] * wm) { bad = true; break; } }
          if (bad) continue;
          for (const id in placed) {
            const o = placed[id], os = byId[id];
            if ((s.free && s.free.includes(id)) || (os.free && os.free.includes(s.id))) continue;
            if (dist(c, o) < (s.R + os.R) * 0.8 + (spec.sep || 40) * gapM) { bad = true; break; }
          }
          if (bad) continue;
          for (const v of spec.avoid || []) if (dist(c, v) < v.r + s.R * 0.6 + 10) { bad = true; break; }
          if (bad) continue;
          // the legs this site closes: from its parent, and any extra leg whose other end is already placed
          const nl = [];
          if (par && !s.noLeg) nl.push([s.parent, s.id]);
          for (const [a, b] of spec.legs || []) { if (a === s.id && placed[b]) nl.push([a, b]); else if (b === s.id && placed[a]) nl.push([a, b]); }
          const P = (id) => (id === s.id ? c : placed[id]);
          for (const [a, b] of nl) {
            const A = P(a), B = P(b);
            for (const id in placed) { if (id === a || id === b) continue; if (segDist(placed[id], A, B) < clearOf(id) || (cone > 6 && coneOn(a, b) && inCone(placed[id], A, B, cone))) { bad = true; break; } }
            if (bad) break;
            for (const v of spec.avoid || []) if (segDist(v, A, B) < v.r * 0.85) { bad = true; break; }
            if (bad) break;
            const len = dist(A, B), n = Math.max(2, Math.round(len / 12));
            for (let k = 1; k < n; k++) { const t = k / n, h = ctx.sampleH(A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t); if (h < 1.2) { bad = true; break; } }
            if (bad) break;
          }
          if (bad) continue;
          // and no earlier leg may run over this site
          for (const [a, b] of legs) { if (segDist(c, placed[a], placed[b]) < clearOf(s.id) || (cone > 6 && coneOn(a, b) && inCone(c, placed[a], placed[b], cone))) { bad = true; break; } }
          if (bad) continue;
          pick = c; newLegs = nl;
        }
        if (!pick) { ok = false; stats.fail[s.id] = (stats.fail[s.id] || 0) + 1; break; }
        placed[s.id] = { ...pick, id: s.id, R: s.R };
        for (const l of newLegs) legs.push(l);
      }
      if (!ok) continue;
      let score = 0;
      for (const [a, b] of legs) {
        const A = placed[a], B = placed[b], len = dist(A, B); score += len;
        const n = Math.max(2, Math.round(len / 12)); let prev = A.h, up = 0;
        for (let k = 1; k <= n; k++) { const t = k / n, h = ctx.sampleH(A.x + (B.x - A.x) * t, A.z + (B.z - A.z) * t); if (h > prev) up += h - prev; prev = h; }
        score += up * 1.1;
      }
      stats.ok++;
      if (!best || score < best.score) best = { placed, score, pass, legs };
    }
  }
  planChain.last = stats;
  if (best) best.stats = stats;
  return best;
}

/** the K most suitable points: ok() is the hard filter, cost() ranks the rest (lower is better) */
export function bestCands(ctx, cx, cz, rad, step, ok, cost, K = 160) {
  const all = gridCands(ctx, cx, cz, rad, step, (x, z, h) => (ok(x, z, h) ? { c: cost(x, z, h) } : false));
  all.sort((a, b) => a.c - b.c);
  return all.slice(0, K);
}
