# Creatures

Every animal and dinosaur is **one file in this folder**. Edit one without touching the others.

```
creatures/
  cow.js horse.js wolf.js tiger.js bear.js elephant.js      animals
  brachio.js para.js trike.js steg.js trex.js raptor.js     dinosaurs
  index.js            the registry: imports every creature and lists them in spawn order
  _template.js        copy this to make a new creature
  model_runtime.js    the 3D-model importer (you normally never edit this)
  lab.js              the preview page that is served at  /lab
```

A creature file has four parts:

| Part | What it is |
| --- | --- |
| **1. SHAPE** `build()` | the built-in procedural body (animal_geo.js has the building blocks) |
| **2. SKIN** `coat` | the fur / scale pattern, a small GLSL snippet |
| **3. STATS** `stats`, `hp`, `mass`, `hit`, `spawn()` | speed, health, bullet hit spheres, where it lives |
| **4. MODEL** `model` | **optional** - use your own `.glb` instead of the built-in body |

---

## Using your own 3D model

1. Put the file in **`public/models/`**, e.g. `public/models/horse.glb`.
2. Open **http://localhost:3000/lab**, pick the creature, drop the file on the page. You see it next to the built-in animal (same size, same ground), with the red arrow showing the direction the game calls "forward". Change *Model faces* until the head points along the arrow, check the size, pick which clip is idle / walk / run.
3. Press **Copy block** and paste it over the `model: { ... }` block at the bottom of the creature's file, e.g. `horse.js`:

```js
model: {
  file: 'horse.glb',
  facing: '-z',
  anim: { idle: 'Idle', walk: 'Walk', run: 'Gallop' },
},
```

4. Reload the game.

### It can never break the game

If the file is missing, is not a valid model, has no meshes, or anything else goes wrong, **the built-in animal is used instead** and the browser console (F12) says why:
`[creatures] horse: could not use horse.glb (...) - keeping the built-in horse.`
Check what happened from the console: `__creatures.status`.

### All model options

| Option | Default | Meaning |
| --- | --- | --- |
| `file` | `null` | file name inside `public/models/` (`null` = built-in animal). A full URL also works. |
| `files` | - | one file per colour variant: `['bay.glb', 'black.glb']`. Variant *i* uses `files[i % length]`. If one fails the next is tried. |
| `facing` | `'+z'` | which way the model looks inside its own file: `'+x'` `'-x'` `'+z'` `'-z'`. glTF's convention is `+z`, but many downloaded models differ - /lab shows it at once. |
| `fit` | `'length'` | scale to the built-in animal's nose-to-tail `length`, to its `height`, or `'none'` (use the file's own metres). |
| `size` | built-in size | target metres for `fit`. |
| `scale` | `1` | extra multiplier after fitting. |
| `offset` | `[0,0,0]` | metres `[forward, up, sideways]` after fitting (e.g. `[0, -0.05, 0]` if the feet float). |
| `yaw` | `0` | extra turn in degrees. |
| `anim` | auto | clip names: `{ idle, walk, run, graze, alert, attack, death }`. A string, or a list of names to try. Names are matched ignoring case and punctuation, and a partial name is enough (`'gallop'`). |
| `walkSpeed` / `runSpeed` | creature's own | the m/s the walk / run clip was animated for. Playback speed follows the real speed, so feet do not slide. |
| `inPlace` | `true` | removes "root motion" drift from looping clips so a walk cycle that travels forward does not slide the model away. |
| `fade` | `0.25` | seconds of cross-fade between clips. |
| `shadows` | `true` | cast shadows. |

### Which clip plays when

| Creature is... | Clip |
| --- | --- |
| standing still | `idle` |
| grazing (cows, horses, herbivores) | `graze`, else `idle` |
| has noticed you | `alert`, else `idle` |
| moving slower than half way between its walk and run speed | `walk` (speed scaled to the real movement) |
| moving faster | `run` (or `walk` sped up if the file has no run clip) |
| biting / swinging | `attack`, else keeps moving or idling |
| killed | `death` once, else it freezes and topples over like the built-in animals |

Every role is optional. A model with **no animation at all** works too: it is shown still, with the game's own small bounce while moving.
If a file has clips but none have recognisable names, the first three are used as idle / walk / run - /lab shows the mapping so you can correct it with `anim`.

### Model tips

- **.glb** (single file) is the easiest. `.gltf` with separate textures also works if you serve the textures next to it, but `.glb` is safer.
- Keep it light: a creature on screen should be well under ~30k triangles, textures 1024-2048 px. Several of each creature can be on screen at once.
- Skinned (rigged) models animate; a model without a skeleton is shown rigid.
- Draco-compressed files work in the Next.js project (the decoder is downloaded from Google's CDN the first time). Meshopt-compressed files work everywhere.
- Hit volumes (`hit`) are separate from your model: bullets are tested against those spheres. If you use a much bigger or smaller model, adjust `hit` in the creature's file. The Lab shows the built-in animal for comparison.
- The model's origin does not matter: it is automatically centred, put on the ground and scaled.

---

## Adding a new creature

1. Copy `_template.js` to `creatures/deer.js` and edit it.
2. In `creatures/index.js` add `import deer from './deer.js';` and put `deer` in the `ANIMALS` list.

A creature with `look: 'horse'` borrows the horse's built-in body and coat as its fallback. If you would rather give it its own built-in body, copy `horse.js` or `cow.js` and change `build()` and `coat`.
