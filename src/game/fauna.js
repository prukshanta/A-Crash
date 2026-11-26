// Ambient life & weather particles: birds, butterflies, fireflies, rain.
import * as THREE from 'three';
import { U, GLSL_WORLD, GLSL_NOISE } from './shaderlib.js';
import { FX } from './fx.js';
import { groundH } from './world.js';
import { mulberry32, clamp } from './noise.js';
import { makeButterflies } from './butterflies.js';

// ---------------------------------------------------------------- rain
function makeRain(scene, n = 5500) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  const R = mulberry32(31), a = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) a[i] = R();
  g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uRain: { value: 0 }, uWind: U.uWind, uCol: { value: new THREE.Vector3(0.6, 0.66, 0.74) } },
    vertexShader: /* glsl */`
attribute vec4 aSeed; uniform float uTime, uRain; uniform vec3 uCam, uWind; varying float vA;
void main(){
  vec3 box = vec3(28.0, 20.0, 28.0);
  float speed = 12.0 + aSeed.w * 5.0;
  vec3 vel = vec3(uWind.x * 4.0, -speed, uWind.y * 4.0);
  vec3 p = aSeed.xyz * box + vel * uTime;
  vec3 rel = mod(p - uCam + box * 0.5, box) - box * 0.5;
  vec3 wp = uCam + rel;
  vec4 vc = viewMatrix * vec4(wp, 1.0);
  vec3 vdir = normalize((viewMatrix * vec4(vel, 0.0)).xyz);
  float len = 0.42 * speed / 14.0;
  vec3 tail = vc.xyz - vdir * len * position.y;
  vec3 side = normalize(cross(vdir, normalize(vc.xyz) + vec3(0.0001))) * 0.0085 * position.x * (1.0 + 0.8 * length(vc.xyz) * 0.05);
  vc.xyz = tail + side;
  gl_Position = projectionMatrix * vc;
  float vis = step(fract(aSeed.x * 57.31 + aSeed.z * 13.7), uRain);
  float d = length(vc.xyz);
  vA = vis * smoothstep(0.5, 2.0, d) * (1.0 - position.y * 0.7) * 0.5;
}`,
    fragmentShader: /* glsl */`
uniform vec3 uCol; varying float vA;
void main(){
  gl_FragColor = vec4(uCol * vA * 1.4, vA);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 9; scene.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------- fireflies
function makeFireflies(scene, n = 180) {
  const R = mulberry32(55), s = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i++) s[i] = R();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: U.uTime, uPlayer: U.uPlayer, uNight: { value: 0 }, uPx: FX.pxScale, uWorld: U.uWorld, uFlat: U.uFlat, uHeightTex: U.uHeightTex, uCtrl: U.uCtrl },
    vertexShader: /* glsl */`
attribute vec4 aSeed; uniform float uTime, uNight, uPx; uniform vec3 uPlayer; uniform sampler2D uCtrl;
${GLSL_WORLD}
varying float vB;
void main(){
  float T = 46.0;
  vec2 base = aSeed.xy * T;
  vec2 wp = base + floor((uPlayer.xz - base) / T + 0.5) * T;
  wp += vec2(sin(uTime * 0.4 + aSeed.z * 30.0), cos(uTime * 0.33 + aSeed.w * 30.0)) * 2.5 + vec2(sin(uTime * 1.3 + aSeed.w * 50.0), cos(uTime * 1.1 + aSeed.z * 40.0)) * 0.5;
  float h = groundHeight(wp);
  vec4 c = texture2D(uCtrl, ((wp + uWorld.x) / uWorld.y + 0.5) / uWorld.z);
  float ok = step(0.12, c.g + c.r * 0.6) * step(0.8, h);
  vec3 p = vec3(wp.x, h + 0.5 + aSeed.z * 1.8 + sin(uTime * 0.7 + aSeed.w * 20.0) * 0.4, wp.y);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float d = length(wp - uPlayer.xz);
  float blink = pow(0.5 + 0.5 * sin(uTime * (0.9 + aSeed.w * 1.2) + aSeed.x * 60.0), 5.0);
  vB = blink * uNight * ok * (1.0 - smoothstep(18.0, 23.0, d));
  gl_Position = (vB < 0.01) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  gl_PointSize = clamp(0.1 * uPx / max(0.5, -mv.z), 2.0, 26.0);
}`,
    fragmentShader: /* glsl */`
