// The bag screen (Tab): weapon slots with live ammunition, worn body armour, a backpack grid with weights, story items, the items lying on the
// ground nearby, and a detail panel with the actions for whatever is selected (equip, reload, use, wear, drop, take).
// Icons are rendered once from the real 3D models (the viewmodels and the pickup meshes).
import * as THREE from 'three';
import { ORDER } from './weapons.js';

const ITEM_TXT = {
  med: ['Medkit', 'Restores 70 health. Takes a few seconds to apply: stay out of reach while you use it.'],
  bandage: ['Bandage', 'Quick patch-up: restores 25 health in under two seconds.'],
  armorBag: ['Spare body armour', 'A ballistic vest. Wear it to soak up roughly two thirds of the damage you take, until it is worn out.'],
  relic: ['Golden relic', 'Left behind by the old expedition. Worth keeping. Nothing else on this island shines like it.'],
};
const GUN_TXT = {
  pistol: 'A dependable 9mm sidearm. Light, accurate, easy to carry.',
  rifle: 'Fully automatic 5.56 rifle with a holographic sight. Good at any range up to a couple of hundred metres.',
  smg: 'Compact suppressed 9mm submachine gun. Very fast, short range, shares ammunition with the pistol.',
  shotgun: 'Pump-action 12 gauge. Nine pellets per shot and a heavy shove: devastating up close. Pumps between shots.',
  sniper: 'Bolt-action 7.62 with a variable scope. Hold right-click to look through it. The bullet takes time to arrive and it drops over distance: lead moving targets.',
  revolver: 'Six-shot .357 Magnum. Slow, loud and powerful: one clean hit stops most things that bite.',
  launcher: 'Six-chamber 40mm launcher. Grenades arc, bounce and explode after a moment or on contact. The blast hurts you too: do not fire at your feet.',
};

