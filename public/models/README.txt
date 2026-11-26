YOUR 3D MODELS GO HERE
======================

Drop a .glb file in this folder (for example horse.glb), then tell the creature to use it:

  1. Open  http://localhost:3000/lab  , choose the creature, and drop the file on the page.
     You see the model next to the built-in animal, so you can fix its facing and size and see which animation clips it has.
  2. Press "Copy block" and paste it into  src/game/creatures/<creature>.js  (replace the  model: { ... }  part at the bottom).
  3. Reload the game.

If the file is missing or broken, the built-in animal is used instead and the browser console explains why.
Full guide with every option:  src/game/creatures/README.md

sample_quadruped.glb is a tiny animated test dummy (idle / walk / run / attack / death). To see the importer work right away, open
src/game/creatures/horse.js and set   model: { file: 'sample_quadruped.glb' }   - the horses become blocky four-legged dummies that
walk and run. Set it back to null to get the normal horse. Delete this file whenever you like.
