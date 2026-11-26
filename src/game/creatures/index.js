// The creature registry. One file per creature in this folder; this file just collects them.
//
//  - ANIMALS / DINOS      lists in SPAWN ORDER (the world is generated in this order, so keep it unless you do not mind the animals landing in other places)
//  - CREATURES            lookup by id
//
// To add a creature:  copy _template.js to <name>.js, fill it in, import it below and add it to ANIMALS (or DINOS).
// To remove one: delete its import and its entry in the list.
import { SPECIES } from '../animal_geo.js';
import { COAT, BUMP, ROUGH, SHEEN } from '../animal_mat.js';

import cow from './cow.js';
import horse from './horse.js';
import wolf from './wolf.js';
import tiger from './tiger.js';
import bear from './bear.js';
import elephant from './elephant.js';

import brachio from './brachio.js';
import para from './para.js';
import trike from './trike.js';
import steg from './steg.js';
import trex from './trex.js';
import raptor from './raptor.js';

export const ANIMALS = [cow, horse, wolf, tiger, bear, elephant];
export const DINOS = [brachio, para, trike, steg, trex, raptor];

export const CREATURES = {};
for (const d of [...ANIMALS, ...DINOS]) {
  if (CREATURES[d.id]) throw new Error('duplicate creature id: ' + d.id);
  CREATURES[d.id] = d;
  if (d.build) {          // has its own procedural body: register its shape and skin with the shared animal engine
    SPECIES[d.id] = d.build; COAT[d.id] = d.coat || ''; BUMP[d.id] = d.bump ?? 0.004; ROUGH[d.id] = d.rough ?? 0.8; SHEEN[d.id] = d.sheen ?? null;
  }
}
/** the procedural look a creature falls back on: its own id, or `look: 'horse'` to borrow another creature's body and coat */
export const lookOf = (id) => (CREATURES[id] && CREATURES[id].look) || id;
