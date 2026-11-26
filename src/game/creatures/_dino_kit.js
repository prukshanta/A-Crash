// Small shared parts used by the dinosaur bodies: teeth, claws, toes.
import { tube } from '../animal_geo.js';
import { vnoise } from '../noise.js';

export const n2 = (x, z, s) => vnoise(x, z, s);
export const tooth = (B, x, y, z, len, r, part, pv, o) => B.add(tube({ pts: [[x, y, z], [x + 0.005, y - len, z]], a: [r, r * 0.12], seg: 5, sub: 1, capS: 0 }), 'tusk', part, pv, o);
export const claw = (B, p0, p1, r, part, pv, o) => B.add(tube({ pts: [p0, p1], a: [r, r * 0.1], seg: 5, sub: 1, capS: 0 }), 'claw', part, pv, o);
// toes: forward-pointing tubes from the foot with claws
export const toes = (B, x, z, id, pv, o, len, r, spread = 0.14, n = 3, y = 0.08) => {
  for (let i = 0; i < n; i++) {
    const dz = (i - (n - 1) / 2) * spread, ex = x + len * (1 - Math.abs(i - (n - 1) / 2) * 0.12);
    B.add(tube({ pts: [[x - len * 0.2, y + r * 0.5, z + dz * 0.3], [x + len * 0.5, y * 0.8, z + dz * 0.8], [ex, y * 0.4, z + dz * 1.4]], a: [r, r * 0.9, r * 0.7], b: [r * 0.9, r * 0.85, r * 0.65], seg: 7, sub: 2, capE: r * 0.6 }), 'body', id, pv, o);
    claw(B, [ex, y * 0.5, z + dz * 1.4], [ex + len * 0.32, y * 0.1, z + dz * 1.5], r * 0.55, id, pv, o);
  }
};
export const hit = (a) => a;
