import { GEAR_DEFS } from './config.js';
import { tileAt, setTile } from './regions.js';
import { hurtEnemy, enemyAt, makeEnemy } from './enemies.js';

export function gearById(id) {
  return GEAR_DEFS.find((g) => g.id === id) || null;
}

export function hasGear(world, id) {
  return world.player.gear.indexOf(id) >= 0;
}

export function freeSlot(world) {
  return world.player.gear.indexOf(null);
}

export function tryPickup(world, gearId) {
  const slot = freeSlot(world);
  if (slot >= 0) {
    world.player.gear[slot] = gearId;
    if (gearId === 'lantern') world.player.lanternFuel = 20;
    return { ok: true, msg: 'You take the ' + gearById(gearId).name + '.' };
  }
  world.pendingSwap = gearId;
  return { ok: false, needsSwap: true, msg: 'Your pack is full. Press 1-3 to swap a gear, or Esc to leave it.' };
}

export function confirmSwap(world, slot) {
  const incoming = world.pendingSwap;
  if (!incoming) return { ok: false, msg: '' };
  const region = world.regions[world.regionIndex];
  const old = world.player.gear[slot];
  world.player.gear[slot] = incoming;
  if (incoming === 'lantern') world.player.lanternFuel = 20;
  const idx = region.items.findIndex(
    (it) => it.kind === 'gear' && it.gear === incoming && it.x === world.player.x && it.y === world.player.y
  );
  if (idx >= 0) region.items.splice(idx, 1);
  if (old) region.items.push({ kind: 'gear', gear: old, x: world.player.x, y: world.player.y });
  world.pendingSwap = null;
  return { ok: true, msg: 'You swap in the ' + gearById(incoming).name + (old ? ' and set down the ' + gearById(old).name + '.' : '.') };
}

export function cancelSwap(world) {
  world.pendingSwap = null;
  return { ok: true, msg: 'You leave it where it lies.' };
}

export function dropGear(world, slot) {
  const region = world.regions[world.regionIndex];
  const old = world.player.gear[slot];
  if (!old) return { ok: false, msg: 'That slot is empty.' };
  world.player.gear[slot] = null;
  region.items.push({ kind: 'gear', gear: old, x: world.player.x, y: world.player.y });
  return { ok: true, msg: 'You set down the ' + gearById(old).name + '.' };
}

function randomFloorSpot(world, region) {
  for (let tries = 0; tries < 120; tries++) {
    const x = world.rng.int(1, 46);
    const y = world.rng.int(1, 22);
    if (region.grid[y][x] !== '.') continue;
    if (enemyAt(region, x, y)) continue;
    if (world.player.x === x && world.player.y === y) continue;
    return { x, y };
  }
  return null;
}

function spawnStormStalker(world, region) {
  const spot = randomFloorSpot(world, region);
  if (!spot) return;
  const foe = makeEnemy('w', spot.x, spot.y);
  foe.storm = true;
  region.enemies.push(foe);
}

