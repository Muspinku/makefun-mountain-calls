import { DEFAULT_SEED } from './config.js';
import { createWorld, startRun, playerAction } from './world.js';
import { render } from './render.js';
import { createInput, readInput, attachPointer } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

if (shotParam) {
  const world = createWorld(seedParam || '14');
  stageShot(world, shotParam);
  render(ctx, world);
  render(ctx, world);
  window.__shotReady = true;
  announce('Shot ' + shotParam + ' staged.');
} else {
  let world = createWorld(seedParam || DEFAULT_SEED);
  const input = createInput();
  let pendingGear = -1;
  let lastAnnounce = '';

  attachPointer(canvas, (x, y) => {
    if (world.screen !== 'PLAY') return;
    playerAction(world, { kind: 'inspect', x, y });
    if (world.inspect) announce(world.inspect);
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && world.screen === 'PLAY') world.screen = 'PAUSED';
  });

  function say(text) {
    if (!text || text === lastAnnounce) return;
    lastAnnounce = text;
    announce(text);
  }

  function handleAction(act) {
    if (world.screen === 'TITLE') {
      if (act.kind === 'type') {
        if (world.seedDraft.length < 24) world.seedDraft += act.ch;
        return;
      }
      if (act.kind === 'backspace') {
        world.seedDraft = world.seedDraft.slice(0, -1);
        return;
      }
      if (act.kind === 'confirm') {
        world = createWorld(world.seedDraft || DEFAULT_SEED);
        startRun(world);
        say('The climb begins. ' + world.quest.title + '.');
      }
      return;
    }
    if (world.screen === 'DEATH' || world.screen === 'VICTORY') {
      if (act.kind === 'confirm') {
        world = createWorld(world.seedDraft || DEFAULT_SEED);
        startRun(world);
        say('A fresh run. Same mountain, same seed.');
        return;
      }
      if (act.kind === 'type') {
        if (world.seedDraft.length < 24) world.seedDraft += act.ch;
        return;
      }
      if (act.kind === 'backspace') {
        world.seedDraft = world.seedDraft.slice(0, -1);
        return;
      }
      return;
    }
    if (act.kind === 'help') {
      if (world.screen === 'HELP') world.screen = 'PLAY';
      else if (world.screen === 'PLAY') world.screen = 'HELP';
      return;
    }
    if (act.kind === 'cancel') {
      if (world.screen === 'HELP') {
        world.screen = 'PLAY';
        return;
      }
      if (world.pendingSwap) {
        const res = playerAction(world, { kind: 'cancelSwap' });
        say(res.msg);
        return;
      }
      pendingGear = -1;
      return;
    }
    if (act.kind === 'pause') {
      if (world.screen === 'PLAY') world.screen = 'PAUSED';
      else if (world.screen === 'PAUSED') world.screen = 'PLAY';
      return;
    }
    if (world.screen !== 'PLAY') return;
    if (world.pendingSwap) {
      if (act.kind === 'gear') {
        const res = playerAction(world, { kind: 'swap', slot: act.slot });
        say(res.msg);
      }
      return;
    }
    if (act.kind === 'gear') {
      pendingGear = act.slot;
      const id = world.player.gear[act.slot];
      say(id ? 'Choose a direction for the gear, or Space to use it where you stand.' : 'That slot is empty.');
      return;
    }
    if (act.kind === 'move') {
      if (pendingGear >= 0) {
        const slot = pendingGear;
        pendingGear = -1;
        const res = playerAction(world, { kind: 'gear', slot, dx: act.dx, dy: act.dy });
        say(res.msg || 'The gear does its work.');
        return;
      }
      const res = playerAction(world, { kind: 'move', dx: act.dx, dy: act.dy });
      if (!res.ok) say(res.msg);
      else if (world.screen === 'DEATH') say(world.deathCause);
      else if (world.screen === 'VICTORY') say(world.victoryText);
      return;
    }
    if (act.kind === 'wait') {
      if (pendingGear >= 0) {
        const slot = pendingGear;
        pendingGear = -1;
        const res = playerAction(world, { kind: 'gear', slot, dx: 0, dy: 0 });
        say(res.msg || 'The gear does its work.');
        return;
      }
      playerAction(world, { kind: 'wait' });
      return;
    }
    if (act.kind === 'inspect') {
      const tx = world.player.x + world.player.dir.x;
      const ty = world.player.y + world.player.dir.y;
      playerAction(world, { kind: 'inspect', x: tx, y: ty });
      if (world.inspect) say(world.inspect);
      return;
    }
  }

  function frame() {
    const act = readInput(input);
    if (act) handleAction(act);
    render(ctx, world);
    requestAnimationFrame(frame);
  }
  render(ctx, world);
  requestAnimationFrame(frame);
}
