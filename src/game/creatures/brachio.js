// =====================================================================================================================
//  BRACHIOSAURUS  -  everything about this creature lives in this file.
//  A brachiosaurus: huge, peaceful, grazes in herds.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - scale pattern (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, scl, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { claw, hit } from './_dino_kit.js';
import { scales } from './_dino_skin.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const hide = variant ? S(120, 116, 86) : S(104, 118, 98), belly = S(176, 170, 140), top = S(70, 82, 66);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'claw': return S(60, 52, 44); case 'eye': return S(200, 150, 50); case 'pupil': return [0.002, 0.002, 0.002]; case 'nostril': return S(36, 30, 26);
      default: { let c = mix(hide, belly, sm(0.1, -0.7, ny)); c = mix(c, top, 0.45 * sm(0.3, 0.9, ny)); if (part >= 1 && part <= 4) c = mix(c, scl(hide, 0.8), 0.5); return c; }
    }
  };
  const B = new Builder(color), HP = [3.0, 5.0, 0];
  B.add(bodyTube([[-3.4, 5.1, 3.2, 0.5], [-2.6, 5.5, 2.9, 1.0], [-1.2, 5.65, 2.6, 1.4], [0.4, 5.6, 2.55, 1.5], [1.9, 5.7, 2.85, 1.4], [3.0, 5.6, 3.3, 1.05], [3.5, 5.4, 3.8, 0.7]], { seg: 22 }), 'body', 0);
  B.add(tube({ pts: [[-3.2, 4.4, 0], [-5, 4.0, 0], [-7.2, 3.4, 0], [-9.6, 2.6, 0], [-11.6, 1.7, 0]], a: [0.95, 0.7, 0.45, 0.25, 0.06], b: [0.75, 0.55, 0.36, 0.2, 0.05], seg: 12, sub: 4, capS: 0.08, capE: 0.05 }), 'body', 7, [-3.2, 4.4, 0], { len: 8.6, flow: Math.PI });
  const NO = { len: 7.5, flow: -0.1 };
  B.add(tube({ pts: [[2.8, 5.0, 0], [3.8, 6.1, 0], [4.6, 7.7, 0], [5.3, 9.3, 0], [6.0, 10.4, 0], [6.55, 10.95, 0]], a: [0.9, 0.62, 0.45, 0.34, 0.27, 0.24], b: [0.7, 0.5, 0.36, 0.28, 0.22, 0.2], seg: 14, sub: 4, capS: 0.2 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[6.45, 11.0, 0], [6.95, 11.12, 0], [7.35, 10.98, 0]], a: [0.25, 0.22, 0.17], b: [0.2, 0.2, 0.16], e: 2.4, seg: 12, sub: 3, capE: 0.12 }), 'body', 5, HP, NO);
  B.add(blob([6.7, 11.3, 0], [0.22, 0.14, 0.13], 0.2, 10, 8), 'body', 5, HP, NO);   // nasal crest
  for (const s of [-1, 1]) { eyeAt(B, [6.75, 11.12, s * 0.2], 0.07, s, 5, HP, 0.3); B.add(blob([7.15, 11.12, s * 0.07], [0.04, 0.03, 0.03], 0, 6, 5), 'nostril', 5, HP, NO); }
  // columnar legs: front (parts 1,2) and back (3,4)
  for (const [x0, s, id, len] of [[2.0, 1, 1, 0], [2.0, -1, 2, 0], [-1.9, 1, 3, 0], [-1.9, -1, 4, 0]]) {
    const z = s * 1.0, hipY = 4.7, front = id < 3, th = front ? 0.64 : 0.7;
    const st = [[x0, hipY, th, th * 0.9], [x0 + 0.05, 3.2, th * 0.78, th * 0.74], [x0, 1.9, th * 0.7, th * 0.68], [x0 - 0.02, 0.8, th * 0.7, th * 0.7], [x0 + 0.03, 0.22, th * 0.78, th * 0.78]];
    const pv = [x0, hipY, z], o = { knee: [x0, 2.2], flow: -Math.PI / 2, bend: 0.35 };
    B.add(legTube(st, z, { seg: 12 }), 'body', id, pv, o);
    B.add(blob([x0 + 0.2, 0.16, z], [0.5, 0.18, 0.44], 0, 12, 8), 'body', id, pv, o);
    for (let k = 0; k < (front ? 1 : 3); k++) claw(B, [x0 + 0.55, 0.2, z + (k - 1) * 0.2 * (front ? 0 : 1)], [x0 + 0.78, 0.1, z + (k - 1) * 0.24 * (front ? 0 : 1)], 0.05, id, pv, o);
  }
  return { geo: B.build(), len: 12, wid: 3.0, radius: 3.2, height: 11.5, hit: [[0.2, 4.3, 3.0], [3.9, 6.3, 1.0], [5.5, 9.0, 0.8], [6.9, 11.0, 0.55, 1], [-4.5, 3.8, 1.2], [2.0, 1.6, 0.9], [-1.9, 1.6, 0.9]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(1.5, 1.0, `float wr = vn(vec3(P.x*0.6, P.y*0.5, P.z*0.6)); diffuseColor.rgb *= 0.85+0.3*wr;`);

export default {
  id: 'brachio',
  build, coat,
  rough: 0.82, bump: 0.02, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'friendly', hp: 2200, walk: 1.5, run: 4.2, turn: 0.7, r: 3.2, stride: 8.5, ampK: 0.5, snd: 'brachio', name: 'Brachiosaurus' },
  mass: 30,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    S.herd('brachio', 3, L.x, L.z, L.R * 1.1, L.R * 2.2, 34, 80, 60);
    S.herd('brachio', 2, C.x + 60, C.z - 20, 20, 120, 40, 90, 110);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in brachiosaurus above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
    model: {
    file: 'brachiosaurus.glb',
    fit: 'height',
    anim: { attack: 'Roar', alert: 'Roar' },
  },
};
