# Verdant Isle — Next.js edition

A fully procedural 3D open world (three.js) with two ways to play, wrapped in a Next.js app so you can keep expanding it.

- **Open World** — free roam. Time of day, weather, flying, teleport, spawn menu. You cannot die.
- **Story Mode** — survival. Crash-land, find the shards, use medikits / guns / items manually from your bag. No flying, no time control — the pause menu only has volume, sensitivity, render distance and similar settings.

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
| `?mode=open` / `?mode=story` | Pre-select the mode card |
| `?dbg=nocine` | Skip the plane-crash intro in Story Mode |
| `?auto=1` | Skip the title screen and start as soon as loading finishes |

The chosen mode is remembered in `localStorage` (`verdant.mode`). Story progress is saved under `verdant.story.v3`.

## Controls (short version)

`W A S D` move · `Shift` sprint · `Space` jump · `C` crouch / dive · mouse look · `F` flashlight · `E` enter / leave vehicles · `Tab` bag & equipment · `1`-`7` choose weapon · left-click fire · right-click aim · `B` reload · `Z` heal (bandage / medkit, used by hand) · `M` map · `J` journal (Story) · `Y` cycle objective (Story) · `P` photo · `H` hide HUD · `Esc` pause.

Open World only: `G` fly, `T` freeze time, `[` `]` change the hour, `R` toggle rain. In vehicles: `Space` handbrake, `Shift` boost, `V` camera, `R` upright.

## Project layout

```
src/
  app/
    layout.js        metadata + viewport, imports game.css
    page.js          client page; loads <Game/> with ssr:false (WebGL needs the browser)
    lab/page.js      /lab - Creature Lab: preview an imported 3D model next to the built-in animal
    game.css         every HUD / menu style (was <style> in the single-file build)
  components/
    Game.jsx         renders the HUD markup, then dynamically imports the engine
  game/
    hud-markup.js    the HUD / menu / bag DOM as one HTML string
    main.js          engine entry: renderer, loop, modes, input, settings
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
    creatures/       ONE FILE PER ANIMAL / DINOSAUR (shape, coat, stats, spawn rules, optional 3D model) - see below
    wraith.js haunt.js   the ghosts
    world.js terrain.js placement.js ...   world generation and streaming
```

public/models/      put your own .glb creature models here

### Creatures: edit one, import a model, or add a new one

Every animal and dinosaur lives in its own file in `src/game/creatures/` (`horse.js`, `tiger.js`, `trex.js` ...). Each file holds the built-in body (`build`), the coat/skin (`coat`), the stats (`stats`, `hp`, `mass`, `hit`), where it spawns (`spawn`) and an optional `model`.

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

### How the HUD works

The game was originally one HTML file, so it looks elements up by id (`document.getElementById`) the first time `main.js` runs. `Game.jsx` therefore mounts the markup with `dangerouslySetInnerHTML` and only then does `import('../game/main.js')`. Modules evaluate once, so the engine starts once per page load. `reactStrictMode` is off for the same reason (a dev double-mount would start it twice).

To move a piece of UI into real React components later, pull its markup out of `hud-markup.js`, render it in a component, and keep the same element ids until the engine code that reads them is updated.

### Adding things

- **A weapon**: add a row to `WEAPONS` in `weapons.js` (`kb` is the knockback), a model builder in `weapon_models.js`, and ammo type handling in `pickups.js` / `inventory.js`.
- **An animal / dino**: see *Creatures* above - one file in `src/game/creatures/`.
- **Vehicle handling**: tune the `TUNE` table at the top of `vehicles.js` (`aLat`, `slipD`, `slipK`, `holdG`, `handMu`, `lat`, `grip`).
- **Story beats**: stages and spots live in `story.js`; the last shard is placed by `deepForest()` in dense woodland.
- **Debug**: `window.__game` exposes the game object in the browser console (`game.tele(x, z, dim, yaw)`, `game.mode`, ...).

### World notes

One heightmap world, 2 m cells, 1920 × 1920 cells. The main island is centred around (-470, 0), the dinosaur island around (470, 0). North is −Z. `player.pos` is the eye position.
