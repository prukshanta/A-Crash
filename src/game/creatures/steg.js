// =====================================================================================================================
//  STEGOSAURUS  -  everything about this creature lives in this file.
//  A stegosaurus: peaceful until hurt, then swings its tail.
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
  const hide = variant ? S(116, 104, 62) : S(96, 112, 70), belly = S(188, 176, 128), plate = variant ? S(196, 110, 52) : S(184, 98, 50);
  const color = (tag, x, y, z, nx, ny, nz, part) => {
    switch (tag) {
      case 'horn': return S(214, 204, 176); case 'claw': case 'nail': return S(50, 44, 38); case 'eye': return S(190, 140, 40); case 'pupil': return [0.002, 0.002, 0.002]; case 'nose': return S(160, 120, 90);
      case 'plate': return mix(plate, S(240, 170, 70), 0.55 * sm(0.0, 1.0, y - 2.2) + 0.2 * n2(x * 4, y * 4, 8));
      default: return mix(hide, belly, sm(0.1, -0.7, ny));
    }
  };
  const B = new Builder(color), HP = [2.6, 1.8, 0];
  B.add(bodyTube([[-2.5, 1.9, 1.1, 0.35], [-1.7, 2.35, 1.0, 0.75], [-0.6, 2.5, 0.95, 0.95], [0.6, 2.3, 0.95, 0.95], [1.6, 2.0, 1.0, 0.8], [2.4, 1.78, 1.15, 0.55]], { seg: 18 }), 'body', 0);
  B.add(tube({ pts: [[-2.3, 1.7, 0], [-3.3, 1.5, 0], [-4.3, 1.25, 0], [-5.2, 1.1, 0]], a: [0.45, 0.34, 0.22, 0.07], b: [0.32, 0.25, 0.16, 0.06], seg: 10, sub: 3, capS: 0.08, capE: 0.06 }), 'body', 7, [-2.3, 1.7, 0], { len: 3, flow: Math.PI });
  const NO = { len: 1.7, flow: -0.1 };
  B.add(tube({ pts: [[2.3, 1.7, 0], [3.0, 1.45, 0], [3.5, 1.15, 0], [3.9, 0.98, 0]], a: [0.45, 0.32, 0.24, 0.2], b: [0.4, 0.3, 0.22, 0.17], seg: 12, sub: 3, capS: 0.1 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[3.85, 1.0, 0], [4.25, 0.92, 0], [4.55, 0.85, 0], [4.7, 0.82, 0]], a: [0.18, 0.15, 0.1, 0.06], b: [0.15, 0.12, 0.08, 0.05], seg: 10, sub: 3, capE: 0.05 }), 'body', 5, HP, NO);
  B.add(tube({ pts: [[4.62, 0.8, 0], [4.8, 0.76, 0]], a: [0.05, 0.03], b: [0.05, 0.03], seg: 8, sub: 1, capE: 0.02 }), 'horn', 5, HP, NO);
  for (const s of [-1, 1]) eyeAt(B, [4.1, 1.03, s * 0.14], 0.045, s, 5, HP, 0.3);
  // dorsal plates: two alternating rows, tallest over the hips
  for (let i = 0; i < 17; i++) {
    const t = i / 16, x = 2.0 - t * 4.4, topY = x > 0 ? 2.2 - (2.0 - x) * 0.15 : 2.5 - Math.abs(x + 0.2) * 0.14, h = 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)) + 0.06, off = i % 2 ? 0.14 : -0.14, w = 0.52 * (0.7 + 0.4 * Math.sin(Math.PI * t));
    B.add(blob([x, topY + h * 0.32, off], [w * 0.5, h * 0.55, 0.045], -0.1, 12, 8), 'plate', 0);
  }
  // tail spikes (thagomizer)
  for (const [x, y, s] of [[-4.3, 1.6, 1], [-4.3, 1.6, -1], [-4.9, 1.3, 1], [-4.9, 1.3, -1]]) B.add(tube({ pts: [[x, y - 0.35, s * 0.08], [x - 0.35, y + 0.45, s * 0.4], [x - 0.55, y + 0.95, s * 0.7]], a: [0.07, 0.045, 0.01], seg: 6, sub: 3, capS: 0.05 }), 'horn', 7, [-2.3, 1.7, 0], { len: 3, flow: Math.PI });
  for (const [x0, s, id] of [[1.6, 1, 1], [1.6, -1, 2], [-1.6, 1, 3], [-1.6, -1, 4]]) {
    const z = s * (id < 3 ? 0.85 : 0.8), hipY = id < 3 ? 1.5 : 2.0, th = id < 3 ? 0.3 : 0.4, ky = id < 3 ? 0.8 : 1.1;
    const st = id < 3 ? [[x0, hipY, th, th * 0.9], [x0 + 0.05, 0.9, th * 0.7, th * 0.7], [x0, 0.45, th * 0.6, th * 0.6], [x0 + 0.04, 0.1, th * 0.75, th * 0.75]] : [[x0, hipY, th, th * 0.9], [x0 + 0.2, 1.2, th * 0.8, th * 0.76], [x0 - 0.05, 0.7, th * 0.62, th * 0.6], [x0 + 0.02, 0.35, th * 0.55, th * 0.55], [x0 + 0.06, 0.1, th * 0.7, th * 0.7]];
    const pv = [x0, hipY, z], o = { knee: [x0 + 0.1, ky], flow: -Math.PI / 2, bend: 0.5 };
    B.add(legTube(st, z, { seg: 10 }), 'body', id, pv, o);
    B.add(blob([x0 + 0.14, 0.08, z], [0.3, 0.1, 0.25], 0, 10, 7), 'body', id, pv, o);
  }
  return { geo: B.build(), len: 5.4, wid: 1.9, radius: 1.9, height: 3.2, hit: [[0.2, 1.75, 1.3], [3.8, 1.0, 0.45, 1], [2.9, 1.3, 0.5], [-3.6, 1.45, 0.6], [1.6, 0.8, 0.5], [-1.6, 1.0, 0.55]] };
};

