// Dark-energy atmosphere of the lost world: drifting violet embers/wisps around the player and slow pulsing "rifts" of crimson light in the haze.
import * as THREE from 'three';

const VS = /* glsl */`
attribute vec4 aS; uniform float uTime; uniform vec3 uC; uniform float uPx; uniform float uK; varying float vA; varying float vH;
void main(){
  vec3 p = aS.xyz; float t = uTime * (0.25 + aS.w * 0.5);
  p.x += sin(t * 1.3 + aS.z * 9.0) * 3.0; p.z += cos(t * 1.1 + aS.x * 7.0) * 3.0; p.y = mod(p.y + uTime * (0.6 + aS.w * 1.6), 46.0);
  vec3 w = uC + vec3(mod(p.x - uC.x + 60.0, 120.0) - 60.0, p.y - 4.0, mod(p.z - uC.z + 60.0, 120.0) - 60.0);
  vec4 mv = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mv;
  float d = -mv.z; gl_PointSize = clamp((0.18 + aS.w * 0.34) * uPx / max(0.5, d), 1.0, 30.0) * uK;
  vA = (0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * (1.5 + aS.w * 3.0) + aS.x * 40.0))) * smoothstep(80.0, 14.0, d) * smoothstep(0.0, 3.0, p.y) * smoothstep(46.0, 36.0, p.y); vH = aS.w;
}`;
const FS = /* glsl */`
varying float vA; varying float vH;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard; float a = pow(1.0 - d, 1.6) * vA;
  vec3 col = mix(vec3(0.62, 0.2, 1.0), vec3(1.0, 0.25, 0.32), vH * vH); gl_FragColor = vec4(col * (0.8 + 1.4 * a), a * 0.85); }`;

export function makeDarkFX(scene) {
  const N = 520, pos = new Float32Array(N * 3), sd = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) { sd[i * 4] = Math.random() * 120; sd[i * 4 + 1] = Math.random() * 46; sd[i * 4 + 2] = Math.random() * 120; sd[i * 4 + 3] = Math.random(); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aS', new THREE.BufferAttribute(sd, 4)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const uni = { uTime: { value: 0 }, uC: { value: new THREE.Vector3() }, uPx: { value: 800 }, uK: { value: 0 } };
  const m = new THREE.Points(geo, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 5; scene.add(m);
  return {
    update(t, cam, mix, px) { m.visible = mix > 0.02; if (!m.visible) return; uni.uTime.value = t; uni.uC.value.set(cam.x, cam.y, cam.z); uni.uPx.value = px || 800; uni.uK.value = mix; },
  };
}
