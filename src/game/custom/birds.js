// =====================================================================================================================
//  BIRDS - one flock for the OVER WORLD and a separate one for the DINOSAUR WORLD
//  Leave a block alone and the built-in birds are used (a black silhouette gliding in circles; the dinosaur world gets bigger,
//  darker, slower "pterosaur" shapes). Fill in  file / files / build  to fly your own model instead - each world independently.
//
//    1. Put the .glb in  public/models/   and type its name:   file: 'my-bird.glb'     (several: files: ['a.glb', 'b.glb'] - the flock mixes them)
//    2. Open  /models  (the Models Lab) to check  facing / size  and copy the block it prints.
//    3. Or build one in code:   build: ({ THREE, mat, box }) => group     (faces +x, wings spread along z, origin in the middle of the body)
//
//  The model is shown as it is (it is not animated by the game). `flap: true` bends the wings up and down with a shader: any part of the model that is
//  far from the body centre line swings more, so a bird with its wings spread out works best. Textures and materials of the file are kept.
// =====================================================================================================================
const BASE = {
  count: 16,             // how many fly around you
  file: null, files: null, build: null,
  shape: 'bird',         // built-in look: 'bird' | 'pterosaur'   (only when you give no model)
  color: 0x15171a,       // built-in silhouette colour (0xRRGGBB)
  facing: '+z',          // the way your model looks inside its file: '+x' '-x' '+z' '-z'
  size: 1.0,             // metres from beak to tail (the built-in birds are about 1 m)
  scale: 1,
  yaw: 0,                // degrees
  sizeVar: [0.8, 1.4],   // every bird gets a random size multiplier between these
  flap: true,            // wings flap (shader). false = a rigid model gliding
  flapRate: 9,           // flaps per ... (bigger = faster)
  glide: 0.45,           // 0..1 how often they glide with still wings
  altitude: [40, 110],   // metres above the ground
  radius: [60, 200],     // size of the circles they fly
  speed: [9, 13],        // metres per second along the circle
};

export const BIRDS = {
  // ---------------------------------------------------------------- the over world
    world: {
    ...BASE,
    file: 'bird.glb',
    yaw: -90,
  },
  // ---------------------------------------------------------------- the dinosaur world
    dino: {
    ...BASE,
    file: 'pteranodon.glb',
    size: 3.4,
  },
};
