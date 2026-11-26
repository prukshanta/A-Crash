// A utility helicopter, built from primitives and merged per material. Local frame: +x nose, +y up, z right; the skids rest on y = 0.
// buildHeli({wreck}) -> { group, rotor, tail, body } ; a wreck is soot-stained, tilted, with a bent rotor and a snapped tail boom.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const std = (c, r = 0.5, m = 0.2, x = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...x });

function mergeKey(list) { const g = list.filter(Boolean); return g.length ? mergeGeometries(g.map((x) => (x.index ? x.toNonIndexed() : x)), false) : null; }
function place(geo, x, y, z, rx = 0, ry = 0, rz = 0) { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1)); geo.applyMatrix4(m); return geo; }
const ell = (rx, ry, rz, seg = 20, rings = 14) => new THREE.SphereGeometry(1, seg, rings).scale(rx, ry, rz);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r0, r1, h, seg = 12) => new THREE.CylinderGeometry(r1, r0, h, seg);          // r0 at the bottom (-y), r1 at the top

export function buildHeli({ wreck = false } = {}) {
  const paintA = wreck ? 0x5d544c : 0xe8e4da, paintB = wreck ? 0x3e2f2a : 0xb02a22;
  const M = { paint: std(paintA, 0.38, 0.35), red: std(paintB, 0.45, 0.3), dark: std(0x1b1d20, 0.6, 0.5), metal: std(wreck ? 0x3a3a3c : 0x80868c, 0.4, 0.8), glass: std(0x9fc6d4, 0.05, 0.3, { transparent: true, opacity: wreck ? 0.35 : 0.42, side: THREE.DoubleSide }), blade: std(wreck ? 0x2a2a2c : 0x202226, 0.5, 0.4), light: new THREE.MeshBasicMaterial({ color: 0xff3a2a }), seat: std(0x2d2f34, 0.9, 0) };
  const P = { paint: [], red: [], dark: [], metal: [], glass: [], blade: [], light: [], seat: [] };
  // cabin: egg-shaped, nose to the right
  P.paint.push(place(ell(2.35, 1.2, 1.12), 0.3, 1.9, 0));
  P.paint.push(place(ell(1.5, 1.0, 1.0), 1.85, 1.62, 0, 0, 0, -0.12));
  // stripe under the cabin and a cheat-line along the flanks
  P.red.push(place(ell(2.38, 0.22, 1.14), 0.3, 1.38, 0)); P.red.push(place(box(3.4, 0.14, 2.28), 0.1, 1.86, 0));
  // windscreen + side windows
  P.glass.push(place(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1.55, 0.95, 1.02), 1.7, 1.95, 0, 0, 0, -0.1));
  for (const s of [-1, 1]) { P.glass.push(place(box(1.5, 0.62, 0.04), 0.9, 2.15, s * 1.08, 0, 0, 0)); P.glass.push(place(box(0.9, 0.55, 0.04), -0.9, 2.1, s * 1.1)); P.dark.push(place(box(0.05, 1.5, 0.05), 0.12, 1.95, s * 1.1)); }
  // engine deck, intakes and exhaust
  P.paint.push(place(ell(1.5, 0.52, 0.9), -0.55, 3.0, 0)); P.dark.push(place(cyl(0.2, 0.2, 0.8), -1.8, 3.1, 0.0, 0, 0, Math.PI / 2)); P.dark.push(place(box(0.6, 0.35, 0.5), 0.35, 3.1, 0));
  // rotor mast + head
  P.metal.push(place(cyl(0.16, 0.13, 0.9), 0, 3.65, 0)); P.metal.push(place(cyl(0.36, 0.36, 0.22, 10), 0, 4.12, 0)); P.red.push(place(cyl(0.12, 0.12, 0.12, 8), 0, 4.3, 0));
  // tail boom (tapered), fin, stabiliser, tail rotor gearbox
  const tail = new THREE.Group(); const TP = { paint: [], red: [], dark: [], metal: [], light: [] };
  TP.paint.push(place(cyl(0.45, 0.14, 6.0, 14), -4.5, 2.2, 0, 0, 0, Math.PI / 2));     // tapered along -x: wide end towards the cabin
  TP.paint.push(place(box(1.9, 2.3, 0.1), -7.2, 3.1, 0, 0, 0, -0.5)); TP.red.push(place(box(1.4, 0.3, 0.12), -7.5, 3.9, 0, 0, 0, -0.5));
  TP.paint.push(place(box(0.9, 0.08, 2.2), -6.5, 2.35, 0)); TP.dark.push(place(cyl(0.2, 0.2, 0.3, 8), -7.7, 3.25, 0.14, Math.PI / 2, 0, 0));
  TP.light.push(place(new THREE.SphereGeometry(0.1, 8, 6), -7.9, 4.2, 0));
  const skidPairs = [];
  // landing skids: two long tubes, forward/back cross tubes, struts
  for (const s of [-1, 1]) {
    P.metal.push(place(cyl(0.07, 0.07, 4.6, 8), 0.2, 0.1, s * 1.15, 0, 0, Math.PI / 2)); P.metal.push(place(cyl(0.07, 0.07, 1.0, 8), 2.5, 0.28, s * 1.15, 0, 0, Math.PI / 2 - 0.5));
    for (const x of [-0.9, 1.3]) P.metal.push(place(cyl(0.05, 0.05, 1.25, 6), x, 0.7, s * 1.08, s * 0.18, 0, 0));
  }
  for (const x of [-0.9, 1.3]) P.metal.push(place(cyl(0.05, 0.05, 2.3, 6), x, 1.3, 0, Math.PI / 2, 0, 0));
  // seats
  for (const s of [-0.5, 0.5]) { P.seat.push(place(box(0.55, 0.12, 0.55), 1.0, 1.2, s)); P.seat.push(place(box(0.1, 0.7, 0.55), 0.7, 1.55, s, 0, 0, -0.15)); }
  P.seat.push(place(box(0.7, 0.14, 1.9), -0.9, 1.15, 0));
  // nav lights and a nose lamp
  P.light.push(place(new THREE.SphereGeometry(0.09, 8, 6), 2.9, 1.2, 0)); P.metal.push(place(box(0.2, 0.1, 0.6), 2.75, 1.0, 0));
  const mk = (list, mat, cast = true) => { const g = mergeKey(list); if (!g) return null; const m = new THREE.Mesh(g, mat); m.castShadow = cast; m.receiveShadow = true; return m; };
  const body = new THREE.Group();
  for (const k of ['paint', 'red', 'dark', 'metal', 'glass', 'seat']) { const m = mk(P[k], M[k], k !== 'glass'); if (m) body.add(m); }
  const lm = mk(P.light, M.light, false); if (lm) body.add(lm);
  for (const k of ['paint', 'red', 'dark', 'metal']) { const m = mk(TP[k], M[k]); if (m) tail.add(m); }
  { const m = mk(TP.light, M.light, false); if (m) tail.add(m); }
  // main rotor: four blades on a hub that spins about y
  const rotor = new THREE.Group(); rotor.position.set(0, 4.42, 0);
  const blades = [];
  for (let i = 0; i < 4; i++) {
    const bg = new THREE.Group(); bg.rotation.y = i * Math.PI / 2; const b = new THREE.Mesh(place(box(5.4, 0.045, 0.34), 3.0, 0, 0), M.blade); b.castShadow = true; bg.add(b);
    const tip = new THREE.Mesh(place(box(0.5, 0.05, 0.35), 5.65, 0.0, 0), M.red); bg.add(tip); rotor.add(bg); blades.push(bg);
  }
  // tail rotor: two small blades at the end of the fin, spinning about z
  const trotor = new THREE.Group(); trotor.position.set(-7.7, 3.25, 0.28);
  for (let i = 0; i < 2; i++) { const b = new THREE.Mesh(place(box(0.08, 1.3, 0.12), 0, 0.65, 0), M.blade); b.rotation.z = i * Math.PI; trotor.add(b); }
  tail.add(trotor);
  const group = new THREE.Group(); group.add(body); group.add(tail); group.add(rotor);
  if (wreck) {
    // soot-stained, nose-down and listing, one blade snapped, the tail boom cracked and sagging, rotor head leaning
    tail.position.set(-1.5, 0.2, 0); tail.rotation.set(0.1, 0.2, -0.24); tail.position.x += 0.4;
    rotor.rotation.set(0.1, 0.4, 0.14); blades[1].rotation.x = 0.35; blades[2].rotation.x = -0.28; blades[3].scale.x = 0.45; blades[0].rotation.z = -0.22;
    body.rotation.set(0.1, 0, 0.12); body.position.y = 0.05;
  }
  return { group, rotor, trotor, tail, body, blades, mats: M };
}
