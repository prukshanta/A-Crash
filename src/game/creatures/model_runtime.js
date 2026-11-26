// Imported 3D models for the creatures (.glb / .gltf), with a safe fallback to the built-in procedural animal.
//
//   creature file  ->  model: { file: 'horse.glb', facing: '+z', ... }        (see creatures/README.md for every option)
//   public/models/horse.glb  is fetched in the background when the first horse spawns.
//     - loaded and valid  -> the model replaces the built-in body (the built-in mesh just stops drawing)
//     - missing / corrupt / empty / anything throws -> nothing changes, the built-in animal stays. A warning goes to the console.
//
// Everything that touches the game is in bind() / beginFrame() / ModelBody.update(); makeTemplate() and instantiate() are pure so the
// /lab preview page can use exactly the same fitting code.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

/** folder (relative to the page) that model files are read from. In the Next.js project that is  public/models/ */
export const MODEL_DIR = 'models/';
/** only used when a model is Draco-compressed. Put the decoder files in public/draco/ and set this to 'draco/' to work offline. */
export const DRACO_PATH = 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/';

export const MODEL_DEFAULTS = {
  file: null,              // one file for every variant ...
  files: null,             // ... or one file per variant: ['bay.glb', 'black.glb'] (variant i uses files[i % length]; if one fails the next is tried)
  facing: '+z',            // which way the model looks in its own file: '+x' | '-x' | '+z' | '-z'  (glTF's convention is +z)
  fit: 'length',           // 'length' (nose-to-tail along the facing direction) | 'height' | 'none' (use the file's own metres)
  size: null,              // target metres for `fit`; null = same size as the built-in animal
  scale: 1,                // extra multiplier after fitting
  offset: [0, 0, 0],       // metres after fitting: [forward, up, sideways]
  yaw: 0,                  // extra turn in degrees
  anim: {},                // clip names: { idle, walk, run, graze, alert, attack, death }  (string or [candidates]); anything left out is auto-detected
  walkSpeed: null,         // m/s the walk clip was made for (default: the creature's walk speed). Playback speed follows the real movement speed
  runSpeed: null,          // same for the run clip (default: the creature's run speed)
  inPlace: true,           // remove forward drift from looping clips so a "root motion" walk cycle does not slide the model away
  fade: 0.25,              // seconds of cross-fade between clips
  shadows: true,
};

const FACING = { '+x': 0, '-x': Math.PI, '+z': Math.PI / 2, '-z': -Math.PI / 2 };

// ---------------------------------------------------------------------------------------------------------------- loading
const files = new Map();     // url -> { state: 'loading' | 'ready' | 'failed', gltf, error, promise }
let plainP = null, dracoP = null;
// GLTFLoader (+ meshopt) is enough for ordinary and meshopt-compressed files. Draco support is only loaded if a file turns out to need it.
async function getLoader() {
  if (!plainP) plainP = (async () => {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  })();
  return plainP;
}
async function getDracoLoader() {
  if (!dracoP) dracoP = (async () => {
    const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/loaders/DRACOLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
    const d = new DRACOLoader(); d.setDecoderPath(DRACO_PATH); return new GLTFLoader().setDRACOLoader(d).setMeshoptDecoder(MeshoptDecoder);
  })();
  return dracoP;
}
const needsDraco = (e) => /draco/i.test(e && e.message || '');
export function modelUrl(file) {
  if (/^(https?:|blob:|data:|\/)/i.test(file)) return file;
  const base = typeof document !== 'undefined' ? document.baseURI : 'http://localhost/';
  return new URL(MODEL_DIR + file, base).href;
}
function check(gltf) {                          // reject files that load but cannot be shown
  let meshes = 0; gltf.scene.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count > 0) meshes++; });
  if (!meshes) throw new Error('the file contains no meshes');
  gltf.scene.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(gltf.scene);
  const s = b.getSize(new THREE.Vector3());
  if (![s.x, s.y, s.z].every(Number.isFinite) || Math.max(s.x, s.y, s.z) <= 0) throw new Error('the model has no size');
}
/** load (once) and cache a model file. Resolves the gltf, rejects with the reason. */
export function loadFile(url) {
  let e = files.get(url); if (e) return e.promise;
  e = { state: 'loading' };
  e.promise = (async () => {
    let gltf; try { gltf = await (await getLoader()).loadAsync(url); } catch (err) { if (!needsDraco(err)) throw err; gltf = await (await getDracoLoader()).loadAsync(url); }
    check(gltf); e.state = 'ready'; e.gltf = gltf; return gltf;
  })()
    .catch((err) => { e.state = 'failed'; e.error = err; throw err; });
  files.set(url, e); return e.promise;
}
/** parse a model that is already in memory (drag & drop in /lab) */
export async function parseBuffer(buf) {
  const parse = (l) => new Promise((res, rej) => l.parse(buf, '', res, rej));
  let gltf; try { gltf = await parse(await getLoader()); } catch (err) { if (!needsDraco(err)) throw err; gltf = await parse(await getDracoLoader()); }
  check(gltf); return gltf;
}

