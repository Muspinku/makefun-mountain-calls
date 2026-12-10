import { KEYS, TILE, COLS, ROWS, CANVAS_W, CANVAS_H } from './config.js';

function dirForKey(key) {
  if (KEYS.up.includes(key)) return { x: 0, y: -1 };
  if (KEYS.down.includes(key)) return { x: 0, y: 1 };
  if (KEYS.left.includes(key)) return { x: -1, y: 0 };
  if (KEYS.right.includes(key)) return { x: 1, y: 0 };
  if (KEYS.upLeft.includes(key)) return { x: -1, y: -1 };
  if (KEYS.upRight.includes(key)) return { x: 1, y: -1 };
  if (KEYS.downLeft.includes(key)) return { x: -1, y: 1 };
  if (KEYS.downRight.includes(key)) return { x: 1, y: 1 };
  return null;
}

export function createInput() {
  const state = { queue: [] };
  function push(action) {
    if (state.queue.length > 6) return;
    state.queue.push(action);
  }
  function onKeyDown(ev) {
    const key = ev.key;
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight' || key === ' ') {
      ev.preventDefault();
    }
    if (key.length === 1) push({ kind: 'type', ch: key });
    const dir = dirForKey(key);
    if (dir) {
      push({ kind: 'move', dx: dir.x, dy: dir.y });
      return;
    }
    if (KEYS.wait.includes(key)) {
      push({ kind: 'wait' });
      return;
    }
    if (KEYS.gear.includes(key)) {
      push({ kind: 'gear', slot: KEYS.gear.indexOf(key) });
      return;
    }
    if (KEYS.inspect.includes(key)) {
      push({ kind: 'inspect' });
      return;
    }
    if (KEYS.help.includes(key)) {
      push({ kind: 'help' });
      return;
    }
    if (KEYS.pause.includes(key)) {
      push({ kind: 'pause' });
      return;
    }
    if (KEYS.confirm.includes(key)) {
      push({ kind: 'confirm' });
      return;
    }
    if (KEYS.cancel.includes(key)) {
      push({ kind: 'cancel' });
      return;
    }
    if (key === 'Backspace') {
      push({ kind: 'backspace' });
      return;
    }
  }
  function onBlur() {
    state.queue.length = 0;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('blur', onBlur);
  state.destroy = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('blur', onBlur);
  };
  return state;
}

export function readInput(input) {
  if (input.queue.length === 0) return null;
  return input.queue.shift();
}

export function attachPointer(canvas, onTile) {
  canvas.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (CANVAS_W / rect.width);
    const sy = (ev.clientY - rect.top) * (CANVAS_H / rect.height);
    const tx = Math.floor(sx / TILE);
    const ty = Math.floor(sy / TILE);
    if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) onTile(tx, ty);
  });
}
