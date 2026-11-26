// Second half of the main-island ruins: hermit hut, watchtower, ranger station, fallen colossus, old mine, sky obelisk.
import * as THREE from 'three';
import { begin, end, pillar } from './ruins_common.js';
import { boxG, cylG, TAU } from './kit.js';

// ------------------------------------------------------------------ Hermit's hut
function hut(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, w = 5.2, d = 4.2, h = 2.4, hw = w / 2, hd = d / 2;
  [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]].forEach(([x0, z0, x1, z1], i) => H.wall(st, x0, z0, x1, z1, h, 0.3, { mat: 'wood', seg: 1.3, gaps: i === 1 ? [[0.38, 0.62]] : null, sill: i === 2 ? [[0.4, 0.6]] : null, sillH: 1.0 }));
  H.roof(st, 0, 0, w + 0.4, d + 0.4, gh + h, 1.5, 0, 'woodDark', 0, R); st.put('stone', boxG(0.8, 3.8, 0.8, 1), -1.5, gh + 1.9, -hd - 0.1); st.colCirc(-1.5, -hd - 0.1, 0.6, gh + 3.8);
  st.put('woodDark', boxG(w - 0.3, 0.06, d - 0.3, 1), 0, gh + 0.05, 0);
  const ty = H.table(st, 0.2, 1.0, 1.5, 0.8, 'woodDark'); st.put('cloth2', boxG(2.0, 0.18, 0.9, 1), -1.4, gh + 0.4, -1.3, 0.05); st.put('cloth', boxG(1.8, 0.1, 0.8, 1), -1.4, gh + 0.55, -1.3, 0.05); st.colBox(-1.4, -1.3, 1.0, 0.45, gh + 0.7);   // bed
  st.put('metal', cylG(0.1, 0.1, 0.18, 8, 1), 0.2, ty + 0.1, 1.0); tick.push(H.lantern(st, g, 0.2, 1.0, ty + 0.25, { base: 9, dist: 16, day: 0.35 }));
  // outside: cauldron fire, drying rack, wood pile, herb garden
  { const fx = 4.4, fz = -1.2, fg = st.gy(fx, fz); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; st.put('dark', boxG(0.3, 0.24, 0.28, 0.4), fx + Math.cos(a) * 0.7, fg + 0.11, fz + Math.sin(a) * 0.7, a); } H.flame(g, st, fx, fz, fg + 0.2, 1.1);
    for (const sx of [-0.6, 0.6]) st.put('woodDark', cylG(0.04, 0.04, 1.2, 5, 1), fx + sx, fg + 0.6, fz); st.put('woodDark', cylG(0.03, 0.03, 1.4, 5, 1), fx, fg + 1.15, fz, 0, 0, Math.PI / 2); st.put('black', new THREE.SphereGeometry(0.34, 10, 8, 0, TAU, Math.PI / 2, Math.PI / 2), fx, fg + 0.82, fz); st.colCirc(fx, fz, 0.9, fg + 0.6); tick.push(H.lantern(st, g, fx, fz, fg + 1.0, { base: 9, dist: 22, day: 0.3, size: 0.001 })); }
  { const rx = -3.5, rz = 3.8, rg = st.gy(rx, rz); for (const sx of [-1, 1]) st.put('woodDark', cylG(0.05, 0.05, 1.8, 5, 1), rx + sx * 0.9, rg + 0.9, rz); st.put('woodDark', cylG(0.03, 0.03, 1.9, 5, 1), rx, rg + 1.7, rz, 0, 0, Math.PI / 2); for (let k = 0; k < 5; k++) st.put(k % 2 ? 'cloth' : 'moss', boxG(0.14, 0.5, 0.04, 0.4), rx - 0.7 + k * 0.35, rg + 1.4, rz); st.colBox(rx, rz, 1.0, 0.1, rg + 1.8); }
  for (let k = 0; k < 4; k++) for (let j = 0; j <= 3 - k; j++) st.put('wood', cylG(0.13, 0.13, 1.4, 7, 1), 3.4, gh + 0.14 + k * 0.24, 4.4 + j * 0.28 + k * 0.14, 0, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) st.put('dirt', boxG(1.6, 0.18, 0.7, 1), -6.2, st.gy(-6.2, -3 + i * 0.9) + 0.08, -3 + i * 0.9);
  H.sign(st, g, 5.4, 3.5, [["HERMIT'S HUT", 74], ['Go away. Or come in.', 44], ['Tea is hot.', 40]], 0, 1.8, 0.9, 1.4);
  end(c, out, [0.2, 1.0, ty + 0.2], [['med', 0, -0.5, gh + 0.2], ['bandage', -1.2, 0.8, gh + 0.2], ['ammoP', 6, -3]]);
}