export function useGear(world, slot, dx, dy) {
  const region = world.regions[world.regionIndex];
  const p = world.player;
  const id = p.gear[slot];
  if (!id) return { ok: false, msg: 'That slot is empty.' };
  const events = [];

  if (id === 'hook') {
    if (p.hookCd > 0) return { ok: false, msg: 'The hook is still reeling in.' };
    if (dx === 0 && dy === 0) return { ok: false, msg: 'Aim the hook with a direction key.' };
    let chasmStep = -1;
    let foe = null;
    for (let step = 1; step <= 3; step++) {
      const x = p.x + dx * step;
      const y = p.y + dy * step;
      const t = tileAt(region.grid, x, y);
      if (t === '#') break;
      if (t === '~' && chasmStep < 0) chasmStep = step;
      const e = enemyAt(region, x, y);
      if (e && !foe) foe = { enemy: e, step };
    }
    if (chasmStep > 0) {
      const farX = p.x + dx * (chasmStep + 1);
      const farY = p.y + dy * (chasmStep + 1);
      const farTile = tileAt(region.grid, farX, farY);
      if (farTile === '.' || farTile === '=' || farTile === '*' || farTile === '^' || farTile === '>' || farTile === '<') {
        p.x = farX;
        p.y = farY;
        p.hookCd = 1;
        p.cloakSteps++;
        return { ok: true, msg: 'The hook catches rock and swings you over the chasm.', consumed: true, events, skipTileEffects: false };
      }
    }
    if (foe) {
      let died = false;
      for (let s = 0; s < 2; s++) {
        const nx = foe.enemy.x - Math.sign(dx);
        const ny = foe.enemy.y - Math.sign(dy);
        const t = tileAt(region.grid, nx, ny);
        if (t === '~') {
          const idx = region.enemies.indexOf(foe.enemy);
          if (idx >= 0) region.enemies.splice(idx, 1);
          world.log.push('The ' + foe.enemy.type + ' is dragged into the chasm.');
          died = true;
          break;
        }
        if (t !== '.' && t !== '=' && t !== '*' && t !== '^') break;
        if (enemyAt(region, nx, ny)) break;
        foe.enemy.x = nx;
        foe.enemy.y = ny;
      }
      p.hookCd = 1;
      return { ok: true, msg: died ? 'The hook drags your foe into the deep.' : 'The hook drags your foe two tiles closer.', consumed: true, events };
    }
    return { ok: false, msg: 'The hook finds no rock and no foe to catch.' };
  }

  if (id === 'pick') {
    if (dx === 0 && dy === 0) return { ok: false, msg: 'Aim the pickaxe with a direction key.' };
    const tx = p.x + dx;
    const ty = p.y + dy;
    const t = tileAt(region.grid, tx, ty);
    if (t === 'X') {
      setTile(region.grid, tx, ty, '.');
      world.stats.gatesOpened++;
      return { ok: true, msg: 'The cracked ice wall shatters under the pickaxe.', consumed: true, events };
    }
    const foe = enemyAt(region, tx, ty);
    if (foe) {
      const res = hurtEnemy(world, region, foe, 1, { x: dx, y: dy }, { x: dx, y: dy });
      if (res === 'immune') return { ok: true, msg: 'The Shield Cairn’s armor turns your blow.', consumed: true, events };
      return { ok: true, msg: res === 'dead' ? 'The pickaxe breaks your foe apart.' : 'The pickaxe lands heavy and shoves your foe back.', consumed: true, events };
    }
    if (t === 'Y') {
      const totem = region.totems.find((o) => o.x === tx && o.y === ty);
      if (totem && !totem.broken) {
        totem.broken = true;
        setTile(region.grid, tx, ty, '.');
        world.quest.totemsBroken++;
        return { ok: true, msg: 'The pickaxe shatters the cursed totem.', consumed: true, events };
      }
      return { ok: false, msg: 'That totem is already broken.' };
    }
    if (t === '*') {
      setTile(region.grid, tx, ty, '.');
      for (const other of region.enemies) {
        if (Math.abs(other.x - tx) <= 1 && Math.abs(other.y - ty) <= 1) other.stunned = 2;
      }
      p.winded = 2;
      world.log.push('The drift gives way in a roar of snow.');
      return { ok: true, msg: 'You swing into deep snow and come up winded.', consumed: true, events };
    }
    return { ok: false, msg: 'Nothing to break that way.' };
  }

  if (id === 'lantern') {
    if (dx !== 0 || dy !== 0) {
      const tx = p.x + dx;
      const ty = p.y + dy;
      const t = tileAt(region.grid, tx, ty);
      if (t === 'F') {
        setTile(region.grid, tx, ty, '.');
        world.stats.gatesOpened++;
        p.lanternOn = true;
        return { ok: true, msg: 'The frozen gate thaws and runs like spring water.', consumed: true, events };
      }
      if (t === 'A' && world.quest.type === 'curse' && world.quest.totemsBroken >= 3 && !world.quest.cleansed) {
        events.push('curseBroken');
        return { ok: true, msg: 'Lantern light washes over the altar and the curse lets go.', consumed: true, events };
      }
      return { ok: false, msg: 'The lantern light finds nothing to work on there.' };
    }
    if (p.lanternOn) {
      p.lanternOn = false;
      return { ok: true, msg: 'You shutter the lantern.', consumed: true, events };
    }
    if (p.lanternFuel <= 0) return { ok: false, msg: 'The lantern is dry.' };
    p.lanternOn = true;
    return { ok: true, msg: 'You lift the lantern high. The dark steps back.', consumed: true, events };
  }

  if (id === 'cloak') {
    if (dx === 0 && dy === 0) return { ok: false, msg: 'Choose a direction to dash.' };
    if (p.cloakSteps < 3) return { ok: false, msg: 'The cloak needs ' + (3 - p.cloakSteps) + ' more steps to catch the wind.' };
    const step1 = tileAt(region.grid, p.x + dx, p.y + dy);
    const lx = p.x + dx * 2;
    const ly = p.y + dy * 2;
    const land = tileAt(region.grid, lx, ly);
    const blocked = (t) => t === '#' || t === 'F' || t === 'X' || t === 'V' || t === '~' || t === 'Y';
    if (blocked(step1) || blocked(land)) return { ok: false, msg: 'No clear line for the dash.' };
    const foe = enemyAt(region, lx, ly);
    if (foe) {
      foe.x = p.x;
      foe.y = p.y;
      if (foe.type === 'e') {
        const idx = region.enemies.indexOf(foe);
        if (idx >= 0) region.enemies.splice(idx, 1);
        p.x = lx;
        p.y = ly;
        p.cloakSteps = 0;
        return { ok: true, msg: 'You trade places with the wisp and scatter it on the wind.', consumed: true, events, skipTileEffects: true };
      }
      p.x = lx;
      p.y = ly;
      p.cloakSteps = 0;
      return { ok: true, msg: 'You trade places with your foe in a gust.', consumed: true, events, skipTileEffects: true };
    }
    p.x = lx;
    p.y = ly;
    p.cloakSteps = 0;
    return { ok: true, msg: 'You ride the gale across the ground.', consumed: true, events, skipTileEffects: true };
  }

  if (id === 'pitons') {
    if (dx === 0 && dy === 0) {
      if (p.anchored) {
        region.anchors--;
        p.anchored = null;
        return { ok: true, msg: 'You pull the piton free.', consumed: true, events };
      }
      if (region.anchors >= 2) return { ok: false, msg: 'Both anchors are already set in this region.' };
      region.anchors++;
      p.anchored = { x: p.x, y: p.y };
      return { ok: true, msg: 'You set an anchor at your feet. The harpy wind cannot move you now.', consumed: true, events };
    }
    const tx = p.x + dx;
    const ty = p.y + dy;
    const t = tileAt(region.grid, tx, ty);
    if (t === '~') {
      if (region.anchors >= 2) return { ok: false, msg: 'Both anchors are already set in this region.' };
      setTile(region.grid, tx, ty, '.');
      region.anchors++;
      return { ok: true, msg: 'Rope and pitons span the gap into a safe bridge.', consumed: true, events };
    }
    const foe = enemyAt(region, tx, ty);
    if (foe) {
      foe.tethered = 2;
      return { ok: true, msg: 'Rope pins your foe in place for two turns.', consumed: true, events };
    }
    return { ok: false, msg: 'Nothing to anchor to that way.' };
  }

  if (id === 'bell') {
    let shattered = 0;
    for (let ox = -2; ox <= 2; ox++) {
      for (let oy = -2; oy <= 2; oy++) {
        if (Math.max(Math.abs(ox), Math.abs(oy)) > 2) continue;
        const x = p.x + ox;
        const y = p.y + oy;
        if (tileAt(region.grid, x, y) === 'V') {
          setTile(region.grid, x, y, '.');
          shattered++;
        }
      }
    }
    for (const other of region.enemies) {
      if (Math.max(Math.abs(other.x - p.x), Math.abs(other.y - p.y)) <= 5) {
        other.lured = { x: p.x, y: p.y };
      }
    }
    if (region.beast && !region.beast.out) {
      const b = region.beast;
      const dist = Math.max(Math.abs(b.x - p.x), Math.abs(b.y - p.y));
      if (dist <= 5) {
        const nearChasm =
          tileAt(region.grid, b.x + 1, b.y) === '~' || tileAt(region.grid, b.x - 1, b.y) === '~' ||
          tileAt(region.grid, b.x, b.y + 1) === '~' || tileAt(region.grid, b.x, b.y - 1) === '~';
        if (nearChasm) {
          events.push('beastOut');
          return { ok: true, msg: 'The bell rings. The Wyrm rears, slips, and is gone into the deep.', consumed: true, events };
        }
        for (let s = 0; s < 2; s++) {
          const nx = b.x + Math.sign(p.x - b.x);
          const ny = b.y + Math.sign(p.y - b.y);
          if (nx === p.x && ny === p.y) break;
          const t = tileAt(region.grid, nx, ny);
          if (t !== '.' && t !== '=' && t !== '*' && t !== '^') break;
          if (enemyAt(region, nx, ny)) break;
          b.x = nx;
          b.y = ny;
        }
      }
    }
    if (!world.apexWoken) {
      world.apexWoken = true;
      spawnStormStalker(world, region);
      world.log.push('Something in the high dark stirs at the sound.');
    }
    return { ok: true, msg: shattered > 0 ? 'The bell rings and crystal shatters. Every foe turns toward the sound.' : 'The bell rings out across the pass. Every foe turns toward the sound.', consumed: true, events };
  }

  if (id === 'relic') {
    let frozen = 0;
    for (const other of region.enemies) {
      if (Math.max(Math.abs(other.x - p.x), Math.abs(other.y - p.y)) <= 1) {
        other.stunned = 2;
        frozen++;
      }
    }
    world.cursePressure++;
    if (world.cursePressure >= 5) {
      world.cursePressure = 0;
      spawnStormStalker(world, region);
      world.log.push('The curse answers the relic’s flare. A storm stalker comes.');
    }
    return { ok: true, msg: frozen > 0 ? 'The relic flares and freezes nearby foes solid.' : 'The relic flares, but no foe stands close enough to freeze.', consumed: true, events };
  }

  return { ok: false, msg: 'That gear does nothing here.' };
}
