# Verdant Isle — Next.js edition

A fully procedural 3D open world (three.js) with two ways to play, wrapped in a Next.js app so you can keep expanding it.

- **Open World** — free roam. Time of day, weather, flying, teleport, every weapon in your bag. You cannot die.
- **Story Mode** — survival. Crash-land, find the shards, and stay alive: nothing heals you except a medkit (`M`) or a bandage (`B`) that you use by hand.

The title screen shows the burning cargo plane coming down over the island. **Open World** and **Story Mode** each ask *Continue* or *New game*, and there are *Settings* and *Controls* panels. Each mode keeps its own save in `localStorage` (autosaved every 12 s, when the pause menu opens and when the tab is left).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
# production
npm run build && npm start
```

Needs Node 20+ and a browser with WebGL2.

URL options:

| Query | Effect |
| --- | --- |
| `?mode=open` / `?mode=story` | Open that mode's Continue / New game panel on the title screen |
| `?start=new` / `?start=continue` | With `?auto=1`: start a new game, or continue the save |
| `?dbg=nocine` | Skip the plane-crash intro in Story Mode |
| `?auto=1` | Skip the title screen and start as soon as loading finishes |

Saves live under `verdant.save.open.v1` / `verdant.save.story.v1` (position, health, time, weather, every gun and item, taken and dropped pickups), story progress under `verdant.story.v3`, and your settings under `verdant.settings.v1`.

## Controls (short version)

`W A S D` move · `Shift` sprint · `Space` jump · `C` crouch / dive · mouse look · `F` flashlight · `E` enter / leave vehicles · left-click fire · right-click aim · `R` reload · `N` map · `J` journal (Story) · `Y` cycle objective (Story) · `P` photo · `H` hide HUD · `Esc` pause menu.

**Weapons**: `1` first weapon, `2` second weapon, `3` the pistol or revolver in your pocket, mouse wheel cycles. You carry at most two guns in your hands; any others ride in the backpack. The pocket slot only takes a pistol or revolver and cannot be dropped, only swapped.

**Bag** (`Tab`): drag guns between slots 1, 2, the backpack and the ground, use or drop supplies, take items from the *Vicinity* list.

**Healing**: `M` uses a medkit (5.5 s, +70 HP), `B` a bandage (3 s, +25 HP). Stand still while it works: moving, being hit, shooting, reloading or switching guns cancels it, nothing is used up, and you have to start again. Health never regenerates by itself.

Open World only: `G` fly, `T` freeze time, `[` `]` change the hour, `K` toggle rain.

**Vehicles** (`E` to get in / out): `W A S D` drive (steering eases in and out, the car holds its line), `Space` handbrake / drift, `Shift` boost, `V` camera, `R` flip upright, `Q` / `X` wheelie / stoppie (bike). They behave like a PUBG buggy: no spinning in mid-air, the body levels itself while airborne, gentle engine braking, and a grip assist that catches a slide. The monster truck climbs almost anything; the car and the bike climb steep slopes with some effort but are much faster than you on the flat. **You** also slow down on steep slopes now (and slide back on very steep ones). The only vehicle HUD is a small speed readout in the bottom-right corner.

**Pause menu** (`Esc`) and the title-screen settings share one list in `settings.js` - sensitivity, FOV, volume, **Ambient music** (a soft procedural pad, off by default), HUD, render distance and scale, grass, shadows.

## Project layout

```
src/
  app/
    layout.js        metadata + viewport, imports game.css
    page.js          client page; loads <Game/> with ssr:false (WebGL needs the browser)
    lab/page.js      /lab - Creature Lab: preview an imported 3D model next to the built-in animal
    models/page.js   /models - Models Lab: preview your own car / bike / truck / bird / stone / grass tuft / ground texture
    game.css         every HUD / menu style (was <style> in the single-file build)
  components/
    Game.jsx         renders the HUD markup, then dynamically imports the engine
  game/
    hud-markup.js    the HUD / menu / bag DOM as one HTML string
    main.js          engine entry: title flow, renderer, loop, modes, input
    title.js         the title-screen backdrop (burning plane falling over the island)
    save.js          Continue / New game saves (localStorage)
    settings.js      settings shared by the title screen and the pause menu
    hitfill.js       builds each creature's hit volume from its real mesh (shots hit what you see)
    story.js         story stages, collectibles, guards, journal pages
    crash.js         plane-crash opening cinematic
    player.js        movement, flight, stamina, stun
    vehicles.js      jeep / car / bike / monster truck (raycast suspension + tyre model, TUNE table)
    weapons.js       WEAPONS table (damage, rate, recoil, knockback...), firing + reload
    weapon_models.js procedural gun models and animations
    inventory.js     bag, equipment slots, weight
    pickups.js       loot spawns
    animals.js       wildlife behaviour / AI, knockback (reads stats from creatures/)
    dinos.js         dinosaur behaviour / AI, knockback (reads stats from creatures/)
    animal_geo.js animal_mat.js   the shared building blocks + shader rig used by the built-in bodies
    custom/          YOUR OWN MODELS: vehicles.js birds.js rocks.js grass.js land.js (config) + README.md - see below
    creatures/       ONE FILE PER ANIMAL / DINOSAUR (shape, coat, stats, spawn rules, optional 3D model) - see below
    wraith.js haunt.js   the ghosts
    world.js terrain.js placement.js ...   world generation and streaming
