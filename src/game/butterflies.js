// Butterflies that live on flower patches: four painted species, flapping wings, perching on blooms,
// and scattering away when the player (or a vehicle) approaches.
import * as THREE from 'three';
import { groundH, world, HALF, CELL, W } from './world.js';
import { mulberry32, clamp } from './noise.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ wing atlas (4 species, 256x256 each)
function wingPaths() {
  const fore = new Path2D(); fore.moveTo(131, 112); fore.bezierCurveTo(150, 72, 205, 36, 246, 50); fore.bezierCurveTo(252, 82, 236, 120, 196, 135); fore.bezierCurveTo(170, 140, 148, 133, 131, 128); fore.closePath();
  const hind = new Path2D(); hind.moveTo(131, 126); hind.bezierCurveTo(162, 126, 208, 136, 224, 166); hind.bezierCurveTo(230, 200, 192, 228, 160, 216); hind.bezierCurveTo(140, 206, 131, 172, 131, 126); hind.closePath();
  const tail = new Path2D(); tail.moveTo(176, 212); tail.bezierCurveTo(186, 232, 190, 246, 184, 254); tail.bezierCurveTo(172, 246, 160, 232, 158, 214); tail.closePath();
  return { fore, hind, tail };
}
function paintSpecies(c, k) {
  const { fore, hind, tail } = wingPaths();
  c.save(); c.translate(k * 256, 0);
  const wing = (mirror) => {
    c.save(); if (mirror) { c.translate(256, 0); c.scale(-1, 1); }
    const parts = k === 1 ? [fore, hind, tail] : [fore, hind];
    for (let pi = 0; pi < parts.length; pi++) {
      const path = parts[pi], isFore = pi === 0;
      c.save(); c.clip(path);
      if (k === 0) { // monarch
        const g = c.createLinearGradient(131, 120, 240, 120); g.addColorStop(0, '#f08a22'); g.addColorStop(1, '#d9640f'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
        c.strokeStyle = '#1a0f08'; c.lineWidth = 2.6; c.lineCap = 'round';
        const rootY = isFore ? 118 : 134; for (let i = 0; i < 7; i++) { const a = -0.95 + i * (isFore ? 0.22 : 0.26) + (isFore ? 0 : 0.5); c.beginPath(); c.moveTo(133, rootY); c.lineTo(133 + Math.cos(a) * 130, rootY + Math.sin(a) * 130); c.stroke(); }
        c.lineWidth = 9; c.strokeStyle = '#140c08'; c.stroke(path);
        c.fillStyle = '#f6efe2'; for (let i = 0; i < 12; i++) { const a = (isFore ? -0.15 : 0.55) + i * 0.17, rr = 6; const cx = 133 + Math.cos(a) * (isFore ? 112 : 92), cy = (isFore ? 118 : 134) + Math.sin(a) * (isFore ? 80 : 84); c.beginPath(); c.arc(cx, cy, 2.1, 0, TAU); c.fill(); }
        if (isFore) { c.fillStyle = '#140c08'; c.beginPath(); c.moveTo(200, 30); c.lineTo(256, 40); c.lineTo(256, 100); c.lineTo(222, 90); c.closePath(); c.fill(); c.fillStyle = '#f6efe2'; for (const [x, y] of [[226, 60], [236, 74], [214, 70]]) { c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); } }
      } else if (k === 1) { // swallowtail
        c.fillStyle = '#f2d63f'; c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#17120a';
        if (isFore) { for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(136 + i * 4, 114 + i * 2); c.lineTo(168 + i * 22, 56 + i * 16); c.lineTo(176 + i * 22, 58 + i * 16); c.lineTo(146 + i * 4, 126 + i * 2); c.fill(); } c.lineWidth = 12; c.strokeStyle = '#17120a'; c.stroke(path); c.fillStyle = '#f2d63f'; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(236 - i * 9, 66 + i * 12, 2.6, 0, TAU); c.fill(); } }
        else if (pi === 1) { c.lineWidth = 12; c.strokeStyle = '#17120a'; c.stroke(path); c.fillStyle = '#2f6fe0'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(172 + i * 9, 196 - i * 12 + (i > 2 ? 8 : 0), 7, 4.4, -0.5, 0, TAU); c.fill(); } c.fillStyle = '#ee7a1a'; c.beginPath(); c.ellipse(200, 176, 7, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#17120a'; c.fillRect(131, 118, 30, 100); }
        else { c.fillStyle = '#17120a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#f2d63f'; c.beginPath(); c.ellipse(177, 232, 4, 9, 0.1, 0, TAU); c.fill(); }
      } else if (k === 2) { // cabbage white
        const g = c.createRadialGradient(133, 125, 4, 190, 120, 120); g.addColorStop(0, '#d6e0b8'); g.addColorStop(0.35, '#f7f7f1'); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
        c.strokeStyle = 'rgba(80,80,70,.35)'; c.lineWidth = 1.6; for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.3; c.beginPath(); c.moveTo(133, 124); c.lineTo(133 + Math.cos(a) * 120, 124 + Math.sin(a) * 120); c.stroke(); }
        if (isFore) { c.fillStyle = '#2a2a26'; c.beginPath(); c.moveTo(214, 34); c.lineTo(256, 40); c.lineTo(256, 92); c.lineTo(232, 70); c.closePath(); c.fill(); c.beginPath(); c.arc(198, 98, 6, 0, TAU); c.fill(); c.beginPath(); c.arc(176, 112, 4.5, 0, TAU); c.fill(); }
        else { c.fillStyle = '#5c5c52'; c.beginPath(); c.arc(190, 148, 4, 0, TAU); c.fill(); }
      } else { // blue morpho style
        const g = c.createLinearGradient(131, 90, 235, 190); g.addColorStop(0, '#59c6ff'); g.addColorStop(0.5, '#2268e8'); g.addColorStop(1, '#0b2a96'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
        c.fillStyle = 'rgba(190,240,255,.5)'; c.beginPath(); c.ellipse(170, isFore ? 104 : 160, 40, 9, isFore ? -0.35 : 0.5, 0, TAU); c.fill();
        c.lineWidth = 11; c.strokeStyle = '#0a0f26'; c.stroke(path); c.strokeStyle = 'rgba(10,15,38,.7)'; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = -0.8 + i * 0.28; c.beginPath(); c.moveTo(133, 124); c.lineTo(133 + Math.cos(a) * 125, 124 + Math.sin(a) * 125); c.stroke(); }
        c.fillStyle = '#f2f6ff'; for (let i = 0; i < 10; i++) { const a = (isFore ? -0.2 : 0.5) + i * 0.2; c.beginPath(); c.arc(133 + Math.cos(a) * (isFore ? 112 : 90), (isFore ? 118 : 134) + Math.sin(a) * (isFore ? 82 : 84), 1.8, 0, TAU); c.fill(); }
      }
      c.restore();
    }
    c.restore();
  };
  wing(false); wing(true);
  // body (shared)
  c.fillStyle = k === 2 ? '#3a3a34' : '#120c08';
  c.beginPath(); c.ellipse(128, 112, 5.5, 14, 0, 0, TAU); c.fill();
  c.beginPath(); c.ellipse(128, 152, 3.8, 30, 0, 0, TAU); c.fill();
  c.beginPath(); c.arc(128, 94, 5.5, 0, TAU); c.fill();
  c.strokeStyle = '#120c08'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(126, 90); c.quadraticCurveTo(116, 70, 106, 62); c.moveTo(130, 90); c.quadraticCurveTo(140, 70, 150, 62); c.stroke();
  c.restore();
}
function makeAtlas() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  const c = cv.getContext('2d'); c.clearRect(0, 0, 1024, 256);
  for (let k = 0; k < 4; k++) paintSpecies(c, k);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ------------------------------------------------------------------ geometry: flat grid, wings hinge on the centre column
