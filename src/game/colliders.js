// Shared spatial hash of vertical cylinder colliders (tree trunks, rocks) used by the player, animals and vehicles.
import { groundH } from './world.js';

const HASH = 16;

export class ColliderGrid {
  constructor(col) {
    this.col = col; this.cells = new Map();
    for (let i = 0; i < col.length; i += 4) {
      const x = col[i], z = col[i + 1], r = col[i + 2];
      const x0 = Math.floor((x - r) / HASH), x1 = Math.floor((x + r) / HASH), z0 = Math.floor((z - r) / HASH), z1 = Math.floor((z + r) / HASH);
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) {
        const k = cx * 4096 + cz; let a = this.cells.get(k); if (!a) this.cells.set(k, a = []); a.push(i);
      }
    }
  }
  // Push p ({x,z}) out of every collider closer than `radius`. feetY: skip obstacles the caller is standing above.
  // Returns the deepest penetration (0 when free) and writes the push normal into this.nx / this.nz.
  resolve(p, radius, feetY = -1e9) {
    const cx = Math.floor(p.x / HASH), cz = Math.floor(p.z / HASH), col = this.col;
    let worst = 0; this.nx = 0; this.nz = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = this.cells.get((cx + dx) * 4096 + (cz + dz)); if (!a) continue;
      for (let n = 0; n < a.length; n++) {
        const i = a[n], x = col[i], z = col[i + 1], r = col[i + 2] + radius, h = col[i + 3];
        const ddx = p.x - x, ddz = p.z - z, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r || d2 < 1e-8) continue;
        if (feetY > -1e8 && feetY > groundH(x, z) + h) continue;
        const d = Math.sqrt(d2), pen = r - d, k = pen / d; p.x += ddx * k; p.z += ddz * k;
        if (pen > worst) { worst = pen; this.nx = ddx / d; this.nz = ddz / d; }
      }
    }
    return worst;
  }
  // number of tree-sized trunks (collider height flag >= 90) within `range` metres of (x,z); range must be <= 16
  countTrees(x, z, range) {
    const cx = Math.floor(x / HASH), cz = Math.floor(z / HASH), col = this.col, r2 = range * range; let n = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = this.cells.get((cx + dx) * 4096 + (cz + dz)); if (!a) continue;
      for (const i of a) { if (col[i + 3] < 90) continue; const ddx = col[i] - x, ddz = col[i + 1] - z; if (ddx * ddx + ddz * ddz < r2) n++; }
    }
    return n;
  }
  // Nearest collider distance (for steering): returns {x,z,d} of the closest obstacle within `range`, or null
  nearest(x, z, range) {
    const cx = Math.floor(x / HASH), cz = Math.floor(z / HASH), col = this.col; let best = null, bd = range;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const a = this.cells.get((cx + dx) * 4096 + (cz + dz)); if (!a) continue;
      for (const i of a) { const d = Math.hypot(col[i] - x, col[i + 1] - z) - col[i + 2]; if (d < bd) { bd = d; best = { x: col[i], z: col[i + 1], d }; } }
    }
    return best;
  }
}
