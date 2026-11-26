// =====================================================================================================================
//  NEW CREATURE TEMPLATE  -  copy this file to  src/game/creatures/<yourname>.js  and edit it. (Files starting with _ are never loaded.)
//
//  Then register it:   open creatures/index.js ->  import deer from './deer.js';   and add it to the ANIMALS list (or DINOS for the dinosaur island).
//  That is all: it spawns where its  spawn()  below says, behaves according to  stats,  and shows your 3D model.
//
//  This example is a "model only" creature: it has no procedural body of its own, so it borrows the horse's body as the fallback
//  (what you see if the model file is missing or broken). To give it its own built-in body and coat, copy horse.js or cow.js instead.
// =====================================================================================================================
export default {
  id: 'deer',                 // unique lower-case name
  look: 'horse',              // fallback body + coat: any existing creature id. Remove this line if you write your own build() and coat (see horse.js)

  // ---- STATS ------------------------------------------------------------------------------------------------------
  // kind: 'tame'  grazes, wanders, runs away when you get close
  //       'wild'  notices you (detect), warns, chases (aggro), bites / strikes (reach, dmg, cd); stamina = how long a chase lasts before it gives up
  // speeds are metres per second. snd / warn = sound name: moo moo2 whinny snort trumpet roar growl bear howl (dinos: trex raptor brachio trike steg para)
  // homeR = how far it wanders from where it spawned.  grazeP = how far the head dips when grazing (built-in body only).
  stats: { kind: 'tame', walk: 1.6, run: 8.5, turn: 3.2, r: 0.6, snd: 'whinny', homeR: 70, grazeP: -1.1 },
  //   for a 'wild' creature use e.g.:  { kind: 'wild', walk: 1.5, run: 9, turn: 4, r: 0.7, detect: 40, aggro: 22, reach: 2.4, dmg: 22, cd: 1.0, lose: 90, stamina: 8, snd: 'roar', warn: 'growl' }

  hp: 70,                     // health
  mass: 1.0,                  // how far it is knocked back by bullets (horse 1.8, elephant 7)
  height: 1.7,                // metres to the top of the head. Also the size a model is fitted to when  model.fit = 'height'
  // hit volumes - spheres in the creature's own frame (x forward, y up): [x, y, radius, isHead]. Bullets test against these. Draw them to match your model.
  hit: [[0.1, 1.0, 0.5], [-0.5, 1.0, 0.42], [1.2, 1.5, 0.28, 1], [0.1, 0.45, 0.3]],
  // scale: (r) => 0.9 + r() * 0.2,       // optional: random size per animal

  // ---- WHERE IT LIVES ---------------------------------------------------------------------------------------------
  // S.add(kind, count, centre, rMin, rMax, variantFn, homeRadius)    around the camp:  S.camp  is the camp centre
  // S.wild(kind, count, x, z, rMin, rMax, herd)                      out in the jungle; S.poi.temple / S.poi.cave / S.poi.jungle  are map points
  //                                                                  S.anywhere is a random far spot
  spawn(S) {
    S.add('deer', 5, S.camp, 40, 120, () => 0, 70);
  },

  // ---- YOUR 3D MODEL ----------------------------------------------------------------------------------------------
  // Put the .glb in  public/models/  - then preview it at  /lab  to find the right facing / size and copy the block from there.
  model: {
    file: 'deer.glb',
    // facing: '+z',                                        // the way it looks inside its own file: '+x' '-x' '+z' '-z'
    // anim: { idle: 'Idle', walk: 'Walk', run: 'Gallop' },    // clip names (guessed from the file when left out)
  },
};