// ------------------------------------------------------------------ Ruined watchtower with an outside ramp to the top
function tower(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, T = 8, hw = 3.5;
  H.wall(st, -hw, -hw, hw, -hw, T, 0.8, { seg: 1.75, minH: 0.95 }); H.wall(st, hw, -hw, hw, hw, T, 0.8, { seg: 1.75, minH: 0.9, gaps: [[0.4, 0.6]] }); H.wall(st, hw, hw, -hw, hw, T, 0.8, { seg: 1.75, minH: 0.95 });
  H.wall(st, -hw, hw, -hw, -hw, 1.2, 0.8, { seg: 1.75, minH: 0.5 });
  st.put('stone', boxG(8.2, 0.55, 8.2, 2), 0, gh + T - 0.27, 0); st.floor(0, 0, 4.0, 4.0, gh + T);
  H.wall(st, -hw - 0.2, -hw - 0.2, hw + 0.2, -hw - 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 }); H.wall(st, hw + 0.2, -hw - 0.2, hw + 0.2, hw + 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 });
  H.wall(st, hw + 0.2, hw + 0.2, -hw - 0.2, hw + 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.35 }); H.wall(st, -hw - 0.2, hw + 0.2, -hw - 0.2, -hw - 0.2, 1.3, 0.5, { base: gh + T, seg: 1.4, minH: 0.5, gaps: [[0.3, 0.7]] });
  // ramp up the west side, on stone piers
  const run = 15.2; H.slab(st, -hw - 0.3 - run, -hw - 0.3, 0, 1.0, gh + 0.05, gh + T, 'stone', 0.5);
  for (let k = 1; k < 5; k++) { const lx = -hw - 0.3 - run * (1 - k / 5), ph = T * k / 5 - 0.3; st.put('stone', boxG(1.4, ph, 2.4, 1.5), lx - 1, gh + ph / 2 - 0.3, 0); }
  for (const sz of [-1, 1]) H.wall(st, -hw - 0.3 - run, sz * 1.1, -hw - 0.3, sz * 1.1, 0.5, 0.18, { base: gh, seg: 2, minH: 1, mat: 'stone' });
  H.rubble(st, -9, 5, 7, 3); H.rubble(st, 5, -6, 6, 3);
  const ty = gh + T; st.put('stone', boxG(1.2, 1.0, 0.7, 1), 1.6, ty + 0.5, 0); st.colBox(1.6, 0, 0.6, 0.35, ty + 1.0, 0, ty - 0.6); st.put('metal', cylG(0.3, 0.2, 0.3, 8, 1), -2, ty + 0.15, 1.6); st.colCirc(-2, 1.6, 0.35, ty + 0.4, ty - 0.6); H.flame(g, st, -2, 1.6, ty + 0.35, 1.3); tick.push(H.lantern(st, g, -2, 1.6, ty + 0.8, { base: 9, dist: 22, size: 0.001 }));
  st.put('woodDark', cylG(0.06, 0.06, 5, 6, 2), 2.8, ty + 2.5, 3.0); st.put('cloth', new THREE.PlaneGeometry(1.5, 0.9), 2.8, ty + 4.4, 3.8, Math.PI / 2);
  end(c, out, [1.6, 0, ty + 1.15], [['ammoR', 0, -2, ty + 0.2], ['med', 2.4, -2.4, ty + 0.2], ['relic', -hw + 1.2, -0.6, gh + 0.5], ['rifle', 1, 1.5, ty + 0.2]]);
}

