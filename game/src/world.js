import { PLAYER_HP, DEFAULT_SEED, COLS, ROWS, LEGEND, ENEMY_DEFS, GEAR_DEFS } from './config.js';
import { hashSeed, makeRng } from './random.js';
import { generateRegions, tileAt, setTile } from './regions.js';
import { rollQuest, makeClue, questTitle, questObjective, questProgress } from './quest.js';
import { tryPickup, confirmSwap, cancelSwap, useGear, gearById } from './gear.js';
import { makeEnemy, enemyAt, computeIntent, executeEnemy, hurtEnemy, hurtPlayer, resolveTileEffects } from './enemies.js';

export function regionAt(world) {
  return world.regions[world.regionIndex];
}

function computeIntents(world) {
  const region = regionAt(world);
  for (const e of region.enemies) {
    if (!e.intent) computeIntent(world, region, e);
  }
}

export function createWorld(seedStr) {
  const seed = String(seedStr || DEFAULT_SEED);
  const rng = makeRng(hashSeed(seed));
  const regions = generateRegions(rng.fork(7));
  const questType = rollQuest(rng.fork(11));
  const world = {
    seedStr: seed,
    rng,
    regions,
    regionIndex: 0,
    quest: {
      type: questType,
      title: questTitle(questType),
      clue: makeClue(questType, regions),
      done: false,
      totemsBroken: 0,
      relicTaken: false,
      beastOut: false,
      cleansed: false,
    },
    player: {
      x: 0,
      y: 0,
      hp: PLAYER_HP,
      maxHp: PLAYER_HP,
      dir: { x: 0, y: 1 },
      gear: [null, null, null],
      lanternOn: false,
      lanternFuel: 0,
      hookCd: 0,
      cloakSteps: 0,
      anchored: null,
      winded: 0,
    },
    log: [],
    screen: 'TITLE',
    turns: 0,
    highestRegion: 0,
    mutated: false,
    blizzard: false,
    banner: '',
    deathCause: '',
    victoryText: '',
    pendingSwap: null,
    inspect: null,
    seedDraft: seed,
    cursePressure: 0,
    apexWoken: false,
    regionJustChanged: false,
    stats: { moves: 0, fights: 0, gearUses: 0, cluesRead: 0, gatesOpened: 0 },
  };
  const start = regions[0].entry;
  world.player.x = start.x;
  world.player.y = start.y;
  return world;
}

export function startRun(world) {
  world.screen = 'PLAY';
  world.log.push('The mountain calls. ' + world.quest.title + '.');
  world.log.push('Waystone carving: ' + world.quest.clue);
  world.stats.cluesRead++;
  computeIntents(world);
}

export function die(world, cause) {
  world.screen = 'DEATH';
  world.deathCause = cause;
  world.log.push('The run ends here.');
}

export function win(world) {
  world.screen = 'VICTORY';
  const s = world.stats;
  world.victoryText =
    'Quest complete in ' + world.turns + ' turns. Fights won: ' + s.fights +
    '. Gear used: ' + s.gearUses + '. Clues read: ' + s.cluesRead +
    '. Seed: ' + world.seedStr + '.';
  world.log.push('You made it home. The mountain lets you go.');
}

function nearChasm(grid, x, y) {
  return (
    tileAt(grid, x + 1, y) === '~' || tileAt(grid, x - 1, y) === '~' ||
    tileAt(grid, x, y + 1) === '~' || tileAt(grid, x, y - 1) === '~'
  );
}

export function triggerMutation(world) {
  if (world.mutated) return;
  world.mutated = true;
  world.blizzard = true;
  world.banner = 'THE MOUNTAIN SHIFTS — THE PASS HAS CHANGED';
  world.log.push('The mountain shifts. Bridges fall. The way home is not the way you came.');
  for (let i = 0; i < 8; i++) {
    const r = world.regions[i];
    const rng = world.rng.fork(100 + i);
    for (let k = 0; k < 5; k++) {
      const x = rng.int(1, COLS - 2);
      const y = rng.int(1, ROWS - 2);
      if (r.grid[y][x] !== '.') continue;
      if (r.path && r.path.indexOf(x + ',' + y) >= 0) continue;
      if (!nearChasm(r.grid, x, y)) continue;
      r.grid[y][x] = '~';
    }
    for (let k = 0; k < 4; k++) {
      const x = rng.int(1, COLS - 2);
      const y = rng.int(1, ROWS - 2);
      if (r.grid[y][x] === '~') r.grid[y][x] = '.';
    }
    let spot = null;
    for (let tries = 0; tries < 120 && !spot; tries++) {
      const x = rng.int(1, COLS - 2);
      const y = rng.int(1, ROWS - 2);
      if (r.grid[y][x] !== '.') continue;
      if (enemyAt(r, x, y)) continue;
      spot = { x, y };
    }
    if (spot) {
      const foe = makeEnemy('w', spot.x, spot.y);
      foe.storm = true;
      r.enemies.push(foe);
    }
    r.mutated = true;
  }
  const region = regionAt(world);
  for (const e of region.enemies) e.intent = null;
  computeIntents(world);
}