// ---------------------------------------------------------------------------------------------------------------- clips
export const ROLES = ['idle', 'walk', 'run', 'graze', 'alert', 'attack', 'death'];
const AUTO = {      // tested in this order; a clip is only given to one role
  death: /death|dying|\bdie\b|dead|collaps|knock/i,
  attack: /attack|bite|strike|slash|claw|swipe|kick|stomp|gore|\bram\b|smash|lunge|pounce/i,
  run: /gallop|run|sprint|canter|trot|charge/i,
  walk: /walk|stroll|march/i,
  graze: /graz|eat|feed|drink|forag|head.?down|munch/i,
  alert: /alert|scan|sniff|look|roar|howl|bellow|trumpet|growl|threat|call|taunt|scream|snort|whinny/i,
  idle: /idle|stand|breath|rest|wait|neutral|\bt.?pose\b|default/i,
};
const LOOPING = new Set(['idle', 'walk', 'run', 'graze', 'alert']);
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
function findClip(clips, want) {
  const w = norm(want); return clips.find((c) => norm(c.name) === w) || clips.find((c) => norm(c.name).includes(w)) || null;
}
/** map game roles to clips of the file: explicit `anim` names first, then name patterns, then (as a last resort) the order of the clips */
export function mapClips(clips, anim = {}) {
  const roles = {}, used = new Set(), notes = [];
  for (const r of ROLES) if (anim[r]) {
    const c = [].concat(anim[r]).map((n) => findClip(clips, n)).find(Boolean);
    if (c) { roles[r] = c; used.add(c); } else notes.push(`anim.${r} = ${JSON.stringify(anim[r])}: no clip with that name`);
  }
  for (const r of Object.keys(AUTO)) if (!roles[r] && !(r in anim)) { const c = clips.find((c) => !used.has(c) && AUTO[r].test(c.name)); if (c) { roles[r] = c; used.add(c); } }
  if (!Object.keys(roles).length && clips.length && !Object.keys(anim).length) {     // nothing recognisable: assume idle, walk, run in file order
    ['idle', 'walk', 'run'].forEach((r, i) => { if (clips[i]) roles[r] = clips[i]; });
    notes.push('clip names were not recognised, using file order as idle / walk / run - name them in model.anim to be sure');
  }
  return { roles, notes };
}
function stripDrift(clip, boneName) {           // looping clips with "root motion": subtract the straight-line drift of the root bone so the cycle stays in place
  const c = clip.clone(); const tr = c.tracks.find((t) => t.name === boneName + '.position'); if (!tr || tr.times.length < 3) return c;
  const n = tr.times.length, t0 = tr.times[0], t1 = tr.times[n - 1], v = tr.values;
  for (let k = 0; k < 3; k++) { const d = v[(n - 1) * 3 + k] - v[k]; for (let i = 0; i < n; i++) v[i * 3 + k] -= d * (tr.times[i] - t0) / (t1 - t0 || 1); }
  return c;
}

// ---------------------------------------------------------------------------------------------------------------- fitting
/**
 * Work out how to place a loaded model so it matches the built-in creature: facing +x, feet on y = 0, centred, nose-to-tail length = `target.length`.
 * Pure (no game state): the lab preview uses it too.
 *   gltf   the loaded file      cfg   the creature's `model` block      target   { length, height } in metres of the built-in body
 */
