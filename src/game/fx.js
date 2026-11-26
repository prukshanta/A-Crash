// GPU particle effects: campfire flames, sparks, smoke. All animation is analytic in the vertex shader.
import * as THREE from 'three';
import { mulberry32 } from './noise.js';
import { U } from './shaderlib.js';

export const FX = { pxScale: { value: 800 } };   // screenHeight / (2 tan(fov/2))

const VS = /* glsl */`
attribute vec4 aSeed;
uniform float uTime, uSpeed, uHeight, uRadius, uSize, uGrow;
uniform vec3 uWind;
uniform float uPx;
varying float vLife; varying float vR;
#ifdef FOG
#include <fog_pars_vertex>
#endif
void main(){
  float life = fract(uTime * uSpeed * (0.75 + 0.5 * aSeed.x) + aSeed.y);
  float ang = aSeed.z * 6.2831;
  float rr = uRadius * aSeed.w * (1.0 - life * 0.5);
  vec3 p = vec3(cos(ang) * rr, life * uHeight * (0.55 + aSeed.x * 0.8), sin(ang) * rr);
  p.x += sin(uTime * 2.6 + aSeed.y * 31.0 + life * 5.0) * 0.07 * (0.4 + life * uGrow);
  p.z += cos(uTime * 2.3 + aSeed.z * 27.0 + life * 5.0) * 0.07 * (0.4 + life * uGrow);
  p.xz += uWind.xy * life * life * uHeight * 0.5 * uGrow;
  vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float sz = uSize * (uGrow > 0.5 ? (0.5 + life * 2.6) : (1.0 - life * 0.9)) * (0.7 + 0.6 * aSeed.w);
  gl_PointSize = clamp(sz * uPx / max(0.2, -mvPosition.z), 1.0, 220.0);
  vLife = life; vR = aSeed.x;
  #ifdef FOG
  #include <fog_vertex>
  #endif
}`;
const FS = /* glsl */`
uniform float uOpacity; uniform vec3 uAmb;
varying float vLife; varying float vR;
#ifdef FOG
#include <fog_pars_fragment>
#endif
void main(){
  vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0;
  if (d > 1.0) discard;
  #if defined(FLAME)
    float a = smoothstep(1.0, 0.1, d) * (1.0 - vLife) * smoothstep(0.0, 0.08, vLife);
    vec3 col = mix(vec3(3.2, 1.7, 0.55), vec3(1.7, 0.32, 0.04), pow(vLife, 0.7));
    gl_FragColor = vec4(col * a * 0.55, a * uOpacity);
  #elif defined(SPARK)
    float a = smoothstep(1.0, 0.0, d) * (1.0 - vLife);
    gl_FragColor = vec4(vec3(4.0, 1.6, 0.35) * a, a * uOpacity);
  #else
    float a = smoothstep(1.0, 0.0, d) * smoothstep(0.0, 0.15, vLife) * (1.0 - vLife) * 0.34 * uOpacity;
    gl_FragColor = vec4(uAmb * (0.6 + 0.4 * vR), a);
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifdef FOG
  #endif
}`;

export function mkPoints(n, kind, o) {
  const R = mulberry32(o.seed || 5), a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { a[i * 4] = R(); a[i * 4 + 1] = R(); a[i * 4 + 2] = R(); a[i * 4 + 3] = R(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(a, 4));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, o.height * 0.5, 0), o.height * 2 + 4);
  const fog = kind === 'smoke';
  const m = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, fog,
    blending: kind === 'smoke' ? THREE.NormalBlending : THREE.AdditiveBlending,
    defines: { [kind === 'flame' ? 'FLAME' : kind === 'spark' ? 'SPARK' : 'SMOKE']: 1, ...(fog ? { FOG: 1 } : {}) },
    uniforms: Object.assign(fog ? THREE.UniformsUtils.clone(THREE.UniformsLib.fog) : {}, {
      uTime: U.uTime, uSpeed: { value: o.speed }, uHeight: { value: o.height }, uRadius: { value: o.radius }, uSize: { value: o.size }, uGrow: { value: kind === 'smoke' ? 1 : 0 },
      uWind: U.uWind, uPx: FX.pxScale, uOpacity: { value: 1 }, uAmb: { value: new THREE.Vector3(0.5, 0.5, 0.52) },
      uSunDir: U.uSunDir, uGlowCol: U.uGlowCol,
    }),
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8;
  return p;
}

export function makeCampfire(scene, x, y, z, pool) {
  const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  const flames = mkPoints(70, 'flame', { speed: 1.5, height: 1.4, radius: 0.3, size: 0.8, seed: 3 });
  const sparks = mkPoints(28, 'spark', { speed: 0.55, height: 3.2, radius: 0.25, size: 0.06, seed: 4 });
  const smoke = mkPoints(40, 'smoke', { speed: 0.16, height: 7, radius: 0.25, size: 0.55, seed: 5 });
  smoke.position.y = 0.9;
  g.add(flames, sparks, smoke);
  const light = pool.add(0xff8a3c, 38, 1.6, g, 0, 0.8, 0);
  return {
    group: g, light, smoke,
    update(t, night, amb) {
      const f = 0.85 + 0.15 * Math.sin(t * 17) * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 31);
      light.intensity = (14 + 46 * night) * f;
      smoke.material.uniforms.uAmb.value.set(amb[0], amb[1], amb[2]);
    },
  };
}
export function makeChimneySmoke(scene, x, y, z) {
  const s = mkPoints(36, 'smoke', { speed: 0.12, height: 9, radius: 0.12, size: 0.5, seed: 9 });
  s.position.set(x, y, z); scene.add(s);
  return { points: s, update(amb) { s.material.uniforms.uAmb.value.set(amb[0], amb[1], amb[2]); } };
}

// small torch / brazier flame (a few particles, no light of its own)
export function makeTorch(parent, x, y, z, s = 1) {
  const f = mkPoints(26, 'flame', { speed: 1.7, height: 0.55 * s, radius: 0.09 * s, size: 0.3 * s, seed: 11 + ((x * 7 + z * 3) | 0) % 50 });
  f.position.set(x, y, z); parent.add(f); return f;
}