// ------------------------------------------------------------------ Ranger station with a radio mast
function radio(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, w = 6, d = 4.4, h = 2.5, hw = w / 2, hd = d / 2;
  [[-hw, -hd, hw, -hd], [hw, -hd, hw, hd], [hw, hd, -hw, hd], [-hw, hd, -hw, -hd]].forEach(([x0, z0, x1, z1], i) => H.wall(st, x0, z0, x1, z1, h, 0.32, { mat: 'wood', seg: 1.5, gaps: i === 1 ? [[0.4, 0.6]] : null, sill: i === 0 || i === 2 ? [[0.4, 0.62]] : null, sillH: 1.0 }));
  st.put('woodDark', boxG(w + 0.6, 0.25, d + 0.6, 2), 0, gh + h + 0.1, 0); st.put('woodDark', boxG(w - 0.4, 0.06, d - 0.4, 1), 0, gh + 0.05, 0);
  const ty = H.table(st, -1.2, -1.2, 2.0, 0.9, 'metal'); st.put('black', boxG(0.7, 0.3, 0.4, 1), -1.4, ty + 0.15, -1.2); st.put('glowGreen', boxG(0.5, 0.1, 0.02, 1), -1.4, ty + 0.22, -0.98); st.put('metal', cylG(0.02, 0.02, 0.6, 5, 1), -1.0, ty + 0.55, -1.3);
  tick.push(H.lantern(st, g, 1.5, 0.8, gh + 2.0, { base: 8, dist: 15, day: 0.3, color: 0xffe0a0 })); H.crate(st, 1.8, -1.5, 0.8, 0.2, 'crate2'); H.barrel(st, 2.2, 1.2, 'metal');
  // lattice mast
  const mx = -6.5, mz = 0, MH = 14; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.put('metal', boxG(0.13, MH, 0.13, 1), mx + sx * 0.8, gh + MH / 2, mz + sz * 0.8);
  for (let k = 1; k <= 7; k++) { const yy = gh + k * 2; for (const [a, b, ww, dd] of [[0, -0.8, 1.7, 0.08], [0, 0.8, 1.7, 0.08], [-0.8, 0, 0.08, 1.7], [0.8, 0, 0.08, 1.7]]) st.put('metal', boxG(ww, 0.07, dd, 1), mx + a, yy, mz + b); }
  st.colCirc(mx, mz, 1.2, gh + MH); st.put('rust', cylG(0.5, 0.6, 0.5, 8, 1), mx, gh + 0.25, mz);
  const [bx, bz] = st.W(mx, mz), beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3a2a })); beacon.position.set(bx, gh + MH + 0.3, bz); g.add(beacon);
  tick.push((t) => { const k = 0.5 + 0.5 * Math.sin(t * 3.0); beacon.material.color.setRGB(1.2 * (0.2 + 0.8 * (k > 0.7 ? 1 : 0)), 0.15, 0.1); });
  // solar panels + dish + generator
  for (let i = 0; i < 3; i++) st.put('cloth2', boxG(1.6, 0.06, 1.0, 1), 0 + i * 1.8 - 1.8, gh + 0.9, 5.2, 0, -0.5, 0), st.put('metal', boxG(0.08, 0.9, 0.08, 1), i * 1.8 - 1.8, gh + 0.45, 5.4); st.colBox(0, 5.2, 3.0, 0.5, gh + 1.2);
  st.put('paint', new THREE.SphereGeometry(0.8, 14, 8, 0, TAU, 0, Math.PI / 2.4).rotateX(Math.PI / 2.6), 4.5, gh + 1.9, -4.2); st.put('metal', cylG(0.05, 0.07, 1.8, 6, 1), 4.5, gh + 0.9, -4.2); st.colCirc(4.5, -4.2, 0.4, gh + 2.4);
  st.put('paintRed', boxG(1.0, 0.8, 0.6, 1), 3.8, gh + 0.4, 3.6); st.colBox(3.8, 3.6, 0.5, 0.3, gh + 0.8);
  H.sign(st, g, 7, -2.8, [['RANGER STATION 7', 66], ['Report all sightings.', 42], ['Do not feed the wildlife.', 38]], 0);
  end(c, out, [-1.2, -1.2, ty + 0.25], [['ammoR', 1.5, -1.6, gh + 0.2], ['med', 0, 1.2, gh + 0.2], ['armor', 2.2, -0.5, gh + 0.2]]);
}

