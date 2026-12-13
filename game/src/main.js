// main.js — boot and the one loop: input is read every keypress, the world advances one
// keyboard turn at a time, and the renderer paints what is there. The game moves between
// four screens: title, play, game over and escaped.
//
// ?seed=N fixes the pass. ?shot=cover|map|encounter|debrief (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { createWorld, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './world.js';
import { createInput, interpret } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);

function runShot(name) {
  const scene = stageShot(name, world);
  window.__shotInfo = scene.info;
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.screen = SCREEN_PLAY;
    announce(`Playing. ${world.state.quest.verb}.`);
  }

  function handleKey(code) {
    const action = interpret(code);
    const state = world.state;
    if (action.kind === 'confirm' && (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER || state.screen === SCREEN_WON)) {
      startGame();
      return;
    }
    if (action.kind === 'restart') {
      world.reset();
      world.state.screen = SCREEN_PLAY;
      announce('A new seed. The pass is different.');
      return;
    }
    if (state.screen !== SCREEN_PLAY) return;
    if (action.kind === 'torch') {
      world.cycleTorch();
      return;
    }
    if (action.kind === 'choice' && state.choice) {
      world.choose(action.num);
      return;
    }
    if (action.kind === 'move') {
      const result = world.step(action.dx, action.dy);
      if (result === 'over') announce(`Dead. ${state.outcome ? state.outcome.cause : ''}`);
      else if (result === 'won') announce('You walk out alive.');
      return;
    }
  }

  function frame() {
    requestAnimationFrame(frame);
    const keys = input.takeKeys();
    for (const code of keys) handleKey(code);
    renderer.draw(world.state);
  }

  announce('When the Mountain Calls. Press Enter to cross the pass.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