```

public/models/      put your own .glb models here (creatures, vehicles, birds, stones, grass)
public/textures/    put your own ground pictures here

### Creatures: edit one, import a model, or add a new one

Every animal and dinosaur lives in its own file in `src/game/creatures/` (`horse.js`, `tiger.js`, `trex.js` ...). Each file holds the built-in body (`build`), the coat/skin (`coat`), the stats (`stats`, `hp`, `mass`, `hit` - hand-placed hit spheres; the gaps are filled automatically from the mesh by `hitfill.js`), where it spawns (`spawn`) and an optional `model`.

**Use your own 3D model for any creature**

1. Copy the `.glb` into `public/models/`.
2. Open `http://localhost:3000/lab`, choose the creature and drop the file on the page. You see it next to the built-in animal, fix the facing / size, and see which animation clips it has.
3. Press *Copy block* and paste it over the `model: { ... }` block at the bottom of the creature's file:

```js
model: { file: 'horse.glb', facing: '-z', anim: { idle: 'Idle', walk: 'Walk', run: 'Gallop' } },
```

If the file is missing, corrupt or empty, the **built-in animal is used instead** (the console explains why), so a bad model can never break the game. `public/models/sample_quadruped.glb` is a tiny animated test model you can point a creature at to see the importer work.

**Add a new creature**: copy `creatures/_template.js` to `creatures/deer.js`, edit it, then add one `import` and one list entry in `creatures/index.js`.

Every option, the clip-selection rules and model tips: **`src/game/creatures/README.md`**.

### Your own cars, bikes, trucks, birds, stones, grass and ground

Everything else the game draws from a small set of building blocks can be swapped the same way as creatures. Each category has one small config file in `src/game/custom/`:

| What | File | Model goes in |
| --- | --- | --- |
| Car, dirt bike, monster truck | `vehicles.js` | `public/models/` (or build one in code with `build:`; see `_vehicle_template.js`) |
| Birds - over world / dinosaur world (two separate flocks) | `birds.js` | `public/models/` |
| Stones | `rocks.js` | `public/models/` |
| Grass (your own tuft, or colours / height / density of the built-in blades) | `grass.js` | `public/models/` |
| Land - the six ground textures: grass, forest, rock, sand, snow, dirt | `land.js` | `public/textures/` |

Open **`http://localhost:3000/models`** (the Models Lab), pick the category, drop the file on the page and you see it fitted exactly as the game would fit it (the physics wheels of a vehicle, the built-in bird / stone / blade for comparison, a 1.7 m figure, the forward arrow). *Copy block*, paste it into the config file it names, reload. A missing, broken or too-heavy file always falls back to the built-in model and the console says why (`window.__game.customStatus` lists every slot). Vehicle handling is untouched - only what you see is yours. Full guide: **`src/game/custom/README.md`**. Tiny `sample_*.glb` models and `sample_cobble.png` are included to try each one.

### How the HUD works

The game was originally one HTML file, so it looks elements up by id (`document.getElementById`) the first time `main.js` runs. `Game.jsx` therefore mounts the markup with `dangerouslySetInnerHTML` and only then does `import('../game/main.js')`. Modules evaluate once, so the engine starts once per page load. `reactStrictMode` is off for the same reason (a dev double-mount would start it twice).

To move a piece of UI into real React components later, pull its markup out of `hud-markup.js`, render it in a component, and keep the same element ids until the engine code that reads them is updated.

### Adding things

- **A weapon**: add a row to `WEAPONS` in `weapons.js` (`kb` is the knockback), a model builder in `weapon_models.js`, and ammo type handling in `pickups.js` / `inventory.js`.
- **An animal / dino**: see *Creatures* above - one file in `src/game/creatures/`.
- **Vehicle handling**: tune the `TUNE` table at the top of `vehicles.js` (`aLat`, `slipD`, `slipK`, `holdG`, `handMu`, `lat`, `grip`, `eb` engine braking, `drift` catcher, `cl` climbing: how hard each vehicle pulls up slopes).
- **A vehicle / bird / stone / grass / ground texture of your own**: see *Your own cars, bikes ...* above.
- **Story beats**: stages and spots live in `story.js`; the last shard is placed by `deepForest()` in dense woodland.
- **Debug**: `window.__game` exposes the game object in the browser console (`game.tele(x, z, dim, yaw)`, `game.mode`, ...).

### World notes

One heightmap world, 2 m cells, 1920 × 1920 cells. The main island is centred around (-470, 0), the dinosaur island around (470, 0). North is −Z. `player.pos` is the eye position.