// ------------------------------------------------------------------ Fallen colossus of the Sun King (climb the ramp to the chest)
function colossus(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0 } = c, gh = y0, TOP = gh + 4.4;
  st.put('stone', boxG(9, 4.6, 7, 2.5), 0, gh + 2.1, 0); st.colBox(0, 0, 4.5, 3.5, TOP);
  st.put('moss', boxG(9.2, 0.3, 7.2, 2.5), 0, TOP - 0.05, 0); st.floor(0, 0, 4.5, 3.7, TOP);
  st.put('stone', boxG(3.2, 3.6, 6.0, 2.5), -6.2, gh + 1.6, 0); st.colBox(-6.2, 0, 1.6, 3.0, gh + 3.4);
  for (const sz of [-1, 1]) { st.put('stone', boxG(10, 2.6, 2.8, 2.5), -12.6, gh + 1.2, sz * 1.9, 0.0, 0.0, sz * 0.03); st.colBox(-12.6, sz * 1.9, 5, 1.4, gh + 2.5); }
  st.put('stone', boxG(1.6, 1.4, 3.2, 1.5), -18.2, gh + 0.5, 1.5, 0.3);   // broken foot
  st.put('stone', new THREE.SphereGeometry(2.7, 14, 10).scale(1.1, 1, 0.95), 8.3, gh + 2.4, 0); st.colCirc(8.3, 0, 2.7, gh + 4.9); st.put('stone', boxG(0.8, 0.8, 0.7, 1), 10.9, gh + 2.2, 0, 0, 0, 0.3);
  for (const sz of [-0.9, 0.9]) st.put('black', boxG(0.4, 0.5, 0.55, 1), 10.2, gh + 3.0, sz);
  for (let k = 0; k < 7; k++) { const a = -0.9 + k * 0.3; st.put('gold', new THREE.ConeGeometry(0.28, 1.3, 5), 8.0 - Math.sin(a) * 0.4, gh + 4.9 + Math.cos(a) * 0.45, Math.sin(a) * 2.3, 0, 0, -a * 0.6); }
  st.put('stone', boxG(7, 1.8, 1.8, 2.2), 0.5, gh + 0.9, -5.4, 0.2); st.colBox(0.5, -5.4, 3.5, 0.9, gh + 1.8, -0.2);                            // arm lying on the ground
  st.put('stone', cylG(0.9, 1.1, 4.5, 9, 2), 4.8, gh + 2.2, -6.6, 0, 0.15, 0.5); st.put('stone', boxG(1.8, 1.8, 1.8, 1), 3.6, gh + 0.9, -7.8, 0.4);    // upraised broken forearm + fist
  st.put('gold', cylG(1.3, 1.3, 0.14, 20, 1), 1.5, TOP + 0.05, 0); st.put('glowGold', cylG(0.55, 0.55, 0.16, 20, 1), 1.5, TOP + 0.08, 0);
  const rs = H.slab; rs(st, -8, 0, 4.6, 1.0, gh + 0.05, TOP, 'stone', 0.5);
  for (let k = 0; k < 3; k++) st.put('stone', boxG(1.6, 1.2 + k * 1.4, 2.2, 1.5), -7 + k * 2.6, gh + (1.2 + k * 1.4) / 2 - 0.4, 4.6);
  tick.push(H.lantern(st, g, 1.5, 0, TOP + 0.6, { glow: 'glowGold', color: 0xffc860, base: 10, dist: 22, day: 0.3, size: 0.001 }));
  H.rubble(st, 12, 6, 8, 4, { s: 1.4 }); H.rubble(st, -4, -9, 7, 4, { s: 1.2 });
  H.sign(st, g, -8, 8.5, [['THE SUN KING', 74], ['"Raise the light, and the', 36], ['dark will bow."', 36]], Math.PI / 2 * 0, 2.0, 1.0, 1.6);
  end(c, out, [-0.5, 0, TOP + 0.9], [['relic', 3, 1.5, TOP + 0.2], ['med', -2.5, -1.8, TOP + 0.2], ['ammoR', 12, -3]]);
}