function checkQuestCompletion(world) {
  const q = world.quest;
  if (q.done) return;
  if (q.type === 'relic' && q.relicTaken) {
    q.done = true;
    world.log.push('The Sun-Idol is yours — and the mountain answers with its wrath.');
    triggerMutation(world);
  } else if (q.type === 'curse' && q.cleansed) {
    q.done = true;
    world.log.push('The frost curse breaks. The mountain shudders and reshapes itself.');
    triggerMutation(world);
  } else if (q.type === 'beast' && q.beastOut) {
    q.done = true;
    world.log.push('The Wyrm is gone. The mountain exhales, and the pass changes behind you.');
    triggerMutation(world);
  }
}

function handleGearEvents(world, events) {
  if (!events) return;
  for (const ev of events) {
    if (ev === 'curseBroken') {
      world.quest.cleansed = true;
      world.log.push('The curse lifts from the shrine stones.');
    }
    if (ev === 'beastOut') {
      const region = regionAt(world);
      if (region.beast) region.beast.out = true;
      world.quest.beastOut = true;
      world.log.push('The Ridge Wyrm is driven from the pass.');
    }
  }
}

function checkRelicHeld(world) {
  const q = world.quest;
  if (q.type !== 'relic' || q.relicTaken) return;
  if (world.player.gear.indexOf('relic') < 0) return;
  const region = regionAt(world);
  q.relicTaken = true;
  if (region.relic) region.relic.taken = true;
  setTile(region.grid, world.player.x, world.player.y, '.');
  world.log.push('You lift the Sun-Idol. It is heavy, and the mountain notices.');
}

function endTurn(world) {
  if (world.screen !== 'PLAY') return;
  const region = regionAt(world);
  if (world.regionJustChanged) {
    world.regionJustChanged = false;
    computeIntents(world);
  } else {
    const foes = region.enemies.slice();
    for (const e of foes) {
      if (world.screen !== 'PLAY') break;
      if (region.enemies.indexOf(e) < 0) continue;
      executeEnemy(world, region, e);
    }
  }
  if (world.screen !== 'PLAY') return;
  const p = world.player;
  if (p.lanternOn) {
    p.lanternFuel--;
    if (p.lanternFuel <= 0) {
      p.lanternFuel = 0;
      p.lanternOn = false;
      world.log.push('The lantern gutters out.');
    }
  }
  if (p.hookCd > 0) p.hookCd--;
  world.turns++;
  checkQuestCompletion(world);
  if (world.screen !== 'PLAY') return;
  if (world.quest.done && world.regionIndex === 0) win(world);
}

function describeTile(world, region, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return 'Beyond the edge of the world.';
  const t = tileAt(region.grid, x, y);
  const foe = enemyAt(region, x, y);
  if (foe) {
    const def = ENEMY_DEFS[foe.type];
    let text = def.name + ' — ' + def.hp + ' hits left. ' + def.desc;
    if (foe.intent && foe.intent.tiles.length > 0) text += ' It is about to act on the marked tiles.';
    return text;
  }
  if (region.beast && region.beast.x === x && region.beast.y === y && !region.beast.out) {
    return 'The Ridge Wyrm. Normal attacks cannot harm it. Lure it to a chasm and ring the Bell.';
  }
  const legend = LEGEND.find((row) => row[0] === t);
  let text = legend ? legend[0] + ' — ' + legend[1] : t + ' — unknown ground.';
  const item = region.items.find((it) => it.x === x && it.y === y);
  if (item) {
    if (item.kind === 'gear') {
      const def = GEAR_DEFS.find((g) => g.id === item.gear);
      if (def) text += ' Here lies the ' + def.name + ': ' + def.traversal + '.';
    } else if (item.kind === 'loot') {
      text += ' Supplies rest here. Step on them to recover 2 HP.';
    }
  }
  if (t === 'F') text += ' The Storm Lantern thaws it.';
  if (t === 'X') text += ' The Iron Pickaxe breaks it.';
  if (t === 'V') text += ' The Resonance Bell shatters it.';
  if (t === 'Y') {
    const totem = region.totems.find((o) => o.x === x && o.y === y);
    text += totem && totem.broken ? ' This totem is already broken.' : ' Strike it with the Iron Pickaxe.';
  }
  if (t === '?') text += ' ' + world.quest.clue;
  if (t === 'R') text += ' The Sun-Idol. Take it and the mountain will answer.';
  if (t === 'A') text += ' The Summit Altar. Cleanse the curse here with lantern light.';
  return text;
}

