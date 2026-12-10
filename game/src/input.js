// input.js — keyboard input, one turn per keypress. Arrow keys and HJKL move, Space or .
// waits a turn, 1-4 answer an open encounter, T cycles the torch, Enter starts, R reseeds.
const MOVES = {
  ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0],
  KeyH: [-1, 0], KeyJ: [0, 1], KeyK: [0, -1], KeyL: [1, 0],
  Numpad8: [0, -1], Numpad2: [0, 1], Numpad4: [-1, 0], Numpad6: [1, 0],
  Numpad7: [-1, -1], Numpad9: [1, -1], Numpad1: [-1, 1], Numpad3: [1, 1],
};
const WAIT = new Set(['Space', 'Period', 'Numpad5']);
const CHOICES = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4 };
const CONFIRM = new Set(['Enter', 'NumpadEnter']);
const TORCH = new Set(['KeyT']);
const RESTART = new Set(['KeyR']);

/** A queue of pressed keys, taken once by the loop so no press is lost or counted twice. */
export function createInput() {
  const queue = [];
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (MOVES[event.code] || WAIT.has(event.code) || CHOICES[event.code] || CONFIRM.has(event.code) || TORCH.has(event.code) || RESTART.has(event.code)) {
      queue.push(event.code);
      event.preventDefault();
    }
  });
  return {
    /** The key codes pressed since the last call, in order. */
    takeKeys() {
      return queue.splice(0, queue.length);
    },
  };
}

/** What one key code means: a move, a wait, a choice, confirm, torch or restart. */
export function interpret(code) {
  if (MOVES[code]) return { kind: 'move', dx: MOVES[code][0], dy: MOVES[code][1] };
  if (WAIT.has(code)) return { kind: 'move', dx: 0, dy: 0 };
  if (CHOICES[code]) return { kind: 'choice', num: CHOICES[code] };
  if (CONFIRM.has(code)) return { kind: 'confirm' };
  if (TORCH.has(code)) return { kind: 'torch' };
  if (RESTART.has(code)) return { kind: 'restart' };
  return { kind: 'none' };
}