export function makeInventory(game, { weapons, pickups, ui, audio, $ }) {
  const el = $('bag'), S = weapons.S, W = weapons.WEAPONS, A = weapons.AMMO;
  let sel = null, shown = false, icons = null;

  // ---------------------------------------------------------------- icons
  function makeIcons() {
    const r = game.renderer, out = {}; if (!r) return out;
    const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight(0xdfeaff, 0x40352a, 1.3)); const sun = new THREE.DirectionalLight(0xfff0d8, 2.8); sun.position.set(2, 3, 2.4); sc.add(sun);
    const fill = new THREE.DirectionalLight(0x9db8ff, 0.9); fill.position.set(-2, 1, -1); sc.add(fill); if (weapons.vm.environment) { sc.environment = weapons.vm.environment; sc.environmentIntensity = 0.6; }
    const WPX = 288, HPX = 162, rt = new THREE.WebGLRenderTarget(WPX, HPX, { samples: 4, colorSpace: THREE.SRGBColorSpace }), buf = new Uint8Array(WPX * HPX * 4), cv = document.createElement('canvas'); cv.width = WPX; cv.height = HPX; const cx = cv.getContext('2d'), img = cx.createImageData(WPX, HPX);
    const oldT = r.getRenderTarget(), oldC = new THREE.Color(); r.getClearColor(oldC); const oldA = r.getClearAlpha(), oldAuto = r.autoClear, oldSM = r.shadowMap.autoUpdate;
    const snap = (obj, side) => {
      sc.add(obj); obj.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(obj), c = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3()), asp = WPX / HPX;
      let cam;
      if (side) { const hw = Math.max(sz.z / 2, sz.y / 2 * asp) * 1.18; cam = new THREE.OrthographicCamera(-hw, hw, hw / asp, -hw / asp, 0.1, 20); cam.position.set(c.x + 6, c.y + 1.4, c.z + 0.9); }
      else { const hw = Math.max(sz.x, sz.z, sz.y * 1.2, 0.3) * 0.82; cam = new THREE.OrthographicCamera(-hw * asp / 1.0 * 0.62, hw * asp / 1.0 * 0.62, hw * 0.62, -hw * 0.62, 0.1, 20); cam.position.set(c.x + 2.6, c.y + 2.2, c.z + 3.2); }
      cam.lookAt(c); cam.updateProjectionMatrix();
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.autoClear = true; r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, WPX, HPX, buf);
      for (let y = 0; y < HPX; y++) img.data.set(buf.subarray((HPX - 1 - y) * WPX * 4, (HPX - y) * WPX * 4), y * WPX * 4);
      cx.putImageData(img, 0, 0); sc.remove(obj); return cv.toDataURL('image/png');
    };
    try {
      for (const k of ORDER) {
        const g = weapons.models[k].clone(true), kill = []; g.traverse((o) => { if (o.userData && (o.userData.isHand) || o.visible === false) kill.push(o); }); kill.forEach((o) => o.removeFromParent());
        g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1); out[k] = snap(g, true);
      }
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25 });
      const MM = pickups.models; const mk = (kind, key) => { if (MM[kind]) { const m = new THREE.Mesh(MM[kind], mat); out[key || kind] = snap(m, false); } };
      for (const a in A) mk(A[a].pk, a); mk('med'); mk('bandage'); mk('armor'); mk('relic');
    } catch (e) { console.warn('icons', e); }
    r.setRenderTarget(oldT); r.setClearColor(oldC, oldA); r.autoClear = oldAuto; r.shadowMap.autoUpdate = oldSM; rt.dispose();
    return out;
  }
  const ico = (k) => (icons && icons[k]) ? `<img alt="" src="${icons[k]}">` : '<img alt="">';

  // ---------------------------------------------------------------- content
  const gunLine = (k) => { const w = W[k]; return `${S.mag[k]} / ${S.ammo[w.ammo]} <span style="opacity:.7">${A[w.ammo].name}</span>`; };
  function items() {
    const L = [];
    for (const a in A) if (S.ammo[a] > 0) L.push({ id: 'ammo:' + a, kind: 'ammo', a, name: A[a].name + ' ammo', n: S.ammo[a], icon: a });
    if (S.med) L.push({ id: 'med', kind: 'med', name: 'Medkit', n: S.med, icon: 'med' });
    if (S.bandage) L.push({ id: 'bandage', kind: 'bandage', name: 'Bandage', n: S.bandage, icon: 'bandage' });
    if (S.armorBag) L.push({ id: 'armorBag', kind: 'armorBag', name: 'Body armour', n: S.armorBag, icon: 'armor' });
    if (S.relics) L.push({ id: 'relic', kind: 'relic', name: 'Golden relic', n: S.relics, icon: 'relic' });
    return L;
  }
  function detail() {
    if (!sel) return '<div class="none">Select a weapon or item to see what it does.</div>';
    const open = game.mode === 'open';
    if (sel.startsWith('gun:')) {
      const k = sel.slice(4), w = W[k]; if (!S.have[k]) return '<div class="none">You do not have this weapon.</div>';
      const cur = S.cur === k, spare = S.ammo[w.ammo];
      return `<div class="det">${ico(k)}<div class="nm">${w.name}</div><div class="ds">${GUN_TXT[k]}</div>
        <div class="st"><div>Class <b>${w.cls}</b></div><div>Ammo <b>${A[w.ammo].name}</b></div><div>Damage <b>${w.pellets ? w.pellets + '×' + w.dmg : w.dmg}</b></div><div>Magazine <b>${S.mag[k]}/${w.mag}</b></div><div>Range <b>${w.range} m</b></div><div>Reserve <b>${spare}</b></div></div>
        <div class="acts"><button class="btn p" data-act="equip" data-id="${k}">${cur ? 'Holster' : 'Equip'}</button><button class="btn" data-act="reload" data-id="${k}" ${cur && S.mag[k] < w.mag && spare > 0 ? '' : 'disabled'}>Reload</button><button class="btn" data-act="dropgun" data-id="${k}">Drop</button></div></div>`;
    }
    if (sel === 'armor:worn') return `<div class="det">${ico('armor')}<div class="nm">Body armour (worn)</div><div class="ds">Condition ${Math.round(S.armor)}%. It absorbs about two thirds of the damage from each hit until it wears out.</div><div class="acts"><button class="btn" data-act="takeoff">Take off</button></div></div>`;
    const it = items().find((q) => q.id === sel); if (!it) return '<div class="none">Select a weapon or item to see what it does.</div>';
    if (it.kind === 'ammo') {
      const users = ORDER.filter((k) => W[k].ammo === it.a).map((k) => W[k].name).join(', '), cur = S.cur && W[S.cur].ammo === it.a;
      return `<div class="det">${ico(it.a)}<div class="nm">${it.name}</div><div class="ds">Fits: ${users}.<br>You carry ${it.n}. ${open ? '' : 'Reloading moves rounds from here into the gun.'}</div>
        <div class="acts"><button class="btn p" data-act="reload" data-id="${S.cur || ''}" ${cur && S.mag[S.cur] < W[S.cur].mag ? '' : 'disabled'}>Reload equipped gun</button><button class="btn" data-act="dropitem" data-id="${it.a}">Drop ${A[it.a].pick}</button></div></div>`;
    }
    const [nm, ds] = ITEM_TXT[it.kind];
    const act = it.kind === 'med' ? `<button class="btn p" data-act="use" data-id="med">Use</button>` : it.kind === 'bandage' ? `<button class="btn p" data-act="use" data-id="bandage">Use</button>` : it.kind === 'armorBag' ? `<button class="btn p" data-act="use" data-id="armor">Wear</button>` : '';
    const drop = it.kind === 'relic' ? '' : `<button class="btn" data-act="dropitem" data-id="${it.kind}">Drop</button>`;
    return `<div class="det">${ico(it.icon)}<div class="nm">${nm} ${it.n > 1 ? '×' + it.n : ''}</div><div class="ds">${ds}</div><div class="acts">${act}${drop}</div></div>`;
  }
  function render() {
    const open = game.mode === 'open', hp = game.health;
    $('bagMode').textContent = open ? 'Open World' : 'Story Mode';
    $('bSlots').innerHTML = ORDER.map((k, i) => {
      const w = W[k], has = S.have[k];
      return has ? `<div class="slot ${S.cur === k ? 'cur' : ''} ${sel === 'gun:' + k ? 'sel' : ''}" data-id="gun:${k}">${ico(k)}<div><div class="n">${w.name}</div><small>${w.cls} · ${gunLine(k)}</small></div><span class="key">${i + 1}</span>${S.cur === k ? '<span class="eq">Equipped</span>' : ''}</div>`
        : `<div class="slot empty"><div style="height:52px"></div><div><div class="n">${w.name}</div><small>${w.cls} · empty</small></div><span class="key">${i + 1}</span></div>`;
    }).join('');
    $('bArmor').innerHTML = S.armor > 0
      ? `<div class="slot ${sel === 'armor:worn' ? 'sel' : ''}" data-id="armor:worn">${ico('armor')}<div><div class="n">Body armour</div><small>Condition ${Math.round(S.armor)}%</small><div class="vital"><div class="bar"><i style="width:${S.armor}%;background:#4aa3d9"></i></div></div></div></div>`
      : `<div class="none">No armour worn.${S.armorBag ? ' Use a spare vest from the backpack.' : ''}</div>`;
    const hpp = hp ? hp.hp / hp.max : 1;
    $('bVitals').innerHTML = open ? `<div class="vital"><span>Health</span><div class="bar"><i style="width:100%;background:#f1c27d"></i></div><b>Immortal</b></div><div class="none">Open World: you cannot be killed. Animals can still knock you around.</div>`
      : `<div class="vital"><span>Health</span><div class="bar"><i style="width:${hpp * 100}%;background:linear-gradient(90deg,#d2483c,#6ee08a)"></i></div><b>${hp ? Math.round(hp.hp) : 100}</b></div>`;
    const wgt = weapons.weight(), cap = weapons.capacity(), unl = cap > 5000;
    $('bWeight').textContent = unl ? `${wgt.toFixed(1)} kg` : `${wgt.toFixed(1)} / ${cap} kg`; $('bCapBar').style.width = unl ? '4%' : Math.min(100, wgt / cap * 100) + '%'; $('bCapBar').style.backgroundSize = '300% 100%'; $('bCapBar').style.backgroundPosition = Math.min(100, wgt / cap * 100) + '% 0';
    const L = items(); $('bGrid').innerHTML = L.length ? L.map((q) => `<div class="item ${sel === q.id ? 'sel' : ''}" data-id="${q.id}">${ico(q.icon)}<span class="t">${q.name}</span><span class="c">${q.n}</span></div>`).join('') : '<div class="none" style="grid-column:1/-1">The backpack is empty. Pick up supplies as you explore.</div>';
    if (game.story && game.story.st && game.mode === 'story') {
      const st = game.story.st, got = st.got.filter(Boolean).length + st.put.filter(Boolean).length, SH = ['#ffc46a', '#fff0b0', '#9a86ff', '#ff6a8a', '#4cffd0'];
      const chips = [[st.compass, 'Compass', '#ffd070'], [got > 0, `Sun shards ${got}/5`, SH[Math.max(0, got - 1)] || '#ffd070'], [st.cell, 'Power cell', '#7dffb0'], [st.chip, 'Flight computer', '#6fd8ff'], [st.tool, 'Toolkit', '#ff7a3a'], [st.fuel, 'Aviation fuel', '#ffd24a'], [st.pages.length > 0, `Journal pages ${st.pages.length}/${game.story.pageCount || '?'}`, '#d9c28a']];
      $('bStory').innerHTML = chips.map(([on, t, c]) => `<span class="${on ? '' : 'off'}" style="--c:${c}"><i></i>${t}</span>`).join('');
    }
    $('bDetail').innerHTML = detail();
    const p = game.player.pos, near = pickups.nearby(p.x, p.z, p.y - game.player.eye, 4.2);
    $('bGround').innerHTML = near.length ? near.map((it, i) => `<div class="gr">${ico(it.kind === 'relic' ? 'relic' : AMMO_ICON(it.kind))}<span>${pickups.TYPES[it.kind].name}</span><button class="btn" data-act="take" data-id="${i}">Take</button></div>`).join('') : '<div class="none">Nothing here.</div>';
    el._near = near;
  }
  const AMMO_ICON = (kind) => { for (const a in A) if (A[a].pk === kind) return a; return kind; };

  // ---------------------------------------------------------------- actions
  function act(a, id) {
    const p = game.player.pos, fy = p.y - game.player.eye;
    if (a === 'equip') { if (S.cur === id) weapons.holster(); else weapons.equip(id); audio.pickup('gun'); }
    else if (a === 'reload') { if (id) { if (S.cur !== id) weapons.equip(id, true); close(); weapons.reload(); return; } }
    else if (a === 'use') { close(); setTimeout(() => weapons.useItem(id, game), 40); return; }
    else if (a === 'takeoff') { if (S.armor > 0) { S.armor = 0; S.armorBag++; weapons.touch(); } }
    else if (a === 'dropgun') { const k = weapons.take(id); if (k) { pickups.drop(k, p.x, fy, p.z); ui.toast(W[id].name + ' dropped'); audio.thunk(0.6); } }
    else if (a === 'dropitem') { const key = weapons.take(id === 'ammo' ? id : (A[id] ? id : id === 'armorBag' ? 'armorBag' : id)); if (key) { pickups.drop(key, p.x, fy, p.z); audio.thunk(0.5); } }
    else if (a === 'take') { const it = el._near && el._near[+id]; if (it) { if (weapons.canTake(it.kind)) pickups.take(it); else ui.toast('Your bag is full'); } }
    render();
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (b && !b.disabled) { act(b.dataset.act, b.dataset.id); return; }
    const t = e.target.closest('[data-id]'); if (t && !t.dataset.act) { sel = t.dataset.id; render(); }
    if (e.target.id === 'bagX') close();
  });
  el.addEventListener('dblclick', (e) => {
    const t = e.target.closest('[data-id]'); if (!t || t.dataset.act) return; const id = t.dataset.id;
    if (id.startsWith('gun:')) act('equip', id.slice(4)); else if (id === 'med' || id === 'bandage') act('use', id); else if (id === 'armorBag') act('use', 'armor');
  });
  $('bagX').addEventListener('click', () => close());
  let closeFn = null;
  function close() { if (closeFn) closeFn(); }
  return {
    get shown() { return shown; },
    onClose(fn) { closeFn = fn; },
    open() { if (!icons) icons = makeIcons(); if (!sel && S.cur) sel = 'gun:' + S.cur; shown = true; render(); el.classList.remove('hidden'); },
    hide() { shown = false; el.classList.add('hidden'); },
    render, select(id) { sel = id; },
  };
}
