# Your own models: cars, bikes, trucks, birds, stones, grass and ground

Everything the game draws from a small set of building blocks can be replaced by your own model. Each category has **one small config file** in this folder
(`src/game/custom/` in the Next.js project). Leave a file as it is and the built-in version is used. Put a model in and it replaces the built-in one.
A missing, broken, empty, too heavy or slow file **never breaks the game**: the built-in one stays, the browser console says why, and the Models Lab shows what
the game will do.

| What | Config file | Model goes in | Notes |
| --- | --- | --- | --- |
| Car (jeep), dirt bike, monster truck | `vehicles.js` | `public/models/` | Handling is unchanged: the physics belongs to the vehicle, only what you SEE is yours. Or build one in code with `build:`. |
| Birds - over world | `birds.js` -> `world` | `public/models/` | A flock gliding in circles. |
| Birds - dinosaur world | `birds.js` -> `dino` | `public/models/` | Its own flock (the built-in ones are big pterosaurs). |
| Stones | `rocks.js` | `public/models/` | Up to 5 shapes. The game paints its stone texture + moss over them, or keeps your materials. |
| Grass | `grass.js` | `public/models/` | Colours, height, width, density of the built-in blades, or your own tuft (up to 64 triangles). |
| Land (ground textures) | `land.js` | `public/textures/` | Six ground layers: grass, forest, rock, sand, snow, dirt. |

## The workflow (every category)

1. Put the file in `public/models/` (or `public/textures/` for ground pictures). In the single-file `index.html` build, make a `models` / `textures` folder next to the HTML file.
2. Open **`/models`** (the Models Lab). Choose the category, drop the file on the page. You see it fitted exactly the way the game fits it, with size guides:
   the physics wheels of a vehicle in blue, the built-in bird / stone / blade next to yours, a 1.7 m figure, the red "forward" arrow.
3. Fix the facing / size / look there, press **Copy block**, paste it into the config file named on the page.
4. Reload the game. `window.__game.customStatus` (browser console) lists every slot: `using`, `builtin` or `fallback` + the reason.

## Vehicles (`vehicles.js`)

```js
car: { ...BASE, file: 'my-car.glb', facing: '+z', size: 4.2 },
bike: { ...BASE, files: ['bike-red.glb', 'bike-blue.glb'] },      // the first bike gets the first file, the next one the second ...
truck: { ...BASE, build: ({ THREE, mat, box, cyl, wheel }) => { ... return group; } },   // see _vehicle_template.js for a complete pick-up truck
```

* The model is scaled so nose-to-tail equals `size` metres (default: the built-in vehicle's length - car 4.1, bike 2.1, truck 5.4) and put on the ground in the middle of the wheels.
* **Wheels**: name the wheel nodes `wheel_fl wheel_fr wheel_rl wheel_rr` (bike: `wheel_f wheel_r`), or anything with "wheel" / "tyre" / "tire" in the name. They are matched to the physics wheels by position, so they spin, steer and ride the suspension.
  A model without wheel nodes works too, its wheels just stay still. `wheels: 'builtin'` keeps the game's own wheels on your body.
* `driver: true` keeps the built-in driver / rider (made for the built-in body). `camera`, `eye` and `offset` fine-tune the chase camera, the first-person view and the position.
* Size guide (the physics wheels): car wheelbase 2.4 m, track 1.7 m, radius 0.41 m - bike wheelbase 1.5 m, radius 0.34 m - truck wheelbase 3.4 m, track 3.0 m, radius 0.86 m.

## Birds (`birds.js`)

Two independent flocks: `world` (over the island) and `dino` (the dinosaur world, picked by where the camera is).

```js
world: { ...BASE, file: 'gull.glb', size: 0.9, count: 20, altitude: [30, 90] },
dino:  { ...BASE, shape: 'pterosaur', files: ['ptero-a.glb', 'ptero-b.glb'], scale: 2.5 },
```

`count`, `altitude`, `radius` (size of the circles), `speed`, `sizeVar`, `flap` / `flapRate` / `glide` are all there. A model is shown as it is; `flap: true` adds a shader flap that bends any part far from the body's centre line, so birds with spread wings look best.
Without a file you can still change the built-in silhouette: `shape: 'bird' | 'pterosaur'`, `color`.

## Stones (`rocks.js`)

```js
export const ROCKS = { file: 'boulder.glb', size: 2, look: 'game' };      // or files: [up to 5 shapes]
```

`look: 'game'` paints the game's stone texture and moss over your shape (it follows lighting and weather like the built-in rocks); `look: 'file'` keeps your own materials and textures.
Max 12 000 triangles per stone. Collision uses the built-in stone size, so keep `size` near 2.

## Grass (`grass.js`)

```js
export const GRASS = { height: 1.3, density: 0.8, colors: { tip: 0x88b030 } };       // tune the built-in blades
export const GRASS = { file: 'tuft.glb', look: 'game', height: 1 };                  // or your own tuft
```

A model is fitted to height 1 and drawn tens of thousands of times: keep it to 64 triangles (3 crossed blades is plenty). The game then draws fewer, bigger tufts so the frame rate stays.

## Land (`land.js`)

```js
grass: { ...LAYER, file: 'meadow.jpg', repeat: 2 },       // seamless picture, any size (shrunk to 512 x 512)
rock:  { ...LAYER, file: 'cliff.jpg', normal: 'cliff_n.png' },
```

`repeat` tiles the picture inside the layer (a bigger number = smaller details), `tint` multiplies a colour, `bump` sets how strong the bumps made from the picture's brightness are (or give a `normal` map).
The island's *shape* is generated and stays the same (the story is laid out on it), but every ground surface can wear your textures. The `rock` layer is also painted on the stones and cliffs.

## Tips

* Export from Blender / any tool as **.glb** (binary glTF). Draco and Meshopt compression both work.
* Keep it light: vehicles up to ~50 000 triangles are fine, birds / stones / grass must be small (they are drawn in large numbers).
* Textures: power-of-two sizes tile best; check seams in the Models Lab (it shows 3 x 3 game tiles).
