// DOM user interface: the build/spawn toolbar, the simulation controls and
// the challenge cards. Pure DOM — it reports choices through hooks and never
// touches the physics world itself.

import { PARTS } from './config.js';
import { CHALLENGES } from './challenges.js';

const TOOL_ORDER = [
  ['move', '✋ Move'],
  ['crate', null],
  ['plank', null],
  ['beam', null],
  ['ball', null],
  ['boulder', null],
  ['wheel', null],
  ['motorwheel', null],
  ['star', null],
  ['bomb', null],
  ['spring', '🔗 Spring'],
  ['erase', '⌫ Erase'],
];

export class Ui {
  constructor(hooks) {
    this.hooks = hooks;
    this.toolbar = document.getElementById('toolbar');
    this.cards = document.getElementById('cards');
    this.banner = document.getElementById('banner');
    this.bannerText = document.getElementById('banner-text');
    this.status = document.getElementById('status');
    this.pauseButton = null;
    this.toolButtons = new Map();
    this.cardEls = new Map();
    this.buildToolbar();
    this.buildCards();
    document.getElementById('banner-close').addEventListener('click', () => this.hideBanner());
  }

  buildToolbar() {
    for (const [tool, label] of TOOL_ORDER) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tool';
      button.textContent = label ?? PARTS[tool].label;
      button.dataset.tool = tool;
      button.addEventListener('click', () => this.hooks.setTool(tool));
      this.toolbar.appendChild(button);
      this.toolButtons.set(tool, button);
    }
    const spacer = document.createElement('span');
    spacer.className = 'spacer';
    this.toolbar.appendChild(spacer);

    this.pauseButton = document.createElement('button');
    this.pauseButton.type = 'button';
    this.pauseButton.className = 'tool action';
    this.pauseButton.addEventListener('click', () => this.hooks.togglePause());
    this.toolbar.appendChild(this.pauseButton);

    const boom = document.createElement('button');
    boom.type = 'button';
    boom.className = 'tool action';
    boom.textContent = '💥 Detonate';
    boom.addEventListener('click', () => this.hooks.detonateAll());
    this.toolbar.appendChild(boom);

    const clear = document.createElement('button');
    clear.type = 'button';
    clear.className = 'tool action';
    clear.textContent = 'Clear';
    clear.addEventListener('click', () => this.hooks.clearAll());
    this.toolbar.appendChild(clear);
  }

  buildCards() {
    const heading = document.createElement('h2');
    heading.textContent = 'Challenges';
    this.cards.appendChild(heading);
    for (const challenge of CHALLENGES) {
      const card = document.createElement('section');
      card.className = 'card';
      const title = document.createElement('h3');
      title.textContent = challenge.name;
      const blurb = document.createElement('p');
      blurb.textContent = challenge.blurb;
      const row = document.createElement('div');
      row.className = 'card-row';
      const play = document.createElement('button');
      play.type = 'button';
      play.className = 'tool';
      play.textContent = 'Load';
      play.addEventListener('click', () => this.hooks.loadChallenge(challenge.id));
      const state = document.createElement('span');
      state.className = 'card-state';
      state.textContent = '';
      row.append(play, state);
      card.append(title, blurb, row);
      this.cards.appendChild(card);
      this.cardEls.set(challenge.id, { card, state });
    }
    const free = document.createElement('button');
    free.type = 'button';
    free.className = 'tool wide';
    free.textContent = 'Free play — empty yard';
    free.addEventListener('click', () => this.hooks.loadChallenge(null));
    this.cards.appendChild(free);
  }

  setTool(tool) {
    for (const [name, button] of this.toolButtons) {
      button.classList.toggle('active', name === tool);
    }
  }

  setPaused(paused) {
    this.pauseButton.textContent = paused ? '▶ Run' : '⏸ Pause';
  }

  setActiveChallenge(id) {
    for (const [cid, els] of this.cardEls) {
      els.card.classList.toggle('active', cid === id);
    }
  }

  markDone(id) {
    const els = this.cardEls.get(id);
    if (els) els.state.textContent = '✓ Done';
  }

  showBanner(text) {
    this.bannerText.textContent = text;
    this.banner.hidden = false;
  }

  hideBanner() {
    this.banner.hidden = true;
  }

  setStatus(text) {
    this.status.textContent = text;
  }
}