varying float vB;
void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
  float a = pow(1.0 - d, 2.0); gl_FragColor = vec4(vec3(0.75, 1.5, 0.35) * a * vB * 2.2, a * vB); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 8; scene.add(p);
  return p;
}

// ---------------------------------------------------------------- birds
function makeBirds(scene, n = 16) {
  const geo = new THREE.BufferGeometry();
  const v = [
    0, 0, -0.45, -0.07, 0, 0.12, 0.07, 0, 0.12,                       // body
    -0.05, 0, -0.1, -1.0, 0, 0.05, -0.12, 0, 0.3, 0.05, 0, -0.1, 0.12, 0, 0.3, 1.0, 0, 0.05, // wings (L: 3, R: 3)
    0, 0, 0.1, -0.12, 0, 0.5, 0.12, 0, 0.5,                           // tail
  ];
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
  geo.computeVertexNormals();
  const flap = new Float32Array(n); geo.setAttribute('aFlap', new THREE.InstancedBufferAttribute(flap, 1));
  const mat = new THREE.MeshBasicMaterial({ color: 0x15171a, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aFlap;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(position.x) * aFlap;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; scene.add(mesh);
  const R = mulberry32(4), st = [];
  for (let i = 0; i < n; i++) st.push({ cx: 0, cz: 0, r: 60 + R() * 140, a: R() * 6.28, w: (R() < 0.5 ? -1 : 1) * (9 + R() * 4), alt: 40 + R() * 70, ph: R() * 50, init: false, size: 0.8 + R() * 0.6 });
  const d = new THREE.Object3D();
  return {
    mesh,
    update(t, dt, pp, vis) {
      mesh.visible = vis > 0.02;
      if (!mesh.visible) return;
      for (let i = 0; i < n; i++) {
        const b = st[i];
        if (!b.init || Math.hypot(b.cx - pp.x, b.cz - pp.z) > 420) { const a = R() * 6.28, r = R() * 240; b.cx = pp.x + Math.cos(a) * r; b.cz = pp.z + Math.sin(a) * r; b.init = true; }
        b.a += b.w / b.r * dt;
        const x = b.cx + Math.cos(b.a) * b.r, z = b.cz + Math.sin(b.a) * b.r;
        const y = Math.max(groundH(x, z), 0) + b.alt + Math.sin(t * 0.2 + b.ph) * 12;
        const dir = Math.sign(b.w);
        d.position.set(x, y, z);
        d.rotation.set(0, dir > 0 ? Math.PI - b.a : -b.a, -dir * 0.28, 'YXZ');
        d.scale.setScalar(b.size * vis); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
        const glide = 0.5 + 0.5 * Math.sin(t * 0.45 + b.ph * 3);
        flap[i] = (glide > 0.55 ? 0.1 : Math.sin(t * 9 + b.ph) * 0.9);
      }
      mesh.instanceMatrix.needsUpdate = true; geo.attributes.aFlap.needsUpdate = true;
    },
  };
}

export function makeFauna(scene) {
  const rain = makeRain(scene), fire = makeFireflies(scene), fly = makeButterflies(scene, 40), birds = makeBirds(scene);
  return {
    rain, fire, fly, birds,
    update(t, dt, camera, s) {
      // s: {day, night, weather, indoors}
      rain.material.uniforms.uCam.value.copy(camera.position);
      rain.material.uniforms.uRain.value = clamp((s.weather - 0.55) / 0.45, 0, 1) * (s.indoors ? 0 : 1);
      rain.visible = rain.material.uniforms.uRain.value > 0.01;
      fire.material.uniforms.uNight.value = s.night * (1 - s.weather * 0.8);
      fire.visible = fire.material.uniforms.uNight.value > 0.02;
      const dayv = s.day * (1 - clamp(s.weather * 1.4, 0, 1));
      fly.update(t, dt, camera.position, dayv > 0.2 && !s.indoors ? clamp((dayv - 0.2) * 2, 0, 1) : 0, s.speed || 0);
      birds.update(t, dt, camera.position, dayv > 0.1 ? 1 : 0);
    },
  };
}