// ---- 2. SKIN ------------------------------------------------------------------------------------------------------
const coat = scales(2.8, 0.85, `float plateM = step(0.5, vInfo.z); diffuseColor.rgb *= 1.0 - 0.0*plateM;`) + `
  float ln = vn(vec3(P.x*2.0, P.y*40.0, P.z*2.0)); diffuseColor.rgb *= mix(1.0, 0.8+0.3*ln, step(2.4, vObj.y));`;

export default {
  id: 'steg',
  build, coat,
  rough: 0.82, bump: 0.011, sheen: null,

  // ---- 3. STATS ---------------------------------------------------------------------------------------------------
  // kind 'friendly' (peaceful), 'defender' (peaceful until hurt), 'violent' (hunts you). stride = metres per walk cycle, ampK = how wide the legs swing.
  stats: { kind: 'defender', hp: 420, walk: 1.3, run: 5.6, turn: 1.4, r: 1.9, reach: 4.4, dmg: 26, cd: 1.7, stamina: 9, stride: 4.0, ampK: 0.75, snd: 'steg', name: 'Stegosaurus' },
  mass: 7,
  // where it lives on the dinosaur island. S.herd(kind, count, x, z, rMin, rMax, spread, homeRadius, minDistFromPortal);  S.spot(...) finds free ground; S.spawn(kind, x, z, variant, home)
  spawn(S) {
    const { dn, L, C, P, N, B } = S;
    S.herd('steg', 3, C.x + 40, C.z + 50, 20, 150, 26, 90, 100);
    S.herd('steg', 2, N.x, N.z, 90, 150, 20, 80, 100);
  },

  // ---- 4. YOUR OWN 3D MODEL (optional) ------------------------------------------------------------------------
  // Put a .glb in  public/models/  and type its file name here. If the file is missing or broken the built-in stegosaurus above is used.
  // Every option (facing, size, animation names ...) is explained in  src/game/creatures/README.md ; preview a file at  /lab
    model: {
    file: 'stegosaurus.glb',
    fit: 'height',
    scale: 1.1,
    anim: { attack: 'Roar', alert: 'Roar' },
  },
};