function makeGeometry(n) {
  const nx = 12, nz = 6, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz; pos.push((u - 0.5), 0, (v - 0.5)); uv.push(u, 1 - v);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
  g.setAttribute('aSpec', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
  g.setAttribute('aAngle', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
  return g;
}

function ctrlA(x, z) {
  const i = clamp(Math.round((x + HALF) / CELL), 0, W - 1), j = clamp(Math.round((z + HALF) / CELL), 0, W - 1);
  return world.ctrl[(j * W + i) * 4 + 3];
}

export function makeButterflies(scene, n = 36) {
  const R = mulberry32(2024);
  const geo = makeGeometry(n);
  const mat = new THREE.MeshLambertMaterial({ map: makeAtlas(), side: THREE.DoubleSide, alphaTest: 0.45, emissive: 0x2a2a2a });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSpec; attribute float aAngle;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n vMapUv = vec2((vMapUv.x + aSpec) * 0.25, vMapUv.y);\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n float wx = abs(position.x); float ws = position.x < 0.0 ? -1.0 : 1.0; float wa = aAngle * smoothstep(0.0, 0.05, wx);\n transformed.x = ws * wx * cos(wa); transformed.y = wx * sin(wa) - wx * wx * 0.35 * sin(wa);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; scene.add(mesh);
  const flies = [];
  for (let i = 0; i < n; i++) {
    const sp = (R() * 4) | 0; geo.attributes.aSpec.array[i] = sp;
    flies.push({ x: 0, y: -100, z: 0, h: R() * TAU, spd: 0, st: 'init', t: 0, ax: 0, az: 0, tx: 0, tz: 0, ty: 0, ph: R() * TAU, sz: 0.125 + R() * 0.06 + (sp === 1 ? 0.035 : 0), vis: 0, fr: 60 + R() * 20, travel: false, perch: false, open: 0 });
  }
  geo.attributes.aSpec.needsUpdate = true;
  const anchors = [], dummy = new THREE.Object3D();
  let scan = 0;

  const pickAnchor = (px, pz, minD) => {
    let best = null; const cand = [];
    for (const a of anchors) { const d = Math.hypot(a.x - px, a.z - pz); if (d >= minD) cand.push(a); }
    if (cand.length) best = cand[(R() * cand.length) | 0];
    return best;
  };

  return {
    mesh,
    count: () => anchors.length,
    debug: () => { const o = { flit: 0, perch: 0, flee: 0, init: 0 }; for (const b of flies) o[b.st]++; o.list = flies.map((b) => ({ x: b.x, y: b.y, z: b.z, st: b.st, vis: b.vis })); return o; },
    update(t, dt, pp, vis, speed) {
      mesh.visible = vis > 0.02; if (!mesh.visible) return;
      // discover flower patches near the player
      for (let s = 0; s < 4; s++) {
        const a = R() * TAU, r = 8 + R() * 34, x = pp.x + Math.cos(a) * r, z = pp.z + Math.sin(a) * r;
        if (ctrlA(x, z) > 95) { anchors.push({ x, z, h: groundH(x, z) }); if (anchors.length > 90) anchors.shift(); }
      }
      for (let i = anchors.length - 1; i >= 0; i--) if (Math.hypot(anchors[i].x - pp.x, anchors[i].z - pp.z) > 70) anchors.splice(i, 1);

      const alarm = 3.6 + speed * 0.75;           // metres: how close you can get before they take off
      for (let i = 0; i < n; i++) {
        const b = flies[i];
        const dxp = b.x - pp.x, dzp = b.z - pp.z, dp = Math.hypot(dxp, dzp);
        // ----- (re)spawn on a flower patch, out of the player's way
        if (b.st === 'init' || (b.st !== 'flee' && !b.anchor)) {
          const a = pickAnchor(pp.x, pp.z, 12);
          if (!a) { b.vis += (0 - b.vis) * Math.min(1, dt * 4); b.st = 'init'; this.write(i, b, 0, dt); continue; }
          b.anchor = a; b.x = a.x + (R() - 0.5) * 2; b.z = a.z + (R() - 0.5) * 2; b.y = groundH(b.x, b.z) + 0.5; b.st = 'flit'; b.t = 0; b.tx = b.x; b.tz = b.z; b.ty = b.y; b.vis = 0;
        }
        if (b.anchor && Math.hypot(b.anchor.x - pp.x, b.anchor.z - pp.z) > 66) { b.anchor = null; if (b.st === 'perch') { b.st = 'flit'; b.perch = false; b.t = 0; } }
        // ----- scatter
        if (b.st !== 'flee' && dp < alarm * (b.st === 'perch' ? 0.8 : 1)) {
          b.st = 'flee'; b.t = 0; b.perch = false; b.travel = false; b.fleeDir = Math.atan2(dzp, dxp) + (R() - 0.5) * 1.1; b.spd = 0.8; b.fleeLift = 1.2 + R() * 2.2;
        }
        const gy = groundH(b.x, b.z);
        let turn = 3.0, want = b.h, flapF = 69, amp = 0.9, base = 0.35, lift = 0;
        b.t += dt;
        if (b.st === 'flee') {
          want = b.fleeDir + Math.sin(t * 3 + b.ph * 3) * 0.7; b.fleeDir += (R() - 0.5) * 0.6 * dt * 6;
          b.spd += (3.0 + R() * 0.2 - b.spd) * Math.min(1, dt * 3); turn = 6; flapF = 80; amp = 1.0;
          b.ty = gy + b.fleeLift + Math.sin(t * 2 + b.ph) * 0.4;
          if (dp > alarm * 2.2 + 6 || b.t > 6) { // calm down: head for another patch
            const a = pickAnchor(pp.x, pp.z, alarm * 2.5 + 8);
            if (a) { b.anchor = a; b.st = 'flit'; b.travel = true; b.tx = a.x; b.tz = a.z; b.ty = a.h + 0.9; b.t = 0; } else { b.anchor = null; }
          }
        } else if (b.st === 'perch') {
          b.spd *= Math.pow(0.02, dt); flapF = 14; amp = 0.18; base = 1.15; b.y += (b.ty - b.y) * Math.min(1, dt * 6);
          if (b.t > b.perchFor && b.anchor) { b.st = 'flit'; b.t = 0; b.perch = false; b.tx = b.anchor.x + (R() - 0.5) * 3; b.tz = b.anchor.z + (R() - 0.5) * 3; b.ty = gy + 0.4 + R() * 0.7; }
        } else { // flit
          const dx = b.tx - b.x, dz = b.tz - b.z, d = Math.hypot(dx, dz);
          want = Math.atan2(dz, dx) + Math.sin(t * 2.3 + b.ph * 5) * 0.9 * (b.travel ? 0.25 : 1);
          const cruise = b.travel ? 2.2 : 0.9 + 0.5 * Math.sin(t * 0.9 + b.ph);
          b.spd += (cruise - b.spd) * Math.min(1, dt * 2.5); turn = b.travel ? 3 : 4.5;
          if (d < (b.travel ? 2.2 : 0.35)) {
            b.travel = false;
            if (b.perch === false && R() < 0.4 && b.anchor) { b.st = 'perch'; b.t = 0; b.perchFor = 2.5 + R() * 5; b.tx = b.anchor.x + (R() - 0.5) * 1.2; b.tz = b.anchor.z + (R() - 0.5) * 1.2; b.ty = groundH(b.tx, b.tz) + 0.38 + R() * 0.1; b.perch = true; }
            else if (b.anchor) { const a = R() * TAU, r = R() * 1.8; b.tx = b.anchor.x + Math.cos(a) * r; b.tz = b.anchor.z + Math.sin(a) * r; b.ty = groundH(b.tx, b.tz) + 0.35 + R() * 0.8; }
          }
          if (b.st === 'flit' && b.perch && d < 0.15) { b.st = 'perch'; b.t = 0; b.perchFor = 2.5 + R() * 5; }
        }
        // heading + motion
        let dh = want - b.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        b.h += clamp(dh, -turn * dt, turn * dt);
        if (b.st !== 'perch') {
          b.x += Math.cos(b.h) * b.spd * dt; b.z += Math.sin(b.h) * b.spd * dt;
          const bob = Math.sin(b.ph * 0.5) * 0.02 * (b.st === 'flee' ? 3 : 1);
          b.y += (b.ty + bob - b.y) * Math.min(1, dt * (b.st === 'flee' ? 2.2 : 1.6));
          b.y = Math.max(b.y, groundH(b.x, b.z) + 0.2);
        }
        // fade
        const target = vis; b.vis += (target - b.vis) * Math.min(1, dt * 1.5);
        b.ph += flapF * dt * (0.9 + 0.2 * Math.sin(t + i));
        const angle = base + amp * Math.sin(b.ph) * (b.st === 'flit' && !b.travel && ((t * 0.7 + i) % 3.1 > 2.5) ? 0.3 : 1);
        this.write(i, b, angle, dt);
      }
      mesh.instanceMatrix.needsUpdate = true; geo.attributes.aAngle.needsUpdate = true;
    },
    write(i, b, angle, dt) {
      const d = dummy;
      d.position.set(b.x, b.y, b.z);
      const climb = b.st === 'perch' ? 0 : clamp((b.ty - b.y) * 0.8, -0.5, 0.5);
      d.rotation.set(b.st === 'perch' ? 0.25 : -climb * 0.5, Math.atan2(-Math.cos(b.h), -Math.sin(b.h)), Math.sin(b.ph * 0.5) * (b.st === 'perch' ? 0 : 0.18), 'YXZ');
      d.scale.setScalar(b.sz * b.vis); d.updateMatrix(); mesh.setMatrixAt(i, d.matrix);
      geo.attributes.aAngle.array[i] = angle;
    },
  };
}
