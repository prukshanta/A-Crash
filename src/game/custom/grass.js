// =====================================================================================================================
//  GRASS - your own blade / tuft, and how the built-in grass looks
//
//  The built-in grass is a field of thin blades. Tune them with the numbers below, or replace the blade with a model of your own:
//
//    1. Make (or download) a small grass tuft / blade / weed as a .glb. It can be any size: it is fitted to height 1 and standing on y = 0.
//    2. Put it in  public/models/   and type its name:   file: 'my-tuft.glb'
//    3. Open  /models  (the Models Lab) to see it next to the built-in blade.
//
//  Grass is drawn tens of thousands of times, so a model must be tiny (up to 64 triangles). The game then draws fewer, bigger tufts to keep the
//  frame rate: raise  density  / lower  height  if you want a denser, shorter lawn of your tufts.
// =====================================================================================================================
export const GRASS = {
   file: 'sample_tuft.glb',
  look: 'file',
  height: 1.15,
  width: 1.3,              // multiplier of the blade width (a model: how wide the tuft is compared to its height)
  density: 0,            // multiplier of how many blades grow (0 .. 1.5)
  colors: {              // 0xRRGGBB, or null to keep the built-in colours (only for the built-in blade or look: 'game')
    root:  0x061003,          // dark colour at the bottom of a blade               (built-in 0x061003)
    tip: 0x2b5210,           // fresh colour at the top                            (built-in 0x2b5210)
    dry: 0x423a12,           // sun-dried patches                                  (built-in 0x423a12)
  },
};
