// Creature Lab: a preview page for imported models (served by the Next.js app at /lab).
// Drop a .glb on it and see - exactly as the game will place it - the size, which way it faces, which animation clips it has and which clip
// the game would play for idle / walk / run ...; then copy the generated `model: { ... }` block into the creature's file.
// Uses the same makeTemplate() / instantiate() as the game, so what you see here is what you get in the world.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SPECIES } from '../animal_geo.js';
import { makeMaterial } from '../animal_mat.js';
import { CREATURES, ANIMALS, DINOS, lookOf } from './index.js';
import { MODEL_DEFAULTS, ROLES, makeTemplate, instantiate, parseBuffer, beginFrame } from './model_runtime.js';

const css = `
.lab{position:fixed;inset:0;display:flex;font:13px/1.4 system-ui,sans-serif;color:#e8eef0;background:#12181b}
.lab canvas{flex:1;min-width:0;display:block}
.lab .panel{width:360px;overflow:auto;padding:14px 16px;background:#1b2327;border-left:1px solid #2c383d}
.lab h1{font-size:16px;margin:0 0 2px}.lab h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8fb3a3;margin:16px 0 6px}
.lab p{margin:4px 0;color:#a9b8bd}.lab label{display:flex;align-items:center;gap:8px;margin:5px 0}.lab label>span{width:92px;color:#a9b8bd}
.lab select,.lab input[type=number],.lab input[type=text]{flex:1;min-width:0;background:#0f1417;color:#e8eef0;border:1px solid #33454c;border-radius:5px;padding:4px 6px}
.lab button{background:#2d4a3e;color:#e8eef0;border:1px solid #3f6a58;border-radius:5px;padding:5px 9px;cursor:pointer}.lab button:hover{background:#376052}
.lab .drop{border:2px dashed #3f6a58;border-radius:8px;padding:16px;text-align:center;color:#a9b8bd;cursor:pointer}.lab .drop.on{background:#22372f;color:#fff}
.lab pre,.lab input{user-select:text;-webkit-user-select:text}.lab pre{background:#0f1417;border:1px solid #33454c;border-radius:6px;padding:8px;white-space:pre-wrap;word-break:break-word;margin:6px 0;color:#cfe8dc}
.lab .row{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0}.lab .err{color:#ff9d8a}.lab .ok{color:#8fe0b0}.lab .map{display:grid;grid-template-columns:62px 1fr;gap:3px 8px;align-items:center}
`;