function stepOntoTile(world, region, tx, ty) {
  const p = world.player;
  const t = tileAt(region.grid, tx, ty);
  if (t === 'R' && world.quest.type === 'relic' && !world.quest.relicTaken) {
    const res = tryPickup(world, 'relic');
    if (res.needsSwap) {
      world.log.push(res.msg);
      return { ok: true, msg: res.msg, consumed: true };
    }
    world.log.push(res.msg);
    checkRelicHeld(world);
    return { ok: true, msg: res.msg, consumed: true };
  }
  if (t === 'R') {
    world.log.push('The Sun-Idol hums, but it is not your quest.');
  }
  const item = region.items.find((it) => it.x === tx && it.y === ty);
  if (item) {
    if (item.kind === 'gear') {
      const res = tryPickup(world, item.gear);
      if (res.needsSwap) {
        world.log.push(res.msg);
        return { ok: true, msg: res.msg, consumed: true };
      }
      const idx = region.items.indexOf(item);
      if (idx >= 0) region.items.splice(idx, 1);
      world.log.push(res.msg);
      return { ok: true, msg: res.msg, consumed: true };
    }
    if (item.kind === 'loot') {
      const idx = region.items.indexOf(item);
      if (idx >= 0) region.items.splice(idx, 1);
      p.hp = Math.min(p.maxHp, p.hp + 2);
      world.log.push('You eat the supplies and recover 2 HP.');
      return { ok: true, msg: 'Supplies eaten.', consumed: true };
    }
  }
  if (t === 'C' && !region.campUsed) {
    region.campUsed = true;
    p.hp = Math.min(p.maxHp, p.hp + 2);
    world.log.push('You rest at the old camp and recover 2 HP.');
  }
  return { ok: true, msg: '', consumed: true };
}

function doMove(world, region, dx, dy) {
  const p = world.player;
  p.dir = { x: dx, y: dy };
  if (p.winded > 0) {
    p.winded--;
    world.log.push('You catch your breath.');
    endTurn(world);
    return { ok: true, msg: 'You catch your breath.', consumed: true };
  }
  const tx = p.x + dx;
  const ty = p.y + dy;
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) {
    return { ok: false, msg: 'Solid rock hems you in.' };
  }
  const tile = tileAt(region.grid, tx, ty);
  if (region.beast && !region.beast.out && region.beast.x === tx && region.beast.y === ty) {
    return { ok: false, msg: 'The Ridge Wyrm is far too mighty to shove. Normal attacks cannot harm it.' };
  }
  const foe = enemyAt(region, tx, ty);
  if (foe) {
    const res = hurtEnemy(world, region, foe, 1, { x: dx, y: dy }, { x: dx, y: dy });
    if (res === 'immune') {
      endTurn(world);
      return { ok: true, msg: 'The Shield Cairn’s armor turns your blow.', consumed: true };
    }
    endTurn(world);
    return { ok: true, msg: res === 'dead' ? 'You break your foe.' : 'You strike your foe.', consumed: true };
  }
  if (tile === '#') return { ok: false, msg: 'Solid rock blocks the way.' };
  if (tile === 'F') return { ok: false, msg: 'A frozen gate seals the way. The Storm Lantern thaws it.' };
  if (tile === 'X') return { ok: false, msg: 'A cracked ice wall blocks the way. The Iron Pickaxe breaks it.' };
  if (tile === 'V') return { ok: false, msg: 'A crystal barrier blocks the way. The Resonance Bell shatters it.' };
  if (tile === 'Y') return { ok: false, msg: 'A cursed totem blocks the way. Strike it with the Iron Pickaxe.' };
  if (tile === '~') return { ok: false, msg: 'You will not step into the chasm.' };

  if (tile === '>') {
    if (world.regionIndex >= 8) return { ok: false, msg: 'There is nowhere further down.' };
    world.regionIndex++;
    world.highestRegion = Math.max(world.highestRegion, world.regionIndex);
    const next = regionAt(world);
    p.x = next.entry.x;
    p.y = next.entry.y;
    p.anchored = null;
    world.regionJustChanged = true;
    world.stats.moves++;
    p.cloakSteps++;
    world.log.push('You descend into ' + next.name + ' — Region ' + (world.regionIndex + 1) + '/9.');
    endTurn(world);
    return { ok: true, msg: 'You descend.', consumed: true };
  }
  if (tile === '<') {
    if (world.regionIndex <= 0) return { ok: false, msg: 'There is nowhere further up.' };
    world.regionIndex--;
    const prev = regionAt(world);
    p.x = prev.exit.x;
    p.y = prev.exit.y;
    p.anchored = null;
    world.regionJustChanged = true;
    world.stats.moves++;
    p.cloakSteps++;
    world.log.push('You climb back into ' + prev.name + ' — Region ' + (world.regionIndex + 1) + '/9.');
    endTurn(world);
    return { ok: true, msg: 'You climb back.', consumed: true };
  }

  p.x = tx;
  p.y = ty;
  world.stats.moves++;
  p.cloakSteps++;
  if (p.anchored && (p.anchored.x !== tx || p.anchored.y !== ty)) p.anchored = null;
  const stepped = stepOntoTile(world, region, tx, ty);
  if (world.screen !== 'PLAY') return stepped;
  const slide = resolveTileEffects(world, region, p, { x: dx, y: dy }, false);
  if (slide === 'fell') return { ok: true, msg: 'You fell.', consumed: true };
  if (world.screen !== 'PLAY') return { ok: true, msg: '', consumed: true };
  endTurn(world);
  return { ok: true, msg: stepped.msg || '', consumed: true };
}

