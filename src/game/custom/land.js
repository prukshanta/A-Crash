// =====================================================================================================================
//  THE LAND - the ground textures of the island
//
//  The island's shape is generated (the story depends on it), but every ground surface can wear your own texture. There are six:
//     grass   open meadows        forest   needles and leaves under trees        rock   cliffs and mountain sides (also painted onto the stones)
//     sand    beaches             snow     peaks                                 dirt   paths, mud, dry patches
//
//    1. Put a seamless (tiling) picture in  public/textures/   (single-file build: a  textures  folder next to the HTML file). .jpg or .png, any size - it is
//       shrunk to 512 x 512 for the GPU.
//    2. Type its name:   grass: { file: 'meadow.jpg' }
//    3. Optional  normal: 'meadow_n.jpg'  (a normal map); without one the game makes bumps from the picture's brightness.
//
//  A missing / broken picture is ignored and the built-in ground stays. Open  /models  (the Models Lab) to preview a texture before using it.
// =====================================================================================================================
const LAYER = {
  file: null,            // 'my-ground.jpg'
  normal: null,          // optional normal map file
  repeat: 1,             // 1, 2, 3 ... the picture is tiled this many times INSIDE the layer: bigger number = smaller details on the ground
  tint: null,            // 0xRRGGBB multiplier, e.g. 0xffe0c0 warms the picture, null = none
  bump: 1,               // strength of the bumps made from the picture (when no normal map is given). 0 = flat
};
export const LAND = {
  grass: { ...LAYER, file: 'grassland.jpg', repeat: 0 },
  forest: { ...LAYER, file: 'forestland.jpg', repeat: 0 },
  rock: { ...LAYER, file: 'rock.jpg', repeat: 0 },
  sand: { ...LAYER, file: 'images.jpg', repeat: 0 },
  snow: { ...LAYER, file: 'snowland.jpg', repeat: 0 },
  dirt: { ...LAYER, file: 'dirt.jpg', repeat: 0 },
};
