// Headless checks for When the Mountain Calls.
// Run with: node --experimental-detect-module test-headless.mjs
// (or plain `node test-headless.mjs` once the repo has a package.json with "type": "module").
// Exits non-zero if any check fails. This file is a dev tool, not part of the hand-in.
import { createWorld, startRun, playerAction, snapshot, triggerMutation, hurtPlayer } from './game/src/world.js';
import { bfsPath, FLOOR_PASS, gearSpawnRegion } from './game/src/regions.js';
import { makeClue, neededGearFor, QUEST_TYPES } from './game/src/quest.js';
import { GEAR_DEFS } from './game/src/config.js';

const SEEDS = 100;
let failures = 0;

function check(name, ok, detail) {
  if (ok) {
    console.log('PASS ' + name);
  } else {
    failures++;
    console.log('FAIL ' + name + (detail ? ' — ' + detail : ''));
  }
}

function gearName(id) {
  const def = GEAR_DEFS.find((g) => g.id === id);
  return def ? def.name : id;
}

// 1. Graph connectivity in Ascent and Mutated Return phases, plus gear-before-gate.
(function connectivity() {
  let bad = 0;
  let badDetail = '';
  const gateGear = { F: 'lantern', X: 'pick', V: 'bell' };
  for (let s = 1; s <= SEEDS; s++) {
    const world = createWorld('headless-' + s);
    for (let i = 0; i < 9; i++) {
      const r = world.regions[i];
      if (!bfsPath(r.grid, r.entry.x, r.entry.y, r.exit.x, r.exit.y, FLOOR_PASS)) {
        bad++;
        badDetail = 'seed headless-' + s + ' region ' + (i + 1) + ' ascent unreachable';
      }
      for (let y = 0; y < 24; y++) {
        for (let x = 0; x < 48; x++) {
          const ch = r.grid[y][x];
          if (gateGear[ch]) {
            const need = gateGear[ch];
            const spawnAt = gearSpawnRegion(need);
            if (spawnAt < 0 || spawnAt > i) {
              bad++;
              badDetail = 'seed headless-' + s + ' gate ' + ch + ' in region ' + (i + 1) + ' but ' + need + ' spawns at ' + spawnAt;
            }
          }
        }
      }
    }
    triggerMutation(world);
    for (let i = 0; i < 8; i++) {
      const r = world.regions[i];
      if (!bfsPath(r.grid, r.entry.x, r.entry.y, r.exit.x, r.exit.y, FLOOR_PASS)) {
        bad++;
        badDetail = 'seed headless-' + s + ' region ' + (i + 1) + ' mutated return unreachable';
      }
    }
  }
  check('connectivity 100 seeds (ascent + mutated return, gear before gate)', bad === 0, badDetail);
})();

// 2. Quest and clue solvability for every quest type.
(function questSolvability() {
  let bad = 0;
  let badDetail = '';
  const seenTypes = new Set();
  for (let s = 1; s <= SEEDS; s++) {
    const world = createWorld('headless-' + s);
    seenTypes.add(world.quest.type);
    const need = neededGearFor(world.quest.type);
    if (!world.quest.clue.includes(gearName(need))) {
      bad++;
      badDetail = 'seed headless-' + s + ' clue does not name ' + gearName(need);
    }
    if (gearSpawnRegion(need) < 0) {
      bad++;
      badDetail = 'seed headless-' + s + ' needed gear ' + need + ' never spawns';
    }
  }
  for (const type of QUEST_TYPES) {
    const world = createWorld('quest-' + type);
    world.quest.type = type;
    world.quest.clue = makeClue(type, world.regions);
    const need = neededGearFor(type);
    if (!world.quest.clue.includes(gearName(need))) {
      bad++;
      badDetail = 'forced quest ' + type + ' clue does not name ' + gearName(need);
    }
    if (type === 'relic') {
      const hasRelic = world.regions.some((r) => r.relic);
      if (!hasRelic) {
        bad++;
        badDetail = 'forced quest relic has no relic placed';
      }
    }
    if (type === 'curse') {
      const totems = world.regions.reduce((n, r) => n + r.totems.length, 0);
      if (totems < 3) {
        bad++;
        badDetail = 'forced quest curse has only ' + totems + ' totems';
      }
    }
    if (type === 'beast') {
      const hasBeast = world.regions.some((r) => r.beast);
      if (!hasBeast) {
        bad++;
        badDetail = 'forced quest beast has no beast placed';
      }
    }
  }
  check('quest + clue solvability (all 3 quest types)', bad === 0, badDetail);
  console.log('INFO quest types seen across 100 seeds: ' + Array.from(seenTypes).join(', '));
})();

// 3. Determinism: same seed + same keystrokes = identical world state.
(function determinism() {
  const script = [
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'move', dx: 0, dy: 1 },
    { kind: 'wait' },
    { kind: 'move', dx: -1, dy: 0 },
    { kind: 'move', dx: 0, dy: -1 },
    { kind: 'wait' },
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'move', dx: 0, dy: 1 },
    { kind: 'move', dx: 0, dy: 1 },
    { kind: 'wait' },
    { kind: 'move', dx: -1, dy: 0 },
    { kind: 'move', dx: 0, dy: -1 },
    { kind: 'wait' },
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'move', dx: 0, dy: 1 },
    { kind: 'move', dx: 1, dy: 0 },
    { kind: 'wait' },
    { kind: 'move', dx: 0, dy: -1 },
  ];
  const a = createWorld('determinism-1');
  const b = createWorld('determinism-1');
  startRun(a);
  startRun(b);
  for (const action of script) {
    playerAction(a, action);
    playerAction(b, action);
  }
  const same = snapshot(a) === snapshot(b);
  check('determinism (same seed + same keystrokes)', same, same ? '' : 'snapshots differ');
})();

// 4. Permadeath resets state cleanly.
(function permadeath() {
  const world = createWorld('permadeath-1');
  startRun(world);
  world.player.hp = 1;
  hurtPlayer(world, 1, 'Test blow.');
  const died = world.screen === 'DEATH';
  const before = snapshot(world);
  playerAction(world, { kind: 'move', dx: 1, dy: 0 });
  const frozen = snapshot(world) === before;
  const fresh = createWorld('permadeath-1');
  const clean = fresh.screen === 'TITLE' && fresh.player.hp === fresh.player.maxHp && fresh.turns === 0;
  check('permadeath (death sticks, world frozen, restart clean)', died && frozen && clean, 'died=' + died + ' frozen=' + frozen + ' clean=' + clean);
})();

console.log(failures === 0 ? 'ALL HEADLESS CHECKS PASSED' : failures + ' CHECK(S) FAILED');
process.exit(failures === 0 ? 0 : 1);