export function playerAction(world, action) {
  if (!world) return { ok: false, msg: '' };
  if (world.screen === 'TITLE' || world.screen === 'HELP' || world.screen === 'PAUSED') {
    return { ok: false, msg: '' };
  }
  if (world.screen === 'DEATH' || world.screen === 'VICTORY') {
    return { ok: false, msg: '' };
  }
  if (world.pendingSwap) {
    if (action.kind === 'swap') {
      const res = confirmSwap(world, action.slot);
      world.log.push(res.msg);
      checkRelicHeld(world);
      checkQuestCompletion(world);
      return { ok: true, msg: res.msg, consumed: false };
    }
    if (action.kind === 'cancelSwap') {
      const res = cancelSwap(world);
      world.log.push(res.msg);
      return { ok: true, msg: res.msg, consumed: false };
    }
    return { ok: false, msg: 'Your pack is full — choose a slot (1-3) or press Esc.' };
  }
  const region = regionAt(world);
  if (action.kind === 'inspect') {
    world.inspect = describeTile(world, region, action.x, action.y);
    return { ok: true, msg: '', consumed: false };
  }
  if (action.kind === 'move') return doMove(world, region, action.dx, action.dy);
  if (action.kind === 'wait') {
    if (world.player.winded > 0) {
      world.player.winded--;
      world.log.push('You catch your breath.');
    } else {
      world.log.push('You wait and listen.');
    }
    endTurn(world);
    return { ok: true, msg: 'You wait.', consumed: true };
  }
  if (action.kind === 'gear') {
    const res = useGear(world, action.slot, action.dx || 0, action.dy || 0);
    if (!res.ok) return { ok: false, msg: res.msg };
    world.stats.gearUses++;
    world.log.push(res.msg);
    if (res.events) handleGearEvents(world, res.events);
    if (world.screen !== 'PLAY') return { ok: true, msg: res.msg, consumed: true };
    if (!res.skipTileEffects) {
      const slide = resolveTileEffects(world, region, world.player, { x: action.dx || 0, y: action.dy || 0 }, false);
      if (slide === 'fell') return { ok: true, msg: res.msg, consumed: true };
    }
    endTurn(world);
    return { ok: true, msg: res.msg, consumed: true };
  }
  return { ok: false, msg: '' };
}

export function objectiveText(world) {
  return questObjective(world);
}

export function progressText(world) {
  return questProgress(world);
}

export function snapshot(world) {
  return JSON.stringify({
    seed: world.seedStr,
    region: world.regionIndex,
    turns: world.turns,
    screen: world.screen,
    mutated: world.mutated,
    blizzard: world.blizzard,
    curse: world.cursePressure,
    player: {
      x: world.player.x,
      y: world.player.y,
      hp: world.player.hp,
      gear: world.player.gear,
      lanternOn: world.player.lanternOn,
      lanternFuel: world.player.lanternFuel,
      hookCd: world.player.hookCd,
      cloakSteps: world.player.cloakSteps,
      winded: world.player.winded,
    },
    quest: world.quest,
    regions: world.regions.map((r) => ({
      grid: r.grid.map((row) => row.join('')),
      enemies: r.enemies,
      items: r.items,
      mutated: r.mutated,
      anchors: r.anchors,
      totems: r.totems,
      relic: r.relic,
      beast: r.beast,
    })),
    log: world.log,
  });
}

export { hurtPlayer };
