// Toppleworks entry point: wires the sandbox, renderer, toolbar, pointer and
// sound together, loads the opening scene (or a deterministic ?shot= scene
// for screenshots) and runs the fixed-step loop.

import { STEP, WORLD_WIDTH } from './config.js';
import { Random } from './random.js';
import { Sandbox } from './world.js';
import { Particles, Renderer } from './render.js';
import { AudioEngine } from './audio.js';
import { PointerController } from './input.js';
import { Ui } from './ui.js';
import { CHALLENGES, challengeById } from './challenges.js';
import { buildEndScene, buildPlayScene, buildStartScene } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
const rng = new Random(seed);
void rng; // scenes are laid out by hand; the seed is kept for shot parity

const canvas = document.getElementById('game');
const sandbox = new Sandbox();
const renderer = new Renderer(canvas);
const particles = new Particles();
const audio = new AudioEngine();

let paused = true;
let activeChallenge = null;
let won = false;
let simTime = 0;
let checkTimer = 0;
let timedBomb = null; // { body, at } for the play shot's scripted blast

sandbox.physics.onImpact = (a, b, speed, x, y) => {
  audio.impact(speed);
  if (speed > 230) particles.dust(x, y, speed);
};

function detonate(body) {
  const x = body.x;
  const y = body.y;
  const power = sandbox.detonate(body);
  if (power <= 0) return;
  audio.explode();
  particles.burst(x, y, 42, '#ffb02e', 430, 0.6, 5);
  particles.burst(x, y, 26, '#5a5a60', 300, 0.9, 6);
  particles.burst(x, y, 16, '#e04b3a', 520, 0.45, 4);
}

function detonateAll() {
  for (const body of [...sandbox.bodies]) {
    if (body.isBomb) detonate(body);
  }
}

function loadChallenge(id) {
  timedBomb = null;
  won = false;
  activeChallenge = id;
  ui.hideBanner();
  if (id === null) {
    sandbox.clear();
    sandbox.spawn('crate', 300, 640);
    sandbox.spawn('crate', 352, 640);
    sandbox.spawn('ball', 900, 640);
    ui.setStatus('Free play: pick a tool and click the yard to build.');
  } else {
    challengeById(id).build(sandbox);
    ui.setStatus(`${challengeById(id).name}: arrange your build, then press Run.`);
  }
  input.selected = null;
  setPaused(true);
  ui.setActiveChallenge(id);
}

function setPaused(value) {
  paused = value;
  ui.setPaused(paused);
}

const ui = new Ui({
  setTool: (tool) => {
    input.setTool(tool);
    ui.setTool(tool);
    audio.ensure();
  },
  togglePause: () => setPaused(!paused),
  clearAll: () => loadChallenge(activeChallenge),
  loadChallenge: (id) => loadChallenge(id),
  detonateAll: () => {
    setPaused(false);
    detonateAll();
  },
});

const input = new PointerController(canvas, renderer, sandbox, {
  userGesture: () => audio.ensure(),
  togglePause: () => setPaused(!paused),
  clearAll: () => loadChallenge(activeChallenge),
  detonate: (body) => {
    setPaused(false);
    detonate(body);
  },
  spawned: () => audio.pop(),
  changed: () => {},
});

// Opening state: a shot scene when asked, otherwise Star Drop ready to build.
if (shot === 'start' || shot === 'build') {
  buildStartScene(sandbox);
  setPaused(true);
  ui.setStatus('Build mode: tower and car, ready to arrange.');
} else if (shot === 'play' || shot === 'collapse' || shot === 'flight') {
  const scene = buildPlayScene(sandbox);
  if (scene.bomb) timedBomb = { body: scene.bomb, at: 0.8 };
  setPaused(false);
  ui.setStatus('Live: the bomb at the tower base is about to blow.');
} else if (shot === 'end') {
  buildEndScene(sandbox);
  activeChallenge = 'star-drop';
  won = true;
  setPaused(true);
  ui.setActiveChallenge('star-drop');
  ui.markDone('star-drop');
  ui.showBanner('🏆 Star Drop — complete! All three stars are down.');
  ui.setStatus('Star Drop complete: every star block rests on the ground.');
} else {
  loadChallenge('star-drop');
}
ui.setTool('move');
input.setTool('move');

renderer.resize();
window.addEventListener('resize', () => renderer.resize());

let last = performance.now();
let accumulator = 0;

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1;

  if (!paused) {
    accumulator += dt;
    while (accumulator >= STEP) {
      accumulator -= STEP;
      sandbox.step(STEP);
      simTime += STEP;
      if (timedBomb && simTime >= timedBomb.at) {
        detonate(timedBomb.body);
        timedBomb = null;
      }
      // Challenge checks run on simulation time, a few times a second.
      checkTimer += STEP;
      if (activeChallenge && !won && checkTimer > 0.2) {
        checkTimer = 0;
        const challenge = challengeById(activeChallenge);
        if (challenge && challenge.check(sandbox)) {
          won = true;
          audio.win();
          particles.confetti(WORLD_WIDTH / 2, 190);
          ui.markDone(activeChallenge);
          ui.showBanner(`🏆 ${challenge.name} — complete!`);
          ui.setStatus(`${challenge.name} complete. Keep playing, or load another challenge.`);
        }
      }
    }
  }

  input.applyDrag(paused);
  particles.update(dt);
  audio.flush(now);
  renderer.draw(sandbox, {
    time: simTime + dt,
    paused,
    selected: input.selected,
    ghost: input.ghost,
    particles,
  });
}
requestAnimationFrame(frame);

window.__toppleworks = { sandbox, ui, input, CHALLENGES };
