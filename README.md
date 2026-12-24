# Longback

A 3D arcade runner in the browser. You surf up the back of a mile-long sky dragon while it writhes. Gravity sticks to its body, so you can slide all the way around it. Dodge fins, jump brambles, outrun its fire, then leap off its brow and break the cursed gem. Each dragon after that is longer, faster and wilder.

## Play

```sh
npm start        # serves the folder on http://localhost:5173
```

There is no build step. three.js loads from jsDelivr, pinned in `src/three.js`.

| | Keyboard | Touch |
|---|---|---|
| Slide around the body | Left / Right or A / D | Drag |
| Jump (hold to float) | Space, Up or W | Tap or flick up |
| Slam, in the air | Down or S | Flick down |
| Boost through anything | Shift or E | Boost button |
| Pause, mute | P or Esc, M | Buttons |

Near misses, embers and smashed crystals fill the boost meter. Near misses and smashes raise the multiplier.

## Code

| File | What it does |
|---|---|
| `src/course.js` | Tuning and obstacle generation. Pure logic, no rendering |
| `src/dragon.js` | Spine simulation, body mesh, head. `frame(s, a, h)` maps body coordinates to the world |
| `src/props.js` | Instanced obstacles, particles, fire lane |
| `src/rider.js` | Rider, board and scarf |
| `src/world.js` | Sky, clouds, pillars, lighting |
| `src/main.js` | Game states, collisions, camera, HUD |
| `src/audio.js` | Synthesised music and effects |
| `src/palettes.js` | One colour world per dragon |

To add an obstacle pattern, add a function to `patterns` in `course.js` and its name to `names`.

## Test

```sh
npm test                       # proves generated courses can be beaten
node tests/smoke.mjs shots/    # a bot plays the real game and takes screenshots (needs Playwright)
```
