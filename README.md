# 3D games

Two browser games built with three.js. No build step, no asset files: models, animation, music and effects are all made in code.

- **[Longback](#longback)** (`/`): surf up a mile-long sky dragon.
- **[Blackwick](#blackwick)** (`/blackwick/`): 3D shadow fighting.

```sh
npm start        # http://localhost:5173 and http://localhost:5173/blackwick/
npm test
```

## Blackwick

Best-of-three duels between shadows, in front of huge suns and moons. Climb a ladder of six opponents, take their weapons, choose an upgrade after each win. Two people can play on one keyboard.

| | Player one | Player two | Touch |
|---|---|---|---|
| Move, hold away to guard | A / D | Left / Right | Stick |
| Jump, crouch | W / S | Up / Down | Stick |
| Strike, kick | J, K | Comma, Period | Buttons |
| Sidestep | Space | Right Shift | Step |
| Shadow strike (full bar) | L | Slash | Shadow |

Strikes chain three deep. Forward or crouch changes the move. Crouch + strike launches for air juggles. Guarding at the last moment parries. Sidesteps dodge everything except sweeps, roundhouses and back-slashes. Below a quarter health your last flame lights: more damage and a head start on the shadow bar.

| File | What it does |
|---|---|
| `blackwick/moves.js` | Poses, frame data and weapons. Add or tune moves here |
| `blackwick/fight.js` | 60 Hz fight simulation: IK, hits, guard, sidestep, juggles. No rendering |
| `blackwick/ai.js`, `roster.js` | Opponent brain, the ladder, upgrades |
| `blackwick/body.js` | Fighter model, cloth, weapon trails |
| `blackwick/arena.js`, `fx.js`, `audio.js` | Six arenas, impacts, sound |
| `blackwick/main.js`, `input.js` | Screens, rounds, camera, controls |

`node tests/blackwick.smoke.mjs shots/ [poses|ladder|input]` checks it in a real browser and takes screenshots (needs Playwright).

## Longback

A 3D arcade runner in the browser. You surf up the back of a mile-long sky dragon while it writhes. Gravity sticks to its body, so you can slide all the way around it. Dodge fins, jump brambles, outrun its fire, then leap off its brow and break the cursed gem. Each dragon after that is longer, faster and wilder.

### Play

three.js loads from jsDelivr, pinned in `src/three.js`.

| | Keyboard | Touch |
|---|---|---|
| Slide around the body | Left / Right or A / D | Drag |
| Jump (hold to float) | Space, Up or W | Tap or flick up |
| Slam, in the air | Down or S | Flick down |
| Boost through anything | Shift or E | Boost button |
| Pause, mute | P or Esc, M | Buttons |

Near misses, embers and smashed crystals fill the boost meter. Near misses and smashes raise the multiplier.

### Code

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

### Test

```sh
npm test                       # proves generated courses can be beaten
node tests/smoke.mjs shots/    # a bot plays the real game and takes screenshots (needs Playwright)
```