// ------------------------------------------------------------------ Old mine on a hillside (the entrance is sealed by a rockfall)
function mine(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R } = c, gh = st.gy(0, 0);
  for (const sz of [-1, 1]) { st.put('woodDark', boxG(0.5, 3.4, 0.5, 1), 0, gh + 1.6, sz * 1.9, 0, 0, sz * 0.04); st.colCirc(0, sz * 1.9, 0.35, gh + 3.4); }
  st.put('woodDark', boxG(0.55, 0.5, 4.8, 1), 0, gh + 3.45, 0); st.put('black', boxG(0.4, 3.2, 3.5, 1), 0.7, gh + 1.6, 0); st.colBox(1.2, 0, 0.6, 2.6, gh + 6);
  for (let i = 0; i < 9; i++) st.put(i % 3 ? 'stone' : 'dark', boxG(1.0 + R() * 0.9, 0.9 + R() * 0.7, 1.0, 0.8), -0.6 + R() * 0.5, gh + 0.4 + R() * 1.0, (R() - 0.5) * 3, R() * 3, (R() - 0.5) * 0.5);
  for (let i = 0; i < 16; i++) { const lx = -1 - i * 0.9, gg = st.gy(lx, 0); st.put('woodDark', boxG(0.18, 0.1, 2.0, 1), lx, gg + 0.03, 0); if (i % 4 === 0) st.put('metal', boxG(3.6, 0.09, 0.1, 1), lx - 1.3, gg + 0.15, 0.65); }
  for (const sz of [-1, 1]) for (let i = 0; i < 4; i++) { const lx = -2 - i * 3.6, gg = st.gy(lx, sz * 0.65); st.put('metal', boxG(3.6, 0.09, 0.1, 1), lx, gg + 0.13, sz * 0.65); }
  { const cx = -5, gg = st.gy(cx, 0); st.put('rust', boxG(1.8, 0.8, 1.1, 1), cx, gg + 0.7, 0, 0, 0, 0.06); for (const [a, b] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) st.put('metal', cylG(0.18, 0.18, 0.1, 10, 1), cx + a, gg + 0.2, b, 0, 0, Math.PI / 2); st.colBox(cx, 0, 0.9, 0.55, gg + 1.1);
    for (let k = 0; k < 6; k++) st.put('gold', new THREE.OctahedronGeometry(0.14, 0), cx - 0.5 + R() * 1.0, gg + 1.12 + R() * 0.12, (R() - 0.5) * 0.7); }
  st.put('woodDark', boxG(2.6, 0.15, 0.15, 1), -3.5, gh + 3.6, 3.3, 0, 0, 0); for (const sx of [-1, 1]) st.put('woodDark', boxG(0.14, 3.6, 0.14, 1), -3.5 + sx * 1.2, gh + 1.8, 3.3);
  tick.push(H.lantern(st, g, -1.3, -1.9, gh + 2.2, { base: 8, dist: 18 }));
  H.crate(st, -2.6, 2.6, 0.8, 0.2); H.barrel(st, -2.4, -3.1);
  H.sign(st, g, -9, -3.6, [['DANGER', 90], ['ROCKFALL — MINE CLOSED', 42], ['Keep out.', 42]], 0, 2.1, 1.0, 1.6);
  const ty = H.table(st, -3.5, 4.8, 1.2, 0.7, 'woodDark');
  end(c, out, [-3.5, 4.8, ty + 0.2], [['ammoR', -5, -1.5, st.gy(-5, 0) + 1.3], ['med', -2.4, 3.3], ['relic', -6, -4]]);
}

