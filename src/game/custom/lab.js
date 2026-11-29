// Models Lab: a preview page for your own cars, bikes, trucks, birds, stones, grass and ground textures (served by the Next.js app at /models).
// Drop a file on it and see - fitted exactly as the game fits it - size, facing and wheels; then copy the generated block into the matching file of src/game/custom/.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { MODEL_DEFAULTS, parseBuffer } from '../creatures/model_runtime.js';
import { fitModel, findWheels, bakeParts, loadImage } from './runtime.js';
import { VEHICLE_GUIDE } from './vehicles.js';
import { fitRock } from './rocks_runtime.js';
import { fitGrass } from './grass_runtime.js';
import { buildRockVariants } from '../props.js';
import { birdGeometry } from '../fauna.js';

const css = `
.lab{position:fixed;inset:0;display:flex;font:13px/1.4 system-ui,sans-serif;color:#e9eaee;background:#101114}
.lab canvas{flex:1;min-width:0;display:block}
.lab .panel{width:380px;overflow:auto;padding:14px 16px;background:#17181d;border-left:1px solid #2a2c34}
.lab h1{font-size:16px;margin:0 0 2px}.lab h2{font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#9aa0b0;margin:16px 0 6px}
.lab p{margin:4px 0;color:#a5a9b6}.lab label{display:flex;align-items:center;gap:8px;margin:5px 0}.lab label>span{width:96px;color:#a5a9b6}
.lab select,.lab input[type=number],.lab input[type=text]{flex:1;min-width:0;background:#0d0e11;color:#e9eaee;border:1px solid #33363f;border-radius:5px;padding:4px 6px}
.lab button{background:#2a2d37;color:#e9eaee;border:1px solid #3d414d;border-radius:5px;padding:5px 9px;cursor:pointer}.lab button:hover{background:#363a47}
.lab .drop{border:2px dashed #3d414d;border-radius:8px;padding:16px;text-align:center;color:#a5a9b6;cursor:pointer}.lab .drop.on{background:#21232b;color:#fff}
.lab pre,.lab input{user-select:text;-webkit-user-select:text}.lab pre{background:#0d0e11;border:1px solid #33363f;border-radius:6px;padding:8px;white-space:pre-wrap;word-break:break-word;margin:6px 0;color:#d6d9e2}
.lab .err{color:#ff9d8a}.lab .ok{color:#9fe0b4}
`;

const CATS = {
  car: { label: 'Car (the jeep)', kind: 'vehicle' }, bike: { label: 'Dirt bike', kind: 'vehicle' }, truck: { label: 'Monster truck', kind: 'vehicle' },
  world: { label: 'Bird - over world', kind: 'bird' }, dino: { label: 'Bird - dinosaur world', kind: 'bird' },
  rock: { label: 'Stone', kind: 'rock' }, grass: { label: 'Grass tuft', kind: 'grass' }, land: { label: 'Ground texture', kind: 'land' },
};
const TILE = { grass: 3.7, forest: 3.7, rock: 3.2, sand: 3.1, snow: 4.3, dirt: 3.7 };

