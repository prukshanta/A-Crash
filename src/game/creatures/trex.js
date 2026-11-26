// =====================================================================================================================
//  T-REX  -  everything about this creature lives in this file.
//  A Tyrannosaurus: violent hunter. The story boss (Elder Rex) is a bigger one spawned from dinos.js.
//  1. SHAPE   build()  - the built-in procedural body (one merged mesh, rigged in the vertex shader, see animal_geo.js)
//  2. SKIN    coat     - scale pattern (see _dino_skin.js)
//  3. STATS   speed, health, damage, where it spawns on the dinosaur island
//  4. MODEL   optional: swap the whole body for your own .glb (falls back to this built-in body if the file is missing)
// =====================================================================================================================
import { S, mix, sm, scl, tube, blob, Builder, bodyTube, legTube, eyeAt } from '../animal_geo.js';
import { n2, tooth, claw, toes, hit } from './_dino_kit.js';
import { scales, bands } from './_dino_skin.js';


// ---- 1. SHAPE -----------------------------------------------------------------------------------------------------
const build = (variant = 0) => {
  const hide = variant ? S(104, 84, 52) : S(82, 96, 58), belly = variant ? S(196, 176, 130) : S(186, 176, 128), dark = S(36, 38, 28);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'claw': return S(30, 26, 22); case 'eye': return S(228, 180, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'tusk': return S(226, 218, 190); case 'nostril': return S(30, 24, 20);
      default: {
        let c = mix(hide, belly, sm(0.0, -0.75, ny)); c = mix(c, scl(hide, 0.55), 0.35 * sm(0.4, 0.95, ny)); c = mix(c, scl(c, 0.85 + 0.3 * n2(x * 1.3, z * 1.3 + y, 5)), 1);
        if (part === 5 && x > 3.6) c = mix(c, S(120, 96, 70), 0.35 * sm(0.0, -0.5, ny));  // jaw line
        return c;
      }
    }
  };
  const B = new Builder(color), HP = [2.65, 3.7, 0];
  // torso
  B.add(bodyTube([[-1.9, 3.5, 2.7, 0.36], [-1.3, 3.85, 2.45, 0.6], [-0.4, 4.0, 2.2, 0.78], [0.7, 4.1, 2.18, 0.84], [1.7, 4.12, 2.4, 0.74], [2.5, 3.98, 2.75, 0.55], [3.0, 3.85, 3.1, 0.4]], { seg: 20 }), 'body', 0);
  // tail
  B.add(tube({ pts: [[-1.0, 3.7, 0], [-2.2, 3.5, 0], [-3.5, 3.4, 0], [-5.2, 3.28, 0], [-7.2, 3.12, 0], [-9.0, 2.98, 0]], a: [0.62, 0.55, 0.45, 0.32, 0.18, 0.06], b: [0.46, 0.42, 0.34, 0.23, 0.12, 0.045], seg: 12, sub: 4, capS: 0.2, capE: 0.06 }), 'body', 7, [-1.7, 3.45, 0], { len: 7.4, flow: Math.PI });
  // neck + skull
  const NO = { len: 2.6, flow: -0.1 };
  B.add(tube({ pts: [[2.4, 3.7, 0], [2.95, 3.9, 0], [3.45, 4.1, 0], [3.9, 4.2, 0]], a: [0.62, 0.52, 0.46, 0.44], b: [0.48, 0.4, 0.36, 0.34], seg: 14, sub: 4, capS: 0.1 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[3.8, 4.22, 0], [4.35, 4.2, 0], [4.9, 4.0, 0], [5.35, 3.98, 0]], a: [0.44, 0.4, 0.3, 0.22], b: [0.36, 0.33, 0.24, 0.17], e: [2.3, 2.6, 2.6, 2.6], seg: 14, sub: 4, capE: 0.12 }), 'body', 5, HP, NO);   // skull
  B.add(tube({ pts: [[3.85, 3.72, 0], [4.4, 3.64, 0], [4.95, 3.68, 0], [5.28, 3.74, 0]], a: [0.2, 0.15, 0.1, 0.07], b: [0.3, 0.27, 0.19, 0.12], e: 2.4, seg: 12, sub: 3, capE: 0.06 }), 'body', 5, HP, NO); // lower jaw
  B.add(blob([5.3, 3.96, 0], [0.1, 0.12, 0.2], 0, 10, 8), 'body', 5, HP, NO);   // snout tip
  for (const s of [-1, 1]) {
    B.add(blob([4.35, 4.42, s * 0.3], [0.28, 0.1, 0.12], 0.1, 10, 8), 'body', 5, HP, NO);                     // brow ridge
    eyeAt(B, [4.32, 4.3, s * 0.3], 0.07, s, 5, HP, 0.3);
    B.add(blob([5.22, 4.05, s * 0.09], [0.05, 0.03, 0.04], 0, 6, 5), 'nostril', 5, HP, NO);
    for (let i = 0; i < 9; i++) { const x = 4.5 + i * 0.1 - (i > 6 ? 0 : 0); tooth(B, x, 3.78 - (i === 3 ? 0.0 : 0), s * (0.15 + i * 0.004), 0.16 + (i < 3 ? 0.07 : 0), 0.026, 5, HP, NO); }
    for (let i = 0; i < 7; i++) tooth(B, 4.55 + i * 0.1, 3.78, s * 0.19, 0.0, 0.0001, 5, HP, NO);
    // lower teeth (pointing up)
    for (let i = 0; i < 6; i++) B.add(tube({ pts: [[4.55 + i * 0.12, 3.74, s * 0.2], [4.56 + i * 0.12, 3.87, s * 0.2]], a: [0.02, 0.004], seg: 4, sub: 1, capS: 0 }), 'tusk', 5, HP, NO);
  }
  // tiny arms
  for (const s of [-1, 1]) {
    B.add(tube({ pts: [[2.25, 3.1, s * 0.5], [2.55, 2.75, s * 0.55], [2.85, 2.55, s * 0.56]], a: [0.14, 0.1, 0.07], seg: 8, sub: 3, capE: 0.05 }), 'body', 0);
    claw(B, [2.85, 2.55, s * 0.56], [3.05, 2.35, s * 0.56], 0.03, 0, [0, 0, 0], {}); claw(B, [2.85, 2.55, s * 0.5], [3.03, 2.38, s * 0.5], 0.03, 0, [0, 0, 0], {});
  }
  // legs (left = part 1, right = part 2)
  for (const [s, id] of [[1, 1], [-1, 2]]) {
    const z = s * 0.66, st = [[0.05, 3.1, 0.66, 0.4], [0.4, 2.55, 0.56, 0.36], [0.78, 1.85, 0.4, 0.28], [0.52, 1.4, 0.3, 0.22], [0.02, 0.95, 0.22, 0.17], [0.1, 0.5, 0.21, 0.16], [0.28, 0.14, 0.22, 0.17]];
    const pv = [0.1, 3.1, z], o = { knee: [0.78, 1.85], flow: -Math.PI / 2, bend: 0.9 };
    B.add(legTube(st, z, { seg: 12 }), 'body', id, pv, o);
    toes(B, 0.28, z, id, pv, o, 0.7, 0.085, 0.17, 3, 0.12);
    B.add(blob([0.42, 0.1, z], [0.28, 0.1, 0.2], 0, 10, 7), 'body', id, pv, o);
  }
  const g = B.build();
  return { geo: g, len: 7.6, wid: 1.6, radius: 1.9, height: 4.5, hit: [[0.6, 3.0, 1.7], [2.3, 3.7, 1.0], [4.75, 4.0, 0.55, 1], [-2.8, 3.3, 0.8], [0.3, 1.5, 0.7]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(3.2, 0.95, bands(5.5, 0.35));

export default {
  id: 'trex',
  build, coat,
  rough: 0.82, bump: 0.011, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'violent', hp: 900, walk: 2.2, run: 10.5, turn: 1.5, r: 2.0, detect: 95, aggro: 62, reach: 6.2, dmg: 58, cd: 1.9, stamina: 16, lose: 170, stride: 6.5, ampK: 0.7, snd: 'trex', name: 'Tyrannosaurus' },
  mass: 12,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    { const p = S.spot(B.x, B.z, 25, 110, 150); if (p) S.spawn('trex', p[0], p[1], 0, { x: B.x, z: B.z, r: 120 }); }
    { const p = S.spot(L.x + 60, L.z + 90, 10, 100, 170); if (p) S.spawn('trex', p[0], p[1], 1, { x: p[0], z: p[1], r: 120 }); }
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in t-rex above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
        model: {
    file: 'trex.glb',
    fit: 'height',
    scale: 1.55,
    yaw: -90,
  },
};