// ------------------------------------------------------------------ Sky obelisk: a runed spire with a floating crystal
function obelisk(kit, e, out) {
  const c = begin(kit, e, out), { st, g, tick, H, R, y0, kit: K } = c, gh = y0, OH = 14;
  st.put('stone', cylG(6.6, 7.0, 0.3, 8, 1.5), 0, gh + 0.1, 0); st.put('stone', cylG(5.0, 5.4, 0.3, 8, 1.5), 0, gh + 0.4, 0); st.put('stone', cylG(3.4, 3.8, 0.3, 8, 1.5), 0, gh + 0.7, 0);
  st.floor(0, 0, 4.9, 4.9, gh + 0.25); st.floor(0, 0, 3.6, 3.6, gh + 0.55); st.floor(0, 0, 2.5, 2.5, gh + 0.85);
  const rt = K.runeTexture('#7fe8ff', 12); rt.wrapS = THREE.RepeatWrapping; rt.repeat.set(4, 1);
  const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.15, OH, 4, 1), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.8, emissive: 0x112a33, emissiveMap: rt, emissiveIntensity: 1.0 }));
  const [wx, wz] = st.W(0, 0); ob.position.set(wx, gh + 0.85 + OH / 2, wz); ob.rotation.y = Math.PI / 4 - st.phi; ob.castShadow = true; g.add(ob);
  st.put('gold', new THREE.ConeGeometry(0.62, 1.1, 4).rotateY(Math.PI / 4), 0, gh + 0.85 + OH + 0.55, 0); st.colCirc(0, 0, 1.25, gh + 0.85 + OH);
  const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0).scale(0.8, 1.5, 0.8), K.mats.glowCyan); cry.position.set(wx, gh + OH + 3.4, wz); g.add(cry);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.05, 6, 28), K.mats.glowCyan); ring.position.copy(cry.position); g.add(ring);
  const bm = pillar(g, 0x7fe8ff, wx, gh + OH + 4, wz, 0.5, 60, 0.1); const L = H.lantern(st, g, 0, 0, OH + 3.4 + gh, { glow: 'glowCyan', color: 0x7fe8ff, base: 16, dist: 46, day: 0.3, size: 0.001 });
  tick.push((t, n) => { cry.rotation.y = t * 0.8; cry.position.y = gh + OH + 3.4 + Math.sin(t * 1.3) * 0.25; ring.position.y = cry.position.y; ring.rotation.x = t * 0.6; ring.rotation.z = t * 0.4; L(t, n); bm.material.opacity = 0.06 + 0.08 * n; });
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, lx = Math.cos(a) * 9, lz = Math.sin(a) * 9, hh = 1.4 + R() * 1.6, gg = st.gy(lx, lz); st.put('stone', boxG(0.8, hh, 0.5, 1.2), lx, gg + hh / 2 - 0.1, lz, -a, 0, (R() - 0.5) * 0.2); st.colCirc(lx, lz, 0.55, gg + hh); }
  H.rubble(st, 0, 7.5, 6, 3);
  st.put('stone', boxG(0.9, 0.9, 0.9, 1), 2.4, gh + 1.3, 0.0); st.colBox(2.4, 0, 0.45, 0.45, gh + 1.75);
  end(c, out, [2.4, 0, gh + 1.95], [['relic', -2.2, 1.6, gh + 0.9], ['ammoR', 7, 2], ['med', -6, -3]]);
}

export function buildMainRuins2(kit, extras, out) {
  const B = { hut, tower, radio, colossus, mine, obelisk };
  for (const e of extras) { const f = B[e.kind]; if (f) f(kit, e, out); }
}
