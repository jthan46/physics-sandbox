# Toppleworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jthan46/physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/jthan46/physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Toppleworks is a physics sandbox where you build towers, spring-suspension cars and catapults from crates, planks, wheels, springs and bombs, then run the simulation, topple everything, and beat three challenge cards.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and visit
http://localhost:8080). The yard opens in build mode on the first challenge:

- **Tools** — pick a part (crate, plank, beam, ball, boulder, wheel, motor
  wheel, star block, bomb) and click the yard to spawn it. The **Spring** tool
  links two parts together; **Move** drags parts around; **Erase** removes them.
- **Precise placing** — scroll the mouse wheel or press Q/E to rotate the
  selected part (or the next one you spawn) in 15° steps; the build grid shows
  while the simulation is paused.
- **Run** — press Run (or Space) to start physics. Double-click a bomb, hover
  it and press X, or hit **Detonate** to set bombs off. C reloads the scene,
  Delete removes the selected part.
- **Challenges** — *Star Drop* (get all three star blocks onto the ground),
  *Crate Run* (park the gold crate in the green goal zone) and *Topple Test*
  (tip or drop every tagged part). A banner and a fanfare mark each win, and
  free play is one click away.

## How it is built

Everything is hand-written, with no library and no network request:

- `game/src/physics.js` — an impulse-solver engine: SAT collision for boxes
  (reference-face clipping, so stacks rest flat) and circles, friction,
  restitution, sleeping bodies, distance springs, motorised wheels and radial
  bomb blasts.
- `game/src/world.js` — the sandbox: the stage, the part catalogue, spawning
  and detonations.
- `game/src/scenes.js` and `game/src/challenges.js` — the dioramas, the three
  challenge setups and their win checks.
- `game/src/render.js`, `game/src/ui.js`, `game/src/input.js`,
  `game/src/audio.js` — canvas rendering with materials and particles, the DOM
  toolbar and challenge cards, pointer/keyboard control, and synthesised
  Web Audio sound (impacts, blasts, a win arpeggio) with no audio files.

`main.ts` hands the game in: it copies `game/` and `screenshots/` to the
output directory and writes `dossier.json` with the vendored make.fun library
in `vendor/`. Deterministic screenshot scenes live at
`game/?shot=start&seed=1`, `game/?shot=play&seed=1` and `game/?shot=end&seed=1`.
