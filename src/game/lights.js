// A fixed pool of point lights shared by every light source in the world (campfire, lanterns, torches, crystals, headlights).
// The shader always sees the same number of lights, so there is no recompilation and the per-pixel cost stays constant.
import * as THREE from 'three';

export class LightPool {
  constructor(scene, n = 4) {
    this.scene = scene; this.sources = []; this.slots = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 20, 1.6); l.castShadow = false; scene.add(l);
      this.slots.push({ light: l, src: null, cur: 0 });
    }
  }
  // parent: Object3D the light is attached to (so the world position follows it); x,y,z local offset
  add(color, distance, decay, parent, x = 0, y = 0, z = 0) {
    const obj = new THREE.Object3D(); obj.position.set(x, y, z); if (parent) parent.add(obj);
    const src = { obj, pos: new THREE.Vector3(), color: new THREE.Color(color), distance, decay, intensity: 0, score: 0, dynamic: false, ready: false, position: obj.position };
    this.sources.push(src); return src;
  }
  remove(src) { const i = this.sources.indexOf(src); if (i >= 0) this.sources.splice(i, 1); }
  update(cam, dt) {
    const S = this.sources, slots = this.slots;
    for (const s of S) {
      if (s.intensity < 0.02) { s.score = 0; continue; }
      if (!s.ready || s.dynamic) { s.obj.updateWorldMatrix(true, false); s.pos.setFromMatrixPosition(s.obj.matrixWorld); s.ready = true; }
      const d = s.pos.distanceTo(cam), k = d / s.distance;
      s.score = k > 2.6 ? 0 : s.intensity / (1 + k * k * 2.2);
    }
    // current assignment gets a bonus so lights do not flicker between sources
    for (const sl of slots) if (sl.src && sl.src.score > 0) sl.src.score *= 1.25;
    const ranked = S.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, slots.length);
    const wanted = new Set(ranked);
    for (const sl of slots) if (sl.src && !wanted.has(sl.src)) { sl.cur -= dt * 9; if (sl.cur <= 0.01) { sl.cur = 0; sl.src = null; } }
    for (const s of ranked) {
      if (slots.some((sl) => sl.src === s)) continue;
      const free = slots.find((sl) => !sl.src); if (free) { free.src = s; free.cur = 0; }
    }
    for (const sl of slots) {
      const l = sl.light;
      if (!sl.src) { l.intensity = 0; continue; }
      const s = sl.src, tgt = wanted.has(s) ? s.intensity : 0;
      sl.cur += (tgt - sl.cur) * Math.min(1, dt * 14);
      l.position.copy(s.pos); l.color.copy(s.color); l.distance = s.distance; l.decay = s.decay; l.intensity = sl.cur;
    }
  }
}
