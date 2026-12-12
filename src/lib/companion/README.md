# The companion's sprite

`tomato.png` is a sprite sheet of 32 × 32 frames, 8 per row. `tomato.json` is
in Aseprite's "Array" export format: one entry per frame (with its duration)
and one `frameTags` entry per animation. The app plays animations by tag name.

The first version was drawn in code by `scripts/draw-companion.mjs`
(`npm run draw:companion`). To edit it by hand, open `tomato.png` in Aseprite,
LibreSprite, Pixelorama or Piskel, keep the grid, and save over it. Running
the script again overwrites hand edits, so stop using it once you take over.

| Tag       | Used when                                               |
| --------- | ------------------------------------------------------- |
| `box`     | the box alone, while the tomato is out                  |
| `idle`    | the timer is off: peeking out of the box (on the clock) |
| `peek`    | a session starts: it pops out                           |
| `sit`     | focus: sitting on the lid                               |
| `cheer`   | a session ends, or the cursor reached the Start button  |
| `nap`     | a break                                                 |
| `nervous` | drawn, but not used by the timer for now                |
| `lick`    | the cursor comes close while it's already bitten        |
| `hop`     | chasing the cursor                                      |
| `chomp`   | the bite                                                |
| `stand`   | out of the box, standing somewhere on the page          |
| `held`    | carried, or on the way up in a jump                     |
| `fall`    | falling, or on the way down in a jump                   |
| `float`   | under the parachute                                     |
| `dizzy`   | knocked off balance (the page moved under a jump)       |
| `jet`     | flying home on its jetpack                              |
