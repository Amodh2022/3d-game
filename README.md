# 3D games

Three browser games built with three.js. No build step. Animation, music and effects are made in code. Longback and Blackwick have no asset files at all; Iron Circuit ships its fighters as models and textures.

- **[Iron Circuit](#iron-circuit)** (`/circuit/`): 3D fighting with a button for each limb.
- **[Longback](#longback)** (`/`): surf up a mile-long sky dragon.
- **[Blackwick](#blackwick)** (`/blackwick/`): 3D shadow fighting.

```sh
npm start        # http://localhost:5173, plus /circuit/ and /blackwick/
npm test
```

## Iron Circuit

A 3D arena fighter: eight original fighters, three arenas, best of three rounds. Arcade is seven fights in a row. Versus puts two people on one keyboard. Practice shows live frame data for every move.

| | One player | Two players: left | Two players: right | Gamepad |
|---|---|---|---|---|
| Move | W A S D or arrows | W A S D | Arrows | Stick or D-pad |
| Left punch, right punch | U, I | T, Y | I, O | X, Y |
| Left kick, right kick | J, K | G, H | K, L | A, B |
| Throw | L | B | M | LB |
| Ignite | O | R | U | RB |
| Comeback (below a quarter health) | P | F | J | LT or RT |

- **Moving**: tap towards or away twice to dash. Tap up or down to sidestep. Hold up to jump, hold down to crouch.
- **Guarding**: hold away. Hold down and away against low attacks.
- **Combos**: buttons chain into strings, and a direction changes the move. Down-forward + right punch launches. Keep hitting while they are in the air, or drive them into the wall.
- **Throws**: a grabbed player can escape by pressing the punch shown on screen.
- **Ignite**: once a round, for ten seconds. Hits hurt through a guard and win back grey health. Press it again to spend it on one big hit.

Phones get a stick and buttons. Add `?q=0` to `?q=3` to the address to fix the graphics quality; otherwise the game lowers it by itself when frames run slow.

| File | What it does |
|---|---|
| `circuit/kits.js` | Every fighter's moves, throws and frame data. Tune or add moves here |
| `circuit/sim.js` | 60 Hz fight simulation: hits, guard, juggles, walls, throws. No rendering |
| `circuit/ai.js`, `input.js` | Computer opponents; keyboard, touch and gamepads |
| `circuit/poses.js`, `anim.js`, `pose.js`, `rig.js` | Poses, how they blend, and the skeleton solver |
| `circuit/model.js`, `body.js` | Loads the fighters (plain JSON plus WebP textures); their materials |
| `circuit/stages.js`, `fx.js`, `post.js` | Arenas, impacts, bloom and focus |
| `circuit/audio.js` | Synthesised music and effects |
| `circuit/main.js` | Screens, rounds, camera, HUD |
| `circuit/tools/` | `bake.py` builds the fighters in `cast/` from `cast.json`, `portraits.mjs` renders their pictures |

`node tests/circuit.smoke.mjs shots/ [stages|flow|ends|moves|input|phone]` checks it in a real browser and takes screenshots (needs Playwright).

**Credits.** The fighters are built from [MakeHuman](http://www.makehumancommunity.org) data, released under CC0 by Data Collection AB, Joel Palmius and Jonas Hauquier, through the npm package `ara3d-data` 1.4.0. Some clothes and hair come from CC0 community packs by Margaret Toigo, Elvaerwyn, culturalibre, RehmanPolanski, aethelraed, mindfront and wdg. The typeface is Barlow Condensed, under the SIL Open Font License (`circuit/font/OFL.txt`).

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
