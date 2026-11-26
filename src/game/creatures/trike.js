// =====================================================================================================================
//  TRICERATOPS  -  everything about this creature lives in this file.
//  A triceratops: peaceful until hurt, then charges.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - scale pattern (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { n2, claw, hit } from './_dino_kit.js';
import { scales, bands } from './_dino_skin.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const hide = variant ? S(122, 98, 66) : S(110, 112, 78), belly = S(196, 180, 140), frill = variant ? S(176, 90, 62) : S(150, 96, 70);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'horn': return S(224, 214, 184); case 'claw': case 'nail': return S(56, 50, 44); case 'eye': return S(180, 120, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'nose': return S(150, 130, 100);
      default: { let c = mix(hide, belly, sm(0.1, -0.7, ny)); if (tag === 'frill') c = mix(frill, S(210, 160, 80), 0.5 * n2(x * 3, z * 3, 3)); return c; }
    }
  };
  const B = new Builder(color), HP = [2.5, 2.2, 0];
  B.add(bodyTube([[-2.6, 2.1, 1.1, 0.34], [-2.0, 2.4, 1.0, 0.7], [-0.9, 2.55, 0.95, 0.98], [0.5, 2.5, 0.95, 1.05], [1.7, 2.45, 1.05, 0.95], [2.5, 2.3, 1.25, 0.7]], { seg: 20 }), 'body', 0);
  B.add(tube({ pts: [[-2.4, 1.9, 0], [-3.4, 1.7, 0], [-4.4, 1.35, 0], [-5.2, 1.0, 0]], a: [0.5, 0.36, 0.2, 0.05], b: [0.36, 0.26, 0.14, 0.04], seg: 10, sub: 3, capS: 0.08, capE: 0.05 }), 'body', 7, [-2.4, 1.9, 0], { len: 3, flow: Math.PI });
  const NO = { len: 2.2, flow: -0.1 };
  B.add(tube({ pts: [[2.3, 2.1, 0], [2.8, 2.05, 0], [3.3, 1.95, 0]], a: [0.55, 0.5, 0.5], b: [0.5, 0.46, 0.44], seg: 12, sub: 3, capS: 0.1 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[3.1, 2.0, 0], [3.7, 1.95, 0], [4.3, 1.78, 0], [4.75, 1.62, 0]], a: [0.48, 0.44, 0.36, 0.2], b: [0.4, 0.36, 0.28, 0.14], e: 2.4, seg: 14, sub: 3, capE: 0.1 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[4.4, 1.66, 0], [4.85, 1.52, 0], [5.1, 1.4, 0]], a: [0.14, 0.12, 0.07], b: [0.17, 0.14, 0.08], seg: 8, sub: 2, capE: 0.05 }), 'nose', 5, HP, NO);
  // frill: a large bony shield rising from the back of the skull, with a scalloped rim of epoccipital spikes
  { const R = 0.45, ux = -Math.sin(R), uy = Math.cos(R), c = [2.78, 2.95];
    B.add(blob([c[0], c[1], 0], [0.1, 1.05, 1.3], R, 18, 12), 'frill', 5, HP, NO);
    B.add(tube({ pts: [[3.1, 2.15, 0], [2.95, 2.5, 0], [2.85, 2.9, 0]], a: [0.3, 0.3, 0.3], b: [0.52, 0.6, 0.7], e: 2.4, seg: 12, sub: 3, capS: 0.1 }), 'frill', 5, HP, NO);
    for (let i = 0; i < 13; i++) { const a = -1.35 + i * 0.225, zz = Math.sin(a) * 1.3, yy = Math.cos(a) * 1.05, x = c[0] + ux * yy, y = c[1] + uy * yy;
      B.add(tube({ pts: [[x + 0.02, y - 0.03, zz], [x + ux * 0.14 - 0.01, y + uy * 0.14, zz * 1.04]], a: [0.09, 0.015], b: [0.07, 0.015], seg: 5, sub: 1, capS: 0.03 }), 'horn', 5, HP, NO); } }
  for (const s of [-1, 1]) {
    B.add(tube({ pts: [[3.85, 2.2, s * 0.38], [4.3, 2.55, s * 0.45], [4.75, 2.95, s * 0.46]], a: [0.1, 0.07, 0.015], seg: 7, sub: 3, capS: 0.05 }), 'horn', 5, HP, NO);     // brow horn (long)
    B.add(tube({ pts: [[3.8, 2.12, s * 0.4], [4.3, 2.5, s * 0.5], [4.85, 3.0, s * 0.5]], a: [0.14, 0.1, 0.02], seg: 7, sub: 3, capS: 0.06 }), 'horn', 5, HP, NO);
    eyeAt(B, [3.75, 2.22, s * 0.45], 0.06, s, 5, HP, 0.3);
  }
  B.add(tube({ pts: [[4.55, 1.75, 0], [4.65, 2.0, 0], [4.7, 2.2, 0]], a: [0.11, 0.07, 0.015], seg: 7, sub: 2, capS: 0.05 }), 'horn', 5, HP, NO);     // nose horn
  for (const [x0, s, id] of [[1.7, 1, 1], [1.7, -1, 2], [-1.7, 1, 3], [-1.7, -1, 4]]) {
    const z = s * (id < 3 ? 0.95 : 0.78), hipY = id < 3 ? 1.9 : 2.0, th = id < 3 ? 0.4 : 0.46;
    const st = [[x0, hipY, th, th * 0.95], [x0 + 0.06, 1.25, th * 0.75, th * 0.75], [x0, 0.55, th * 0.66, th * 0.66], [x0 + 0.04, 0.12, th * 0.78, th * 0.78]];
    const pv = [x0, hipY, z], o = { knee: [x0, 1.1], flow: -Math.PI / 2, bend: 0.5 };
    B.add(legTube(st, z, { seg: 10 }), 'body', id, pv, o);
    B.add(blob([x0 + 0.15, 0.1, z], [0.34, 0.12, 0.3], 0, 10, 7), 'body', id, pv, o);
    for (let k = 0; k < 3; k++) B.add(blob([x0 + 0.4, 0.07, z + (k - 1) * 0.16], [0.07, 0.06, 0.06], 0, 6, 5), 'nail', id, pv, o);
  }
  return { geo: B.build(), len: 5.2, wid: 2.1, radius: 2.0, height: 3.0, hit: [[0.2, 1.75, 1.4], [3.6, 1.95, 0.85, 1], [-1.8, 1.8, 0.8], [2.7, 3.0, 1.0], [1.7, 0.9, 0.5], [-1.7, 0.9, 0.5]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(2.6, 0.95, bands(3.6, 0.28));

export default {
  id: 'trike',
  build, coat,
  rough: 0.82, bump: 0.011, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'defender', hp: 520, walk: 1.5, run: 8.0, turn: 1.6, r: 2.0, reach: 4.6, dmg: 32, cd: 1.5, stamina: 11, stride: 4.2, ampK: 0.8, snd: 'trike', name: 'Triceratops' },
  mass: 8,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    S.herd('trike', 3, C.x, C.z, 10, 120, 26, 100, 90);
    S.herd('trike', 2, dn.camp.x, dn.camp.z, 90, 160, 20, 90, 70);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in triceratops above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
    model: {
    file: 'sk92_triceratops.glb',
    fit: 'height',
    scale: 1.55,
    inPlace: false,
    anim: { walk: 'Animation', attack: 'sk92_action_101triceratopsswingsattrex' },
  },
};
