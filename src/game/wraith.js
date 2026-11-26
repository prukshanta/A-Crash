// Wraiths: the restless dead of Verdant Isle. They only wake where the story says (haunted ground, the dark jungle, the old mine).
// They glide towards you, freeze while you look at them, burn away in torch light or under gunfire, and drain your health on touch.
import * as THREE from 'three';
import { groundH } from './world.js';
import { buildFigure } from './haunt.js';

const TAU = Math.PI * 2;

export function makeWraiths(game) {
  const { scene, player, audio } = game;
  const list = [], zones = [];
  const out = { list, zones, kills: 0, onKill: null, active: 0, nearest: 1e9 };
  const rnd = Math.random;

  function make() {
    const fig = buildFigure(); fig.root.scale.setScalar(0.96 + rnd() * 0.14); scene.add(fig.root);
    fig.mat.emissive.setHex(0x1b2a3c); fig.mat.color.setHex(0x0a0e14);
    const w = { kind: 'wraith', cfg: { name: 'Wraith' }, fig, x: 0, z: 0, y: 0, hp: 3, max: 3, dead: true, vis: 0, cd: 0, respawn: rnd() * 6, home: null, ph: rnd() * 9, hurt: 0, boss: false, hitS: [] };
    w.hitSpheres = (o) => { if (w.dead || w.vis < 0.3) return; const s = fig.root.scale.y; o.push([w.x, w.y + 1.1 * s, w.z, 0.62 * s, 0], [w.x, w.y + 2.4 * s, w.z, 0.32 * s, 1]); };
    w.damage = (dmg, fx, fz, head) => { if (w.dead) return; w.hp -= head ? dmg * 0.5 : dmg * 0.34; w.jolt = 0.5; w.hurt = 0.4; if (w.hp <= 0) dissolve(w, true); };
    list.push(w); return w;
  }
  function dissolve(w, killed) {
    w.dead = true; w.respawn = killed ? 14 + rnd() * 10 : 5 + rnd() * 5; w.hp = w.max;
    if (killed) { out.kills++; audio.snap((rnd() - 0.5), 0.5); if (out.onKill) out.onKill(w); }
  }
  function placeNear(w, z) {
    const px = player.pos.x, pz = player.pos.z;
    for (let k = 0; k < 14; k++) {
      const behind = rnd() < 0.65, a = behind ? Math.atan2(Math.cos(player.yaw), Math.sin(player.yaw)) + (rnd() - 0.5) * 2.4 : rnd() * TAU, r = 18 + rnd() * 14, x = px + Math.cos(a) * r, zz = pz + Math.sin(a) * r;
      if (Math.hypot(x - z.x, zz - z.z) > z.r) continue;
      w.x = x; w.z = zz; w.y = groundH(x, zz); return true;
    }
    return false;
  }
  /** a haunted patch of ground: n wraiths wake whenever the player is within zone.r of its centre */
  out.addZone = (zn, n = 3) => { const z = { ...zn, n, ws: [] }; for (let i = 0; i < n; i++) { const w = make(); w.home = z; z.ws.push(w); } zones.push(z); return z; };
  out.clearZone = (z) => { for (const w of z.ws) { w.dead = true; w.respawn = 1e9; w.fig.set(0); } z.off = true; };
  out.reset = () => { for (const w of list) { w.dead = true; w.respawn = 2 + rnd() * 4; w.fig.set(0); } };
  out.targets = () => list;

  out.update = (dt, st) => {
    const px = player.pos.x, pz = player.pos.z, f0 = -Math.sin(player.yaw), f1 = -Math.cos(player.yaw), dim = game.dimension || 0;
    let near = 1e9, act = 0;
    for (const z of zones) {
      const inside = !z.off && !dim && st.alive && Math.hypot(px - z.x, pz - z.z) < z.r;
      z.inside = inside;
      for (const w of z.ws) {
        if (w.dead) {
          w.vis = Math.max(0, w.vis - dt * 2); if (w.vis <= 0.01) w.fig.set(0); else w.fig.set(w.vis * 0.85);
          if (inside && (w.respawn -= dt) <= 0 && placeNear(w, z)) { w.dead = false; w.hp = w.max; w.vis = 0; w.cd = 1.5; }
          continue;
        }
        act++;
        if (!inside) { w.vis = Math.max(0, w.vis - dt * 0.8); w.fig.set(w.vis * 0.85); if (w.vis <= 0.02) { w.dead = true; w.respawn = 3; } continue; }
        const dx = px - w.x, dz = pz - w.z, d = Math.hypot(dx, dz) || 1, dot = (dx * f0 + dz * f1) / d;
        near = Math.min(near, d);
        w.vis = Math.min(1, w.vis + dt * 0.8); w.cd -= dt; w.hurt = Math.max(0, w.hurt - dt);
        const looked = dot > 0.5 && d > 2.5, lit = player.flash && d < 13 && dot > 0.9;
        if (lit) { w.hp -= dt * 0.8; w.hurt = 0.2; if (w.hp <= 0) { dissolve(w, true); continue; } }
        w.jolt = (w.jolt || 0) - dt; w.lunge = (w.lunge || 0) - dt; w.gap = (w.gap || 0) + dt;
        let speed;
        if (lit) speed = 0.4;
        else if (looked) { speed = 0; w.watched = (w.watched || 0) + dt; w.gap = 0; }      // frozen, but twitching: it is only waiting for you to look away
        else {
          speed = (3.2 + 1.3 * (st.night || 0)) * (d < 8 ? 1.3 : 1);
          if (w.watched > 0.4 && w.jolt <= 0 && d > 4) { const j = Math.min(d - 2.2, 2.2 + rnd() * 2.2); w.x += dx / d * j; w.z += dz / d * j; w.jolt = 0.9; w.vis = 0.35; audio.snap(-(dx * -f1 + dz * f0) / d, 0.9); if (d < 16) audio.whisper(-(dx * -f1 + dz * f0) / d, 1.1); w.shudder = 0.3; }
          if (d < 7.5 && w.lunge <= -2.5 && rnd() < dt * 1.4) { w.lunge = 0.7; audio.snap(0, 1); audio.breath(-(dx * -f1 + dz * f0) / d, 1.2); }
          if (w.lunge > 0) speed = 8.5;
          w.watched = 0;
        }
        if (d > 1.5 && speed > 0) { w.x += dx / d * speed * dt; w.z += dz / d * speed * dt; }
        w.y += (groundH(w.x, w.z) - w.y) * Math.min(1, dt * 8);
        // the closer it gets the worse it gets: dread climbs, one shriek and a face in your own screen
        if (d < 11 && game.haunt) game.haunt.E = Math.max(game.haunt.E, 0.75 + (11 - d) * 0.02);
        if (d < 5.5 && !w.shrieked && st.alive) { w.shrieked = true; audio.shriek(-(dx * -f1 + dz * f0) / d, 1); if (game.haunt) { game.haunt.shake = Math.max(game.haunt.shake, 0.1); if ((out.faceCd = (out.faceCd || 0)) <= 0) { game.haunt.flashFace(0.32, 0.1); out.faceCd = 22; } } }
        if (d > 16) w.shrieked = false;
        if (d < 1.9 && w.cd <= 0 && st.alive) { w.cd = 1.4; if (game.hurt) game.hurt(20, w.x, w.z, 'wraith'); audio.stinger(0.7); audio.shriek(0, 0.8); if (game.haunt) game.haunt.shake = Math.max(game.haunt.shake, 0.16); dissolve(w, false); w.vis = 0.2; continue; }
        const bob = Math.sin(st.t * 1.6 + w.ph) * 0.12;
        w.shudder = Math.max(0, (w.shudder || 0) - dt); const jit = looked ? 0.05 : 0, sh = w.shudder > 0 ? 0.18 : 0;
        w.fig.root.position.set(w.x + (rnd() - 0.5) * (jit + sh), w.y + 0.2 + bob, w.z + (rnd() - 0.5) * (jit + sh)); w.fig.root.rotation.y = Math.atan2(dx, dz) + (looked ? (rnd() - 0.5) * 0.12 : 0); w.fig.root.rotation.x = looked ? 0 : 0.12 + Math.min(0.3, speed * 0.04);
        w.fig.root.scale.setScalar(w.sc || (w.sc = 1.0 + rnd() * 0.18));
        const flick = w.hurt > 0 ? 0.35 + 0.65 * Math.abs(Math.sin(st.t * 40)) : 1;
        w.fig.set(Math.min(1, w.vis) * 0.95 * flick * (looked ? 0.65 + 0.35 * Math.abs(Math.sin(st.t * 23 + w.ph)) : 1));
        if (d < 14 && (w.whisper = (w.whisper || 0) - dt) <= 0) { w.whisper = 3 + rnd() * 3; audio.whisper(-(dx * -f1 + dz * f0) / d, 0.8); }
      }
    }
    out.nearest = near; out.active = act;
    if (act > 0 && game.haunt) game.haunt.E = Math.max(game.haunt.E, 0.45);
  };
  return out;
}
