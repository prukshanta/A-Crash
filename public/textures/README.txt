YOUR GROUND TEXTURES GO HERE
============================

Drop a seamless (tiling) .jpg or .png here, then use it for one of the six ground layers:

  1. Open  http://localhost:3000/models  , choose "Ground texture", pick the layer (grass, forest, rock, sand, snow, dirt) and drop the picture on the page.
     You see it tiled 3 x 3 exactly as large as the game tiles it, so you can spot seams.
  2. Press "Copy block" and paste it into  src/game/custom/land.js  (replace that layer's line).
  3. Reload the game.

If the picture is missing or broken, the built-in ground is used instead and the browser console explains why.
Full guide:  src/game/custom/README.md

sample_cobble.png is a tiny test texture. To see it work, in  src/game/custom/land.js  write   grass: { ...LAYER, file: 'sample_cobble.png' }.