export function startModelsLab(host) {
  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const wrap = document.createElement('div'); wrap.className = 'lab'; host.appendChild(wrap);
  const cv = document.createElement('canvas'); wrap.appendChild(cv);
  const panel = document.createElement('div'); panel.className = 'panel'; wrap.appendChild(panel);

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x1a1c22);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 300); camera.position.set(6, 3.4, 7);
  const controls = new OrbitControls(camera, cv); controls.target.set(0, 0.9, 0); controls.update();
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x4a4a48, 1.5)); const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(4, 8, 5); scene.add(sun);
  const grid = new THREE.GridHelper(24, 24, 0x5a5e6c, 0x30333c); scene.add(grid);
  const arrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.02, 0), 3.2, 0xff5a4a, 0.4, 0.22); scene.add(arrow);   // +x = forward in the game
  const person = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2, 4, 10), new THREE.MeshStandardMaterial({ color: 0x8a949a })); person.position.set(-3.4, 0.85, 3); scene.add(person);    // 1.7 m scale reference
  const holder = new THREE.Group(); scene.add(holder);

  const S = {
    cat: 'car', gltf: null, fileName: '', img: null, imgUrl: '', error: '', info: '', layer: 'grass',
    v: { facing: MODEL_DEFAULTS.facing, fit: 'length', size: null, scale: 1, yaw: 0, offset: [0, 0, 0] },
    b: { facing: '+z', size: 1, scale: 1, yaw: 0 },
    r: { size: 2, sink: 0.12, look: 'game', yaw: true, flatten: 1 },
    g: { look: 'game', height: 1, width: 1 },
    l: { repeat: 1, tint: null, bump: 1 },
  };
  const kind = () => CATS[S.cat].kind;
  const clearHolder = () => { for (const c of holder.children.slice()) { holder.remove(c); c.traverse((o) => { if (o.geometry && !o.userData.keep) o.geometry.dispose(); }); } };
  const stdMat = (c = 0x8a8780) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, vertexColors: false });
  const label = (txt, x, y, z) => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#d6d9e2'; g.font = '28px sans-serif'; g.textAlign = 'center'; g.fillText(txt, 128, 40); const t = new THREE.CanvasTexture(c); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); sp.scale.set(2, 0.5, 1); sp.position.set(x, y, z); return sp; };

  // ------------------------------------------------------------------ preview
  function rebuild() {
    clearHolder(); S.error = ''; S.info = ''; person.visible = kind() !== 'land' && kind() !== 'grass'; arrow.visible = kind() === 'vehicle' || kind() === 'bird'; grid.visible = kind() !== 'land';
    try {
      if (kind() === 'vehicle' && S.gltf) {
        const gd = VEHICLE_GUIDE[S.cat], v = S.v;
        const body = fitModel(S.gltf, { ...MODEL_DEFAULTS, file: S.fileName, facing: v.facing, fit: v.fit, size: v.size, scale: v.scale, yaw: v.yaw, offset: v.offset }, { length: gd.length, height: gd.height }).body;
        holder.add(body.root); body.root.updateMatrixWorld(true);
        for (const [x, z] of gd.wheels) { const w = new THREE.Mesh(new THREE.CylinderGeometry(gd.radius, gd.radius, 0.25, 20), new THREE.MeshBasicMaterial({ color: 0x4aa3ff, wireframe: true, transparent: true, opacity: 0.6 })); w.rotation.x = Math.PI / 2; w.position.set(x, gd.radius, z); holder.add(w); }
        const sz = new THREE.Box3().setFromObject(body.root).getSize(new THREE.Vector3());
        const found = findWheels(body.root, gd.wheels.map(([x, z]) => ({ x, z })));
        S.info = `Fitted: ${sz.x.toFixed(2)} m long, ${sz.y.toFixed(2)} m tall, ${sz.z.toFixed(2)} m wide (built-in: ${gd.length} m long). Wheels: ${found ? 'all ' + found.length + ' found - they will spin and steer' : 'not all found - they will stay still (name them wheel_fl, wheel_fr, wheel_rl, wheel_rr; bike: wheel_f, wheel_r)'}. Blue rings = the physics wheels.`;
        controls.target.set(0, gd.height / 2, 0);
      } else if (kind() === 'bird' && S.gltf) {
        const b = S.b, { body } = fitModel(S.gltf, { ...MODEL_DEFAULTS, file: S.fileName, facing: b.facing, fit: 'length', size: b.size, scale: b.scale, yaw: b.yaw, offset: [0, 0, 0] }, { length: 1, height: 0.3 });
        body.root.position.y = 1.2; holder.add(body.root);
        const ref = new THREE.Mesh(birdGeometry(S.cat === 'dino' ? 'pterosaur' : 'bird').rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x777f90, side: THREE.DoubleSide })); ref.position.set(0, 1.2, -2.6); ref.scale.setScalar(S.cat === 'dino' ? 2.3 : 1); holder.add(ref, label('built-in', 0, 2.2, -2.6));
        const sz = new THREE.Box3().setFromObject(body.root).getSize(new THREE.Vector3());
        S.info = `Fitted: ${sz.x.toFixed(2)} m long, ${sz.z.toFixed(2)} m wide. The grey bird behind is the built-in one. In the game the model is multiplied by the flock's scale and each bird's random size.`;
        controls.target.set(0, 1.2, -1);
      } else if (kind() === 'rock' && S.gltf) {
        const r = fitRock(S.gltf, S.r, stdMat());
        for (const p of r.parts) { const m = new THREE.Mesh(p.geo, S.r.look === 'file' ? p.mat : stdMat()); holder.add(m); }
        const ref = new THREE.Mesh(buildRockVariants(stdMat())[0].lods[0].parts[0].geo.clone(), stdMat(0x6f6d68)); ref.position.x = 3.6; ref.geometry.userData = {}; holder.add(ref, label('built-in', 3.6, 2.2, 0));
        S.info = `${Math.round(r.tris)} triangles. In the game each rock is scaled 0.5x to 4x and turned randomly, ${S.r.look === 'file' ? 'keeping your materials' : 'with the game\'s stone texture and moss painted over it'}.`;
        controls.target.set(1.4, 0.8, 0);
      } else if (kind() === 'grass' && S.gltf) {
        const g = fitGrass(S.gltf, S.g), h = 0.3 * S.g.height, mat = S.g.look === 'file' ? new THREE.MeshStandardMaterial({ color: g.mat.color || 0xffffff, map: g.mat.map || null, vertexColors: true, side: THREE.DoubleSide, alphaTest: g.mat.alphaTest || 0 }) : new THREE.MeshStandardMaterial({ color: 0x4a8a2a, side: THREE.DoubleSide });
        for (let i = 0; i < 25; i++) { const m = new THREE.Mesh(g.geo, mat); m.userData.keep = true; m.scale.set(h * S.g.width, h, h * S.g.width); m.position.set(((i % 5) - 2) * 0.35, 0, (Math.floor(i / 5) - 2) * 0.35 + 0.0); m.rotation.y = i * 1.7; holder.add(m); }
        const bl = new THREE.BufferGeometry(); bl.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.5, 0, 0.3, 0.5, 0, 0, 1, 0], 3)); bl.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); bl.computeVertexNormals();
        const ref = new THREE.Mesh(bl, new THREE.MeshStandardMaterial({ color: 0x777f90, side: THREE.DoubleSide })); ref.scale.set(0.05, 0.3, 0.05); ref.position.set(2.4, 0, 0); holder.add(ref, label('one built-in blade', 2.4, 0.7, 0));
        S.info = `${Math.round(g.tris)} triangles per tuft (limit 64). Shown 25 times at the game's blade height (0.3 m x height).`;
        controls.target.set(0.8, 0.2, 0);
      } else if (kind() === 'land' && S.img) {
        const t = new THREE.CanvasTexture(S.img); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        const rep = Math.max(1, Math.round(S.l.repeat || 1)), tiles = 3; t.repeat.set(tiles * rep, tiles * rep);
        const col = new THREE.Color(S.l.tint == null ? 0xffffff : S.l.tint);
        const m = new THREE.Mesh(new THREE.PlaneGeometry(TILE[S.layer] * tiles, TILE[S.layer] * tiles), new THREE.MeshStandardMaterial({ map: t, color: col })); m.rotation.x = -Math.PI / 2; holder.add(m);
        S.info = `${S.img.naturalWidth} x ${S.img.naturalHeight} px (shrunk to 512 x 512 in the game). Shown ${tiles} x ${tiles} game tiles (${(TILE[S.layer] * tiles).toFixed(1)} m across, one tile = ${TILE[S.layer]} m, picture repeated ${rep}x inside it). Check that it has no visible seams.`;
        controls.target.set(0, 0, 0); camera.position.set(8, 9, 10);
      }
    } catch (e) { S.error = String((e && e.message) || e); }
    draw();
  }

  // ------------------------------------------------------------------ panel
  const E = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); for (const k of kids) n.append(k); return n; };
  const num = (v) => (v === '' || v == null || Number.isNaN(+v) ? null : +v);
  const q = (v) => (typeof v === 'string' ? `'${v}'` : JSON.stringify(v));
  function snippet() {
    const f = S.fileName || (kind() === 'land' ? 'my-ground.jpg' : 'my-model.glb'), L = [];
    const add = (k, v, d) => { if (JSON.stringify(v) !== JSON.stringify(d)) L.push(`    ${k}: ${q(v)},`); };
    if (kind() === 'vehicle') { L.push(`    file: '${f}',`); add('facing', S.v.facing, '+z'); add('fit', S.v.fit, 'length'); add('size', S.v.size, null); add('scale', S.v.scale, 1); add('yaw', S.v.yaw, 0); add('offset', S.v.offset, [0, 0, 0]); return `  ${S.cat}: {\n    ...BASE,\n${L.join('\n')}\n  },`; }
    if (kind() === 'bird') { L.push(`    file: '${f}',`); add('facing', S.b.facing, '+z'); add('size', S.b.size, 1); add('scale', S.b.scale, 1); add('yaw', S.b.yaw, 0); return `  ${S.cat}: {\n    ...BASE,\n${L.join('\n')}\n  },`; }
    if (kind() === 'rock') { L.push(`  file: '${f}',`); add('size', S.r.size, 2); add('sink', S.r.sink, 0.12); add('look', S.r.look, 'game'); add('yaw', S.r.yaw, true); add('flatten', S.r.flatten, 1); return L.map((l) => l.replace(/^ {4}/, '  ')).join('\n'); }
    if (kind() === 'grass') { L.push(`  file: '${f}',`); add('look', S.g.look, 'game'); add('height', S.g.height, 1); add('width', S.g.width, 1); return L.map((l) => l.replace(/^ {4}/, '  ')).join('\n'); }
    const o = [`file: '${f}'`]; if (S.l.repeat !== 1) o.push(`repeat: ${S.l.repeat}`); if (S.l.tint != null) o.push('tint: 0x' + S.l.tint.toString(16).padStart(6, '0')); if (S.l.bump !== 1) o.push(`bump: ${S.l.bump}`);
    return `  ${S.layer}: { ...LAYER, ${o.join(', ')} },`;
  }
  const where = () => ({ vehicle: ['public/models/', 'src/game/custom/vehicles.js', 'inside  VEHICLE_MODELS  replace the  ' + S.cat + ': { ... }  block'], bird: ['public/models/', 'src/game/custom/birds.js', 'inside  BIRDS  replace the  ' + S.cat + ': { ... }  block'], rock: ['public/models/', 'src/game/custom/rocks.js', 'inside  ROCKS  replace  file / size / ...  with'], grass: ['public/models/', 'src/game/custom/grass.js', 'inside  GRASS  replace  file / look / ...  with'], land: ['public/textures/', 'src/game/custom/land.js', 'inside  LAND  replace the  ' + S.layer + ': { ... }  line with'] }[kind()]);

  function draw() {
    const keep = panel.scrollTop; panel.textContent = '';
    panel.append(E('h1', { textContent: 'Models Lab' }), E('p', { textContent: 'Preview your own model or texture exactly as the game fits it, then copy the block into the matching file in src/game/custom/. The red arrow is "forward"; the grey figure is 1.7 m tall.' }));
    panel.append(E('h2', { textContent: '1 · What is it for?' }));
    const sel = E('select'); for (const [k, c] of Object.entries(CATS)) sel.append(E('option', { value: k, textContent: c.label, selected: k === S.cat }));
    sel.onchange = () => { const oldKind = kind(); S.cat = sel.value; if (kind() !== oldKind) { S.gltf = null; S.img = null; S.fileName = ''; clearHolder(); } camera.position.set(6, 3.4, 7); rebuild(); };
    panel.append(E('label', {}, E('span', { textContent: 'Category' }), sel));
    if (kind() === 'land') { const ls = E('select'); for (const k of Object.keys(TILE)) ls.append(E('option', { value: k, textContent: k, selected: k === S.layer })); ls.onchange = () => { S.layer = ls.value; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: 'Ground layer' }), ls)); }
    panel.append(E('h2', { textContent: kind() === 'land' ? '2 · Drop your picture' : '2 · Drop your .glb file' }));
    const loaded = kind() === 'land' ? S.img : S.gltf;
    const drop = E('div', { className: 'drop', textContent: loaded ? `Loaded: ${S.fileName}  (drop another to replace)` : kind() === 'land' ? 'Drop a seamless .jpg / .png here, or click' : 'Drop a .glb here, or click to choose' });
    const inp = E('input', { type: 'file', accept: kind() === 'land' ? 'image/*' : '.glb,.gltf', style: 'display:none' });
    const take = async (f) => {
      if (!f) return;
      try {
        if (kind() === 'land') { if (S.imgUrl) URL.revokeObjectURL(S.imgUrl); S.imgUrl = URL.createObjectURL(f); S.img = await loadImage(S.imgUrl); S.gltf = null; }
        else { S.gltf = await parseBuffer(await f.arrayBuffer()); S.img = null; }
        S.fileName = f.name; rebuild();
      } catch (e) { S.gltf = null; S.img = null; S.error = 'Could not read that file: ' + (e.message || e); draw(); }
    };
    drop.onclick = () => inp.click(); inp.onchange = () => take(inp.files[0]);
    drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('on'); }; drop.ondragleave = () => drop.classList.remove('on'); drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('on'); take(e.dataTransfer.files[0]); };
    panel.append(drop, inp);
    if (S.error) panel.append(E('p', { className: 'err', textContent: S.error }));
    if (loaded && !S.error) {
      if (S.info) panel.append(E('p', { className: 'ok', textContent: S.info }));
      panel.append(E('h2', { textContent: '3 · Placement' }));
      const opt = (o, k, name, values) => { const s = E('select'); for (const v of values) s.append(E('option', { value: String(v), textContent: String(v), selected: String(o[k]) === String(v) })); s.onchange = () => { o[k] = s.value === 'true' ? true : s.value === 'false' ? false : s.value; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: name }), s)); };
      const field = (o, k, name, ph, idx, step = '0.05') => { const i = E('input', { type: 'number', step, placeholder: ph, value: idx == null ? (o[k] ?? '') : o[k][idx] }); i.onchange = () => { const v = num(i.value); if (idx == null) o[k] = v ?? (ph === 'auto' ? null : +ph); else o[k][idx] = v ?? 0; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: name }), i)); };
      if (kind() === 'vehicle') { const v = S.v; opt(v, 'facing', 'Model faces', ['+z', '-z', '+x', '-x']); opt(v, 'fit', 'Fit by', ['length', 'height', 'none']); field(v, 'size', 'Size (m)', 'auto'); field(v, 'scale', 'Extra scale', '1'); field(v, 'yaw', 'Extra turn °', '0'); field(v, 'offset', 'Forward (m)', '0', 0); field(v, 'offset', 'Up (m)', '0', 1); field(v, 'offset', 'Sideways (m)', '0', 2); }
      if (kind() === 'bird') { const b = S.b; opt(b, 'facing', 'Model faces', ['+z', '-z', '+x', '-x']); field(b, 'size', 'Length (m)', '1'); field(b, 'scale', 'Extra scale', '1'); field(b, 'yaw', 'Extra turn °', '0'); }
      if (kind() === 'rock') { const r = S.r; field(r, 'size', 'Width (m)', '2'); field(r, 'sink', 'Buried (0-0.5)', '0.12'); field(r, 'flatten', 'Height x', '1'); opt(r, 'look', 'Look', ['game', 'file']); opt(r, 'yaw', 'Random turn', [true, false]); }
      if (kind() === 'grass') { const g = S.g; opt(g, 'look', 'Look', ['game', 'file']); field(g, 'height', 'Height x', '1'); field(g, 'width', 'Width x', '1'); }
      if (kind() === 'land') { const l = S.l; field(l, 'repeat', 'Repeat (1,2,3..)', '1', null, '1'); field(l, 'bump', 'Bumps', '1'); const ti = E('input', { type: 'text', placeholder: 'ffe0c0 (optional tint)', value: l.tint == null ? '' : l.tint.toString(16).padStart(6, '0') }); ti.onchange = () => { const m = /^#?([0-9a-f]{6})$/i.exec(ti.value.trim()); l.tint = m ? parseInt(m[1], 16) : null; rebuild(); }; panel.append(E('label', {}, E('span', { textContent: 'Tint (hex)' }), ti)); }
      const [dir, file, how] = where();
      panel.append(E('h2', { textContent: '4 · Put it in the game' }), E('p', { textContent: `1. Copy ${S.fileName} into  ${dir}` }), E('p', { textContent: `2. In  ${file}  ${how}:` }));
      panel.append(E('pre', { textContent: snippet() }));
      const cp = E('button', { textContent: 'Copy block' }); cp.onclick = async () => { try { await navigator.clipboard.writeText(snippet()); cp.textContent = 'Copied'; } catch { cp.textContent = 'Select and copy manually'; } }; panel.append(cp);
      panel.append(E('p', { textContent: '3. Reload the game. If anything is wrong with the file the built-in one is used and the browser console says why.' }));
    }
    panel.scrollTop = keep;
  }

  // ------------------------------------------------------------------ loop
  let raf = 0, dead = false;
  const resize = () => { const w = cv.clientWidth, h = cv.clientHeight; if (cv.width !== w * devicePixelRatio || cv.height !== h * devicePixelRatio) { renderer.setPixelRatio(devicePixelRatio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); } };
  const loop = () => { if (dead) return; resize(); controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
  draw(); loop();
  window.__lab = { S, rebuild, scene, camera, controls };
  return () => { dead = true; cancelAnimationFrame(raf); renderer.dispose(); wrap.remove(); style.remove(); };
}