export function startLab(host) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const wrap = document.createElement('div'); wrap.className = 'lab'; host.appendChild(wrap);
  const cv = document.createElement('canvas'); wrap.appendChild(cv);
  const panel = document.createElement('div'); panel.className = 'panel'; wrap.appendChild(panel);

  // ------------------------------------------------------------------ scene
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b2a30);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200); camera.position.set(5.5, 3.2, 6.5);
  const controls = new OrbitControls(camera, cv); controls.target.set(0, 1, 0); controls.update();
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x4a5a40, 1.5)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(4, 8, 5); scene.add(sun);
  scene.add(new THREE.GridHelper(24, 24, 0x5d7a70, 0x30443e));
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.02, 0), 3.2, 0xff5a4a, 0.4, 0.22); scene.add(arrow);   // +x = "forward" in the game
  const person = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: 0x8a949a })); person.position.set(-2.6, 0.85, 3); scene.add(person);   // 1.7 m scale reference
  const modelHolder = new THREE.Group(), builtHolder = new THREE.Group(); builtHolder.position.z = -3.4; scene.add(modelHolder, builtHolder);

  // ------------------------------------------------------------------ state
  const all = [...ANIMALS, ...DINOS];
  const S = { id: 'horse', gltf: null, fileName: '', cfg: { ...MODEL_DEFAULTS, anim: {}, offset: [0, 0, 0] }, body: null, tpl: null, role: 'idle', speed: 0, a: null, builtIn: null, showBuilt: true, error: '' };
  const def = () => CREATURES[S.id];

  function buildBuiltIn() {
    if (S.builtIn) { builtHolder.remove(S.builtIn); S.builtIn = null; }
    if (!S.showBuilt) return;
    const look = lookOf(S.id), sp = SPECIES[look](0), mat = makeMaterial(look, 0, 0.3), mesh = new THREE.Mesh(sp.geo, mat); mesh.frustumCulled = false;
    S.builtIn = mesh; builtHolder.add(mesh);
  }
  function fakeCreature() {
    const d = def(), sp = SPECIES[lookOf(S.id)](0);
    S.a = { x: 0, y: 0, z: 0, scale: 1, dist: 0, speed: 0, state: 'idle', dead: false, cfg: d.stats, mesh: { castShadow: true }, sp };
  }
  function rebuild() {
    if (S.body) { modelHolder.remove(S.body.root); S.body = null; } S.tpl = null; S.error = '';
    fakeCreature();
    if (S.gltf) {
      try {
        const sp = S.a.sp; S.tpl = makeTemplate(S.gltf, { ...S.cfg, anim: { ...S.cfg.anim } }, { length: sp.len, height: def().height || sp.height || sp.len * 0.7 });
        S.body = instantiate(S.tpl); modelHolder.add(S.body.root);
      } catch (e) { S.error = String(e.message || e); }
    }
    buildBuiltIn(); play(S.role); draw();
  }
  function play(role) {
    S.role = role; const a = S.a, st = def().stats; a.dead = role === 'death'; a.state = role === 'attack' ? 'attack' : role === 'graze' ? 'graze' : role === 'alert' ? 'alert' : 'idle';
    a.speed = role === 'walk' ? st.walk : role === 'run' ? st.run : 0; S.speed = a.speed; const sl = panel.querySelector('#spd'); if (sl) sl.value = a.speed;
  }

  // ------------------------------------------------------------------ panel
  const E = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); for (const k of kids) n.append(k); return n; };
  const num = (v) => (v === '' || v == null || Number.isNaN(+v) ? null : +v);
  function snippet() {
    const c = S.cfg, L = [], q = (v) => (typeof v === 'string' ? `'${v}'` : JSON.stringify(v));
    L.push(`    file: '${S.fileName || 'my_model.glb'}',`);
    for (const k of ['facing', 'fit', 'size', 'scale', 'yaw', 'offset', 'walkSpeed', 'runSpeed', 'inPlace', 'fade', 'shadows']) if (JSON.stringify(c[k]) !== JSON.stringify(MODEL_DEFAULTS[k])) L.push(`    ${k}: ${q(c[k])},`);
    const an = Object.entries(c.anim).filter(([, v]) => v); if (an.length) L.push(`    anim: { ${an.map(([r, n]) => `${r}: '${n}'`).join(', ')} },`);
    return `  model: {\n${L.join('\n')}\n  },`;
  }
  function draw() {
    const keepScroll = panel.scrollTop; panel.textContent = '';
    panel.append(E('h1', { textContent: 'Creature Lab' }), E('p', { textContent: 'Preview an imported model next to the built-in creature. The red arrow is the direction the game treats as forward; the grey figure is 1.7 m tall.' }));
    // creature
    panel.append(E('h2', { textContent: '1 · Which creature is it for?' }));
    const sel = E('select'); for (const d of all) sel.append(E('option', { value: d.id, textContent: d.id + (d.stats.name ? ' (' + d.stats.name + ')' : ''), selected: d.id === S.id }));
    sel.onchange = () => { S.id = sel.value; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: 'Creature' }), sel));
    const cb = E('input', { type: 'checkbox', checked: S.showBuilt }); cb.onchange = () => { S.showBuilt = cb.checked; buildBuiltIn(); }; panel.append(E('label', {}, E('span', { textContent: 'Built-in' }), cb, E('span', { textContent: 'show it behind the model', style: 'width:auto' })));
    // file
    panel.append(E('h2', { textContent: '2 · Drop your .glb file' }));
    const drop = E('div', { className: 'drop', textContent: S.gltf ? `Loaded: ${S.fileName}  (drop another to replace)` : 'Drop a .glb here, or click to choose' });
    const inp = E('input', { type: 'file', accept: '.glb,.gltf', style: 'display:none' });
    const take = async (f) => { if (!f) return; try { S.gltf = await parseBuffer(await f.arrayBuffer()); S.fileName = f.name; S.error = ''; } catch (e) { S.gltf = null; S.error = 'Could not read that file: ' + (e.message || e); } if (S.gltf) rebuild(); else draw(); };
    drop.onclick = () => inp.click(); inp.onchange = () => take(inp.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); }; drop.ondragleave = () => drop.classList.remove('on'); drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); take(e.dataTransfer.files[0]); };
    panel.append(drop, inp);
    if (S.error) panel.append(E('p', { className: 'err', textContent: S.error }));
    if (S.tpl) {
      const t = S.tpl, sz = t.size;
      panel.append(E('p', { className: 'ok', textContent: `Fitted size in the game: ${sz.x.toFixed(2)} m long, ${sz.y.toFixed(2)} m tall, ${sz.z.toFixed(2)} m wide.` }));
      // placement
      panel.append(E('h2', { textContent: '3 · Placement' }));
      const opt = (k, label, values) => { const s = E('select'); for (const v of values) s.append(E('option', { value: v, textContent: v, selected: S.cfg[k] === v })); s.onchange = () => { S.cfg[k] = s.value; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: label }), s)); };
      const field = (k, label, ph, idx) => { const i = E('input', { type: 'number', step: '0.05', placeholder: ph, value: idx == null ? (S.cfg[k] ?? '') : S.cfg[k][idx] }); i.onchange = () => { if (idx == null) S.cfg[k] = num(i.value) ?? (k === 'scale' ? 1 : null); else S.cfg[k][idx] = num(i.value) ?? 0; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: label }), i)); };
      opt('facing', 'Model faces', ['+z', '-z', '+x', '-x']); opt('fit', 'Fit by', ['length', 'height', 'none']);
      field('size', 'Size (m)', 'auto: same as built-in'); field('scale', 'Extra scale', '1'); field('yaw', 'Extra turn °', '0');
      field('offset', 'Forward (m)', '0', 0); field('offset', 'Up (m)', '0', 1); field('offset', 'Sideways (m)', '0', 2);
      const ip = E('input', { type: 'checkbox', checked: S.cfg.inPlace }); ip.onchange = () => { S.cfg.inPlace = ip.checked; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: 'Keep in place' }), ip, E('span', { textContent: 'remove sliding from walk cycles', style: 'width:auto' })));
      // animation
      panel.append(E('h2', { textContent: '4 · Animation' }));
      if (!t.clipNames.length) panel.append(E('p', { textContent: 'This file has no animation clips. It will be shown still, with the game\'s own gentle bounce while moving.' }));
      else {
        panel.append(E('p', { textContent: `Clips in the file: ${t.clipNames.join(', ')}` }));
        const map = E('div', { className: 'map' });
        for (const r of ROLES) {
          const s = E('select'); s.append(E('option', { value: '', textContent: t.roleNames[r] && !S.cfg.anim[r] ? `auto: ${t.roleNames[r]}` : S.cfg.anim[r] ? '(auto)' : '(none)' }));
          for (const n of t.clipNames) s.append(E('option', { value: n, textContent: n, selected: S.cfg.anim[r] === n }));
          s.onchange = () => { if (s.value) S.cfg.anim[r] = s.value; else delete S.cfg.anim[r]; rebuild(); };
          map.append(E('b', { textContent: r }), s);
        }
        panel.append(map);
        for (const n of t.notes) panel.append(E('p', { className: 'err', textContent: n }));
        const row = E('div', { className: 'row' }); for (const r of ROLES) { const b = E('button', { textContent: '▶ ' + r }); b.onclick = () => { play(r); if (S.body) S.body.cur = null; }; row.append(b); } panel.append(row);
        const sp = E('input', { type: 'range', id: 'spd', min: 0, max: Math.max(8, def().stats.run * 1.2), step: 0.1, value: S.speed, style: 'flex:1' }); sp.oninput = () => { S.a.speed = +sp.value; S.speed = +sp.value; S.a.dead = false; if (S.a.speed > 0.3) S.a.state = 'wander'; };
        panel.append(E('label', {}, E('span', { textContent: 'Speed m/s' }), sp));
      }
      // output
      panel.append(E('h2', { textContent: '5 · Put it in the game' }));
      panel.append(E('p', { textContent: `1. Copy ${S.fileName} into  public/models/`, }), E('p', { textContent: `2. In  src/game/creatures/${S.id}.js  replace the  model: { ... }  block with:` }));
      const code = E('pre', { textContent: snippet() }); panel.append(code);
      const cp = E('button', { textContent: 'Copy block' }); cp.onclick = async () => { try { await navigator.clipboard.writeText(snippet()); cp.textContent = 'Copied'; } catch { cp.textContent = 'Select and copy manually'; } }; panel.append(cp);
      panel.append(E('p', { textContent: '3. Reload the game. If anything is wrong with the file the built-in animal is used and the browser console says why.' }));
    }
    panel.scrollTop = keepScroll;
  }

  // ------------------------------------------------------------------ loop
  let raf = 0, last = performance.now(), t0 = last, dead = false;
  const resize = () => { const w = cv.clientWidth, h = cv.clientHeight; renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const loop = (now) => {
    if (dead) return; raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; resize();
    camera.updateMatrixWorld(); beginFrame(camera);
    if (S.body) S.body.update(S.a, dt);
    if (S.builtIn) { const u = S.builtIn.material.userData.u, k = Math.min(1, S.speed / 3.2) * (S.speed > 4.5 ? 1.15 : 1); u.uPh.value = (u.uPh.value + S.speed / 2.2 * dt * 0.5) % 1; u.uAmp.value += (k - u.uAmp.value) * Math.min(1, dt * 8); u.uTimeA.value = (now - t0) / 1000; }
    renderer.render(scene, camera);
  };
  window.__lab = { S, rebuild, play, load: async (buf, name) => { S.gltf = await parseBuffer(buf); S.fileName = name; rebuild(); } };
  rebuild(); raf = requestAnimationFrame(loop);
  return () => { dead = true; cancelAnimationFrame(raf); renderer.dispose(); wrap.remove(); style.remove(); };
}
