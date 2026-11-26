// =====================================================================================================================
//  PARASAUROLOPHUS  -  everything about this creature lives in this file.
//  A parasaurolophus: fast, peaceful, herds.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - scale pattern (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { n2, claw, hit } from './_dino_kit.js';
import { scales } from './_dino_skin.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const hide = variant ? S(106, 118, 74) : S(138, 112, 66), belly = S(204, 188, 144), mark = variant ? S(44, 70, 62) : S(54, 44, 32), crest = variant ? S(196, 90, 60) : S(170, 78, 46);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'claw': case 'nail': return S(52, 46, 40); case 'eye': return S(224, 170, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'nostril': return S(40, 30, 26);
      case 'crest': return mix(crest, S(220, 150, 60), 0.4 * n2(x * 3, z * 3, 4));
      default: { let c = mix(hide, belly, sm(0.1, -0.7, ny)); const st = Math.sin(x * 4.2 + n2(x * 2, y * 2, 9) * 3) * 0.5 + 0.5; c = mix(c, mark, 0.55 * sm(0.62, 0.8, st) * sm(-0.1, 0.5, ny)); return c; }
    }
  };
  const B = new Builder(color), HP = [2.2, 3.1, 0];
  B.add(bodyTube([[-1.6, 2.95, 2.1, 0.3], [-1.0, 3.25, 1.95, 0.6], [0.0, 3.35, 1.9, 0.72], [1.1, 3.3, 2.0, 0.66], [2.0, 3.2, 2.25, 0.5], [2.5, 3.1, 2.55, 0.36]], { seg: 18 }), 'body', 0);
  B.add(tube({ pts: [[-1.5, 2.8, 0], [-3.0, 2.7, 0], [-4.6, 2.5, 0], [-6.2, 2.3, 0], [-7.2, 2.2, 0]], a: [0.45, 0.4, 0.28, 0.14, 0.05], b: [0.3, 0.25, 0.17, 0.09, 0.04], seg: 10, sub: 4, capS: 0.08, capE: 0.05 }), 'body', 7, [-1.5, 2.8, 0], { len: 5.8, flow: Math.PI });
  const NO = { len: 2.3, flow: -0.1 };
  B.add(tube({ pts: [[2.2, 3.1, 0], [2.65, 3.35, 0], [3.1, 3.55, 0], [3.45, 3.62, 0]], a: [0.38, 0.3, 0.24, 0.22], b: [0.3, 0.24, 0.19, 0.17], seg: 12, sub: 3, capS: 0.1 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[3.4, 3.62, 0], [3.8, 3.56, 0], [4.15, 3.46, 0], [4.35, 3.42, 0]], a: [0.2, 0.17, 0.12, 0.07], b: [0.16, 0.15, 0.17, 0.2], e: 2.4, seg: 12, sub: 3, capE: 0.07 }), 'body', 5, HP, NO);   // skull flaring into the duck bill
  B.add(blob([4.33, 3.4, 0], [0.12, 0.05, 0.22], 0, 10, 8), 'body', 5, HP, NO);
  B.add(tube({ pts: [[3.78, 3.55, 0], [3.9, 4.05, 0], [3.78, 4.55, 0], [3.4, 4.85, 0], [2.95, 4.8, 0], [2.65, 4.5, 0]], a: [0.1, 0.09, 0.085, 0.08, 0.07, 0.055], b: [0.12, 0.1, 0.09, 0.085, 0.075, 0.06], seg: 10, sub: 5, capE: 0.05, up: [0, 0, 1] }), 'crest', 5, HP, NO);      // the hollow tubular crest
  for (const s of [-1, 1]) {
    eyeAt(B, [3.78, 3.68, s * 0.17], 0.05, s, 5, HP, 0.3);
    B.add(tube({ pts: [[2.2, 2.95, s * 0.5], [2.4, 2.55, s * 0.54], [2.5, 2.2, s * 0.52]], a: [0.1, 0.075, 0.06], seg: 8, sub: 3, capE: 0.05 }), 'body', 0);   // arms
    B.add(blob([2.55, 2.12, s * 0.52], [0.1, 0.09, 0.07], 0, 8, 6), 'nail', 0);
  }
  for (const [s, id] of [[1, 1], [-1, 2]]) {
    const z = s * 0.58, st = [[0.05, 3.0, 0.5, 0.34], [0.35, 2.4, 0.44, 0.3], [0.62, 1.75, 0.3, 0.22], [0.25, 1.3, 0.24, 0.18], [-0.05, 0.85, 0.17, 0.14], [0.08, 0.4, 0.16, 0.14], [0.2, 0.1, 0.17, 0.15]];
    const pv = [0.05, 3.0, z], o = { knee: [0.62, 1.75], flow: -Math.PI / 2, bend: 0.8 };
    B.add(legTube(st, z, { seg: 10 }), 'body', id, pv, o);
    B.add(blob([0.34, 0.08, z], [0.3, 0.08, 0.22], 0, 10, 7), 'body', id, pv, o);
    for (let k = 0; k < 3; k++) B.add(blob([0.58, 0.06, z + (k - 1) * 0.14], [0.07, 0.05, 0.05], 0, 6, 5), 'nail', id, pv, o);
  }
  return { geo: B.build(), len: 6.2, wid: 1.4, radius: 1.5, height: 5.2, hit: [[0.4, 2.9, 1.3], [3.7, 3.55, 0.5, 1], [-2.5, 2.8, 0.7], [0.3, 1.4, 0.6]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(3.6, 0.8, '');

export default {
  id: 'para',
  build, coat,
  rough: 0.82, bump: 0.011, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'friendly', hp: 240, walk: 1.8, run: 11, turn: 2.2, r: 1.5, stride: 5.0, ampK: 0.9, snd: 'para', name: 'Parasaurolophus' },
  mass: 3,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    S.herd('para', 6, L.x, L.z, L.R * 1.2, L.R * 2.4, 26, 90, 60);
    S.herd('para', 5, P.x, P.z, 90, 170, 24, 100, 80);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in parasaurolophus above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
    model: {
    file: 'parasaurolophus.glb',
    fit: 'height',
    anim: { attack: 'Roar', alert: 'Roar' },
  },
};
