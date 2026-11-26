// Volcanoes: glowing lava pool in the crater, lava rivers running down the flanks, smoke plume, embers and a flickering glow.
// Falling into the crater pool is instantly fatal; touching a lava river burns.
import * as THREE from 'three';
import { world, groundH } from './world.js';
import { U, GLSL_NOISE } from './shaderlib.js';
import { mkPoints } from './fx.js';

const VS = /* glsl */`
varying vec2 vP; varying vec2 vUv; varying float vH;
void main(){
  vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xz; vH = wp.y;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FS = /* glsl */`
uniform float uTime; uniform float uFlow; uniform float uGlow;
varying vec2 vP; varying vec2 vUv; varying float vH;
${GLSL_NOISE}
void main(){
  vec2 q = vP * 0.16 + vec2(0.0, uFlow * uTime * 0.18);
  float n = fbm3(q), m = fbm3(q * 2.1 + n * 2.4 - vec2(uTime * 0.03, uFlow * uTime * 0.06));
  float cr = abs(m - 0.5);
  float crust = smoothstep(0.045, 0.2, cr);                       // 0 in the glowing cracks, 1 on cooled crust
  vec3 hot = mix(vec3(1.9, 0.55, 0.08), vec3(3.2, 1.5, 0.35), smoothstep(0.0, 0.02, 0.04 - cr) + 0.25 * n);
  vec3 dark = vec3(0.07, 0.025, 0.012) * (0.6 + n);
  vec3 col = mix(hot, dark, crust * (0.55 + 0.4 * uFlow * smoothstep(0.55, 1.0, vUv.y)));
  col *= uGlow * (0.8 + 0.2 * sin(uTime * 1.3 + n * 9.0));
  float a = 1.0;
  if (uFlow > 0.5) a = smoothstep(0.0, 0.08, vUv.y) * (1.0 - smoothstep(0.86, 1.0, vUv.y)) * smoothstep(0.0, 0.18, 0.5 - abs(vUv.x - 0.5));
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function lavaMaterial(flow) {
  return new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uTime: U.uTime, uFlow: { value: flow }, uGlow: { value: 1 } }, transparent: !!flow, depthWrite: !flow, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}

export function makeVolcanoes(scene, { pool }) {
  const group = new THREE.Group(); scene.add(group);
  const list = [];
  for (const v of world.volcanoes) {
    const g = new THREE.Group(); g.position.set(v.x, 0, v.z); group.add(g);
    // lava pool: a disc a little wider than the pool so it tucks under the crater walls
    const pm = lavaMaterial(0), disc = new THREE.Mesh(new THREE.CircleGeometry(v.Rl + 9, 40), pm);
    disc.rotation.x = -Math.PI / 2; disc.position.y = v.lavaY; disc.renderOrder = 2; g.add(disc);
    // lava rivers following the flow angles down the flank
    const rivers = [];
    const rm = lavaMaterial(1);
    for (const fa of v.flowAng) {
      const pts = [], dEnd = v.Rb * 0.74;
      for (let d = v.Rr * 0.8; d <= dEnd; d += 4) {
        const w = 0.06 * Math.sin(d * 0.045 + fa * 3) + 0.04 * Math.sin(d * 0.11 + fa);
        const x = v.x + Math.cos(fa + w) * d, z = v.z + Math.sin(fa + w) * d, t = (d - v.Rr * 0.8) / (dEnd - v.Rr * 0.8);
        pts.push({ x, z, hw: 1.8 + 3.2 * Math.sin(Math.PI * Math.min(1, t * 1.2)) * (1 - 0.3 * t) + 0.6, t });
      }
      const pos = [], uv = [], idx = [];
      pts.forEach((p, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
        for (const s of [-1, 0, 1]) { const x = p.x + nx * p.hw * s, z = p.z + nz * p.hw * s; pos.push(x - v.x, groundH(x, z) + (s === 0 ? 0.34 : 0.2), z - v.z); uv.push(0.5 + s * 0.5, p.t); }
        if (i) { const k = i * 3, q = k - 3; idx.push(q, k, q + 1, q + 1, k, k + 1, q + 1, k + 1, q + 2, q + 2, k + 1, k + 2); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
      geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, rm); mesh.renderOrder = 3; g.add(mesh);
      rivers.push(pts);
    }
    // smoke plume + embers
    const smoke = mkPoints(70, 'smoke', { speed: 0.045, height: 190, radius: v.Rl * 0.7, size: v.Rl * 1.15, seed: 21 + (v.tag === 'dino' ? 4 : 0) });
    smoke.position.set(0, v.lavaY + 4, 0); smoke.material.uniforms.uAmb.value.set(0.09, 0.085, 0.085); smoke.material.uniforms.uOpacity.value = 1.6; g.add(smoke);
    const embers = mkPoints(46, 'spark', { speed: 0.2, height: 55, radius: v.Rl * 0.8, size: 0.55, seed: 31 });
    embers.position.set(0, v.lavaY + 1, 0); g.add(embers);
    const glow = pool.add(0xff5a1a, 150, 1.3, g, 0, v.lavaY + 8, 0); glow.intensity = 22;
    list.push({ v, g, rivers, glow, disc, smoke });
  }
  const api = {
    group, list,
    // is the point (feet at y) inside a crater lava pool? -> the volcano
    inLava(x, z, y) {
      for (const L of list) {
        const v = L.v, dx = x - v.x, dz = z - v.z; if (dx > v.Rr * 1.6 || dx < -v.Rr * 1.6 || dz > v.Rr * 1.6 || dz < -v.Rr * 1.6) continue;
        const d = Math.hypot(dx, dz); if (d > v.Rr * 1.5) continue;
        if (y < v.lavaY + 0.9 && groundH(x, z) < v.lavaY + 0.4) return v;
      }
      return null;
    },
    // standing in a lava river?
    onRiver(x, z, y) {
      for (const L of list) {
        const v = L.v, d0 = Math.hypot(x - v.x, z - v.z); if (d0 > v.Rb) continue;
        for (const pts of L.rivers) for (let i = 0; i < pts.length; i++) {
          const p = pts[i], hw = p.hw + 0.5; if (Math.abs(x - p.x) > hw + 4 || Math.abs(z - p.z) > hw + 4) continue;
          if (Math.hypot(x - p.x, z - p.z) < hw && y < groundH(x, z) + 1.4) return v;
        }
      }
      return null;
    },
    // 0..1 closeness to a volcano's crater (for audio / shaking)
    nearness(x, z) { let m = 0; for (const L of list) m = Math.max(m, 1 - Math.min(1, Math.hypot(x - L.v.x, z - L.v.z) / (L.v.Rb * 1.5))); return m; },
    update(t, night, amb) {
      for (const L of list) {
        L.glow.intensity = (18 + 30 * night) * (0.88 + 0.12 * Math.sin(t * 2.3) * Math.sin(t * 0.7 + 1));
        L.smoke.material.uniforms.uAmb.value.set(0.05 + amb[0] * 0.1, 0.05 + amb[1] * 0.1, 0.05 + amb[2] * 0.1);
      }
    },
  };
  return api;
}