export function makeTemplate(gltf, cfgIn, target) {
  const cfg = { ...MODEL_DEFAULTS, ...cfgIn };
  if (!(cfg.facing in FACING)) throw new Error(`facing must be one of ${Object.keys(FACING).join(' ')} (got ${cfg.facing})`);
  const rotY = FACING[cfg.facing] + THREE.MathUtils.degToRad(cfg.yaw || 0);
  const holder = new THREE.Group(), yawG = new THREE.Group(); yawG.rotation.y = rotY; holder.add(yawG); yawG.add(gltf.scene);
  holder.updateMatrixWorld(true); gltf.scene.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.update(); });
  const box = new THREE.Box3().setFromObject(holder, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  yawG.remove(gltf.scene);
  let s = 1;
  if (cfg.fit === 'length') s = (cfg.size || target.length) / Math.max(size.x, 1e-6);
  else if (cfg.fit === 'height') s = (cfg.size || target.height) / Math.max(size.y, 1e-6);
  else if (cfg.fit !== 'none') throw new Error(`fit must be 'length', 'height' or 'none' (got ${cfg.fit})`);
  s *= cfg.scale || 1;
  const off = new THREE.Vector3(-ctr.x * s + (cfg.offset?.[0] || 0), -box.min.y * s + (cfg.offset?.[1] || 0), -ctr.z * s + (cfg.offset?.[2] || 0));
  let rootBone = null; gltf.scene.traverse((o) => { if (!rootBone && o.isSkinnedMesh && o.skeleton.bones.length) rootBone = o.skeleton.bones[0].name; });
  const { roles, notes } = mapClips(gltf.animations || [], cfg.anim || {});
  const clips = {}; for (const r of Object.keys(roles)) clips[r] = cfg.inPlace && rootBone && LOOPING.has(r) ? stripDrift(roles[r], rootBone) : roles[r];
  return { cfg, gltf, rotY, scale: s, off, size: size.clone().multiplyScalar(s), clips, clipNames: (gltf.animations || []).map((c) => c.name), roleNames: Object.fromEntries(Object.entries(roles).map(([r, c]) => [r, c.name])), notes, rootBone };
}

/** a fresh, independently animated copy of a template. root is what you add to the scene (origin = between the feet, facing +x). */
export function instantiate(tpl) {
  const scene = cloneSkinned(tpl.gltf.scene), yawG = new THREE.Group(), fit = new THREE.Group(), root = new THREE.Group();
  yawG.rotation.y = tpl.rotY; yawG.add(scene); fit.scale.setScalar(tpl.scale); fit.position.copy(tpl.off); fit.add(yawG); root.add(fit);
  const meshes = [];
  scene.traverse((o) => { if (o.isMesh) { meshes.push(o); o.receiveShadow = true; o.castShadow = tpl.cfg.shadows !== false; if (o.isSkinnedMesh) o.frustumCulled = false; } });
  return new ModelBody(root, scene, meshes, tpl);
}

// ---------------------------------------------------------------------------------------------------------------- playing
const tmpS = new THREE.Sphere(), frustum = new THREE.Frustum(), pv = new THREE.Matrix4();
export class ModelBody {
  constructor(root, scene, meshes, tpl) {
    this.root = root; this.meshes = meshes; this.tpl = tpl; this.cfg = tpl.cfg; this.shadow = null; this.acc = 0; this.tick = 0;
    this.mixer = Object.keys(tpl.clips).length ? new THREE.AnimationMixer(scene) : null; this.actions = {}; this.cur = null; this.curAct = null;
    for (const r of Object.keys(tpl.clips)) { const act = this.mixer.clipAction(tpl.clips[r]); if (!LOOPING.has(r)) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; } this.actions[r] = act; }
    this.animated = !!this.mixer;
    this.radius = Math.max(tpl.size.x, tpl.size.y, tpl.size.z) * 0.75 + 1;
    this.play(this.actions.idle ? 'idle' : this.actions.walk ? 'walk' : null, true);
  }
  setShadow(v) { if (v === this.shadow) return; this.shadow = v; for (const m of this.meshes) m.castShadow = v && this.cfg.shadows !== false; }
  play(role, instant) {
    if (role === this.cur) return;
    const next = role && this.actions[role], prev = this.curAct, fade = instant ? 0 : this.cfg.fade;
    if (next) { next.enabled = true; next.reset(); next.setEffectiveWeight(1); if (!next.timeScale) next.timeScale = 1; if (fade > 0) next.fadeIn(fade); next.play(); }
    if (prev && prev !== next) { if (fade > 0) prev.fadeOut(fade); else prev.stop(); }
    this.cur = role; this.curAct = next || null;
  }
  /** choose a clip for what the creature is doing, set its playback speed from the real movement speed, advance the mixer */
  update(a, dt) {
    const st = a.cfg, sp = a.speed || 0, A = this.actions;
    tmpS.center.set(a.x, a.y + this.tpl.size.y * 0.5 * (a.scale || 1), a.z); tmpS.radius = this.radius * (a.scale || 1);
    this.root.visible = a.dist < 330 && frustum.intersectsSphere(tmpS);
    this.setShadow(!!a.mesh.castShadow);
    if (!this.mixer || !this.root.visible) return;
    const walkV = this.cfg.walkSpeed || st.walk || 1.5, runV = this.cfg.runSpeed || st.run || 6, split = (walkV + runV) / 2;
    let role, rate = 1;
    if (a.dead && !A.death) { if (this.curAct) this.curAct.timeScale = 0; this.mixer.update(0); return; }      // no death clip: freeze in the last pose (the body topples over by itself)
    if (a.dead) role = 'death';
    else if (a.state === 'attack' && A.attack) role = 'attack';
    else if (sp > 0.3) {
      if (sp > split && A.run) { role = 'run'; rate = sp / runV; }
      else if (A.walk) { role = 'walk'; rate = sp / walkV; }
      else if (A.run) { role = 'run'; rate = sp / runV; }
      else role = A.idle ? 'idle' : null;
    } else if (a.state === 'graze' && A.graze) role = 'graze';
    else if ((a.state === 'alert' || a.state === 'warn') && A.alert) role = 'alert';
    else role = A.idle ? 'idle' : A.walk ? 'walk' : null;
    if (role !== this.cur) { this.play(role); }
    const act = this.curAct;
    if (act) { const want = role === 'walk' && !A.idle && sp <= 0.3 ? 0 : Math.min(2.6, Math.max(0.35, rate)); act.timeScale += (want - act.timeScale) * Math.min(1, dt * 8); }
    // far creatures animate at a lower rate
    this.acc += dt; const step = a.dist < 70 ? 1 : a.dist < 160 ? 2 : 4;
    if (++this.tick % step === 0) { this.mixer.update(this.acc); this.acc = 0; }
  }
}
/** call once per frame before updating creatures (for the view-frustum test) */
export function beginFrame(camera) { if (!camera) return; camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(pv); }

