// =====================================================================================================================
//  VELOCIRAPTOR  -  everything about this creature lives in this file.
//  A velociraptor: hunts in packs and flanks you.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - scale pattern (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { tooth, claw, toes, hit } from './_dino_kit.js';
import { scales, bands } from './_dino_skin.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const back = variant ? S(142, 74, 36) : S(120, 78, 44), belly = S(214, 196, 160), stripe = S(30, 22, 18);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'claw': return S(40, 34, 28); case 'eye': return S(236, 190, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'tusk': return S(236, 228, 206); case 'nostril': return S(30, 24, 20);
      default: { let c = mix(back, belly, sm(0.1, -0.7, ny)); if (part === 5 && x > 1.2) c = mix(c, S(170, 60, 40), 0.35 * sm(0.4, 0.9, ny)); return c; }
    }
  };
  const B = new Builder(color), HP = [0.78, 1.15, 0];
  B.add(bodyTube([[-0.55, 1.17, 0.85, 0.1], [-0.3, 1.27, 0.78, 0.17], [0.05, 1.32, 0.76, 0.21], [0.4, 1.3, 0.8, 0.19], [0.68, 1.22, 0.92, 0.13]], { seg: 14 }), 'body', 0);
  B.add(tube({ pts: [[-0.5, 1.1, 0], [-1.0, 1.08, 0], [-1.6, 1.05, 0], [-2.2, 1.02, 0], [-2.7, 1.0, 0]], a: [0.14, 0.11, 0.075, 0.045, 0.02], b: [0.11, 0.09, 0.06, 0.035, 0.015], seg: 8, sub: 3, capS: 0.08, capE: 0.03 }), 'body', 7, [-0.5, 1.1, 0], { len: 2.2, flow: Math.PI });
  const NO = { len: 0.8, flow: -0.1 };
  B.add(tube({ pts: [[0.6, 1.2, 0], [0.85, 1.38, 0], [1.05, 1.5, 0], [1.2, 1.5, 0]], a: [0.14, 0.1, 0.085, 0.085], b: [0.1, 0.075, 0.065, 0.07], seg: 10, sub: 3, capS: 0.05 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[1.15, 1.5, 0], [1.4, 1.48, 0], [1.62, 1.43, 0], [1.74, 1.42, 0]], a: [0.1, 0.085, 0.06, 0.04], b: [0.085, 0.07, 0.05, 0.035], e: 2.5, seg: 10, sub: 3, capE: 0.04 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[1.2, 1.38, 0], [1.5, 1.34, 0], [1.72, 1.36, 0]], a: [0.04, 0.03, 0.02], b: [0.07, 0.055, 0.035], seg: 8, sub: 2, capE: 0.03 }), 'body', 5, HP, NO);
  for (const s of [-1, 1]) {
    eyeAt(B, [1.3, 1.55, s * 0.075], 0.026, s, 5, HP, 0.4);
    for (let i = 0; i < 6; i++) tooth(B, 1.42 + i * 0.05, 1.38, s * 0.05, 0.05, 0.01, 5, HP, NO);
    // feathered arms (a few long quills along the forearm) + hands with claws
    B.add(tube({ pts: [[0.5, 1.02, s * 0.17], [0.72, 0.82, s * 0.2], [0.98, 0.78, s * 0.2]], a: [0.05, 0.04, 0.03], seg: 7, sub: 3, capE: 0.02 }), 'body', 0);
    for (let k = 0; k < 3; k++) claw(B, [0.98, 0.78, s * (0.2 + (k - 1) * 0.03)], [1.12, 0.7 - k * 0.02, s * (0.2 + (k - 1) * 0.05)], 0.012, 0, [0, 0, 0], {});
    for (let k = 0; k < 5; k++) B.add(tube({ pts: [[0.55 + k * 0.08, 1.0 - k * 0.03, s * 0.2], [0.2 + k * 0.08, 0.86 - k * 0.03, s * 0.24]], a: [0.012, 0.004], seg: 4, sub: 1, capS: 0 }), 'brush', 0);
  }
  for (const [s, id] of [[1, 1], [-1, 2]]) {
    const z = s * 0.2, st = [[0.05, 1.05, 0.2, 0.12], [0.22, 0.85, 0.16, 0.11], [0.36, 0.64, 0.115, 0.08], [0.16, 0.46, 0.085, 0.065], [-0.04, 0.32, 0.06, 0.05], [0.04, 0.16, 0.055, 0.05], [0.12, 0.05, 0.055, 0.05]];
    const pv = [0.05, 1.05, z], o = { knee: [0.36, 0.64], flow: -Math.PI / 2, bend: 1.0 };
    B.add(legTube(st, z, { seg: 9 }), 'body', id, pv, o);
    toes(B, 0.12, z, id, pv, o, 0.22, 0.032, 0.07, 3, 0.04);
    claw(B, [0.1, 0.1, z - s * 0.05], [0.28, 0.2, z - s * 0.06], 0.026, id, pv, o);                       // raised sickle claw
  }
  return { geo: B.build(), len: 2.6, wid: 0.6, radius: 0.7, height: 1.6, hit: [[0.1, 1.05, 0.5], [1.5, 1.5, 0.3, 1], [-1.2, 1.0, 0.3], [0.1, 0.4, 0.3]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(10.0, 0.7, bands(15.0, 0.6));

export default {
  id: 'raptor',
  build, coat,
  rough: 0.82, bump: 0.008, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'violent', hp: 130, walk: 2.4, run: 14, turn: 6, r: 0.7, detect: 70, aggro: 46, reach: 2.4, dmg: 13, cd: 0.75, lose: 140, stamina: 12, stride: 2.4, ampK: 1.0, snd: 'raptor', name: 'Velociraptor' },
  mass: 1.2,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    { const pack = []; for (let i = 0; i < 5; i++) { const p = S.spot(N.x, N.z, 4, 34, 75, 200); if (!p) continue; const a = S.spawn('raptor', p[0], p[1], i % 2, { x: N.x, z: N.z, r: 60 }); a.flank = (i - 2) * 0.45; pack.push(a); } for (const a of pack) a.pack = pack; }
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in velociraptor above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
    model: {
    file: 'velociraptor.glb',
    fit: 'height',
    size: 0,
    scale: 1.2,
    anim: { attack: 'Roar', alert: 'Roar' },
  },
};