// ---------------------------------------------------------------------------------------------------------------- game glue
export const STATUS = {};            // creature id -> { state: 'loading' | 'using' | 'fallback', file, reason, clips, roles, notes }
const templates = new Map(), warned = new Set();
function setStatus(id, s) { STATUS[id] = { ...(STATUS[id] || {}), ...s }; }
/**
 * Called when a creature spawns. If its file has a `model` block: load the file (once) and swap it in; if anything fails, leave the built-in body.
 *   a    the creature instance (needs a.mesh, a.mat, a.kind, a.sp)    def  the creature definition (creatures/<id>.js)
 */
export function bind(a, def, variant = 0) {
  const m = def.model; if (!m || (!m.file && !(m.files && m.files.length))) return;
  const list = m.files && m.files.length ? [...m.files.slice(variant % m.files.length), ...m.files.slice(0, variant % m.files.length)] : [m.file];
  if (!STATUS[def.id]) setStatus(def.id, { state: 'loading', file: list[0] });
  const attach = (gltf, file) => {
    const key = def.id + '|' + file; let tpl = templates.get(key);
    if (!tpl) { tpl = makeTemplate(gltf, m, { length: a.sp.len, height: def.height || a.sp.height || a.sp.len * 0.7 }); templates.set(key, tpl); }
    const body = instantiate(tpl);
    a.mesh.add(body.root); a.mat.visible = false; a.model = body;
    setStatus(def.id, { state: 'using', file, clips: tpl.clipNames, roles: tpl.roleNames, notes: tpl.notes, sizeMetres: tpl.size.toArray().map((v) => +v.toFixed(2)) });
    if (!tpl.reported) { tpl.reported = true; console.info(`[creatures] ${def.id}: using ${file}  (animations: ${tpl.clipNames.join(', ') || 'none'}${tpl.notes.length ? ' | ' + tpl.notes.join(' | ') : ''})`); }
  };
  const next = (i) => {
    if (i >= list.length) { setStatus(def.id, { state: 'fallback' }); return; }
    const file = list[i], url = modelUrl(file);
    loadFile(url).then((gltf) => attach(gltf, file)).catch((err) => {
      if (a.model) { a.mesh.remove(a.model.root); a.model = null; a.mat.visible = true; }
      const why = (err && err.message ? err.message : String(err)).slice(0, 160);
      if (!warned.has(def.id + '|' + file)) { warned.add(def.id + '|' + file); console.warn(`[creatures] ${def.id}: could not use ${file} (${why}) - keeping the built-in ${def.id}.`); }
      setStatus(def.id, { state: 'fallback', reason: why });
      next(i + 1);
    });
  };
  next(0);
}
if (typeof window !== 'undefined') window.__creatures = { status: STATUS };
