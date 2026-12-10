import { ENEMY_DEFS, COLS, ROWS } from './config.js';
import { tileAt, setTile } from './regions.js';

export function makeEnemy(type, x, y) {
  return {
    type,
    x,
    y,
    hp: ENEMY_DEFS[type].hp,
    facing: { x: 0, y: 1 },
    intent: null,
    stunned: 0,
    blinded: 0,
    tethered: 0,
    storm: false,
    lured: null,
  };
}

export function enemyAt(region, x, y) {
  return region.enemies.find((e) => e.x === x && e.y === y) || null;
}

export function intentTiles(region) {
  const out = [];
  for (const e of region.enemies) {
    if (!e.intent) continue;
    for (const t of e.intent.tiles) out.push({ x: t.x, y: t.y, kind: e.intent.kind });
  }
  return out;
}

function walkableForEnemy(region, x, y) {
  const t = tileAt(region.grid, x, y);
  if (t === '.' || t === '=' || t === '*' || t === '^' || t === '?' || t === 'C' || t === '$') return true;
  return false;
}

function lineClear(grid, x0, y0, x1, y1) {
  if (x0 === x1) {
    const a = Math.min(y0, y1);
    const b = Math.max(y0, y1);
    for (let y = a + 1; y < b; y++) {
      const t = tileAt(grid, x0, y);
      if (t === '#' || t === 'F' || t === 'X' || t === 'V' || t === 'Y') return false;
    }
    return true;
  }
  if (y0 === y1) {
    const a = Math.min(x0, x1);
    const b = Math.max(x0, x1);
    for (let x = a + 1; x < b; x++) {
      const t = tileAt(grid, x, y0);
      if (t === '#' || t === 'F' || t === 'X' || t === 'V' || t === 'Y') return false;
    }
    return true;
  }
  return false;
}

function stepToward(world, region, enemy, tx, ty) {
  const p = world.player;
  const dirs = [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ];
  let best = null;
  let bestDist = Math.abs(enemy.x - tx) + Math.abs(enemy.y - ty);
  for (const d of dirs) {
    const nx = enemy.x + d.x;
    const ny = enemy.y + d.y;
    if (nx === p.x && ny === p.y) continue;
    if (enemyAt(region, nx, ny)) continue;
    if (!walkableForEnemy(region, nx, ny)) continue;
    const dist = Math.abs(nx - tx) + Math.abs(ny - ty);
    if (dist < bestDist) {
      bestDist = dist;
      best = { x: nx, y: ny, dir: d };
    }
  }
  return best;
}

export function computeIntent(world, region, enemy) {
  const p = world.player;
  const dist = Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y);
  const cheb = Math.max(Math.abs(enemy.x - p.x), Math.abs(enemy.y - p.y));

  if (enemy.lured) {
    const step = stepToward(world, region, enemy, enemy.lured.x, enemy.lured.y);
    if (!step) {
      enemy.lured = null;
      enemy.intent = { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
      return;
    }
    enemy.intent = { kind: 'lure', tiles: [{ x: step.x, y: step.y }], dir: step.dir, target: step };
    if (step.x === enemy.lured.x && step.y === enemy.lured.y) enemy.lured = null;
    return;
  }

  if (enemy.type === 'w') {
    const aligned = (enemy.x === p.x || enemy.y === p.y) && dist >= 1 && dist <= 3;
    if (aligned && lineClear(region.grid, enemy.x, enemy.y, p.x, p.y)) {
      const dir = { x: Math.sign(p.x - enemy.x), y: Math.sign(p.y - enemy.y) };
      const tiles = [];
      for (let s = 1; s <= 3; s++) {
        const x = enemy.x + dir.x * s;
        const y = enemy.y + dir.y * s;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) break;
        tiles.push({ x, y });
      }
      enemy.intent = { kind: 'charge', tiles, dir };
      return;
    }
    const step = stepToward(world, region, enemy, p.x, p.y);
    enemy.intent = step
      ? { kind: 'stalk', tiles: [{ x: step.x, y: step.y }], dir: step.dir, target: step }
      : { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
    return;
  }

  if (enemy.type === 'G') {
    const step = stepToward(world, region, enemy, p.x, p.y);
    if (!step) {
      enemy.intent = { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
      return;
    }
    const nextDist = Math.abs(step.x - p.x) + Math.abs(step.y - p.y);
    if (nextDist <= 1) {
      enemy.intent = { kind: 'slam', tiles: [{ x: p.x, y: p.y }], dir: step.dir, target: step };
    } else {
      enemy.intent = { kind: 'step', tiles: [{ x: step.x, y: step.y }], dir: step.dir, target: step };
    }
    return;
  }

  if (enemy.type === 's') {
    const dx = Math.sign(p.x - enemy.x);
    const dy = Math.sign(p.y - enemy.y);
    const cx = enemy.x + dx * 2;
    const cy = enemy.y + dy * 2;
    const tiles = [];
    for (let ox = -1; ox <= 1; ox++) {
      for (let oy = -1; oy <= 1; oy++) {
        const x = cx + ox;
        const y = cy + oy;
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        tiles.push({ x, y });
      }
    }
    enemy.intent = { kind: 'zone', tiles, dir: { x: dx, y: dy }, center: { x: cx, y: cy } };
    return;
  }

  if (enemy.type === 'h') {
    if (cheb <= 2) {
      const dir = { x: Math.sign(p.x - enemy.x), y: Math.sign(p.y - enemy.y) };
      enemy.intent = { kind: 'push', tiles: [{ x: p.x, y: p.y }], dir };
      return;
    }
    const step = stepToward(world, region, enemy, p.x, p.y);
    enemy.intent = step
      ? { kind: 'hover', tiles: [{ x: step.x, y: step.y }], dir: step.dir, target: step }
      : { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
    return;
  }

  if (enemy.type === 'e') {
    if (p.lanternOn && dist <= 6) {
      const step = stepToward(world, region, enemy, p.x, p.y);
      enemy.intent = step
        ? { kind: 'drift', tiles: [{ x: step.x, y: step.y }], dir: step.dir, target: step }
        : { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
      return;
    }
    const dirs = [
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 0, y: -1 },
    ];
    const open = dirs.filter((d) => walkableForEnemy(region, enemy.x + d.x, enemy.y + d.y) && !enemyAt(region, enemy.x + d.x, enemy.y + d.y) && !(enemy.x + d.x === p.x && enemy.y + d.y === p.y));
    if (open.length === 0) {
      enemy.intent = { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
      return;
    }
    const pick = open[Math.floor(world.rng.next() * open.length)];
    enemy.intent = { kind: 'wander', tiles: [{ x: enemy.x + pick.x, y: enemy.y + pick.y }], dir: pick, target: { x: enemy.x + pick.x, y: enemy.y + pick.y } };
    return;
  }

  enemy.intent = { kind: 'idle', tiles: [], dir: { x: 0, y: 0 } };
}

export function hurtPlayer(world, amount, cause) {
  const p = world.player;
  p.hp -= amount;
  if (p.hp < 0) p.hp = 0;
  world.log.push('You take ' + amount + ' harm. ' + cause);
  if (p.hp <= 0) {
    world.screen = 'DEATH';
    world.deathCause = cause;
    world.log.push('The run ends here.');
  }
}

function moveEnemyOnto(world, region, enemy, nx, ny) {
  enemy.x = nx;
  enemy.y = ny;
  const res = resolveTileEffects(world, region, enemy, enemy.facing, false);
  return res;
}

export function executeEnemy(world, region, enemy) {
  const p = world.player;
  if (enemy.stunned > 0) {
    enemy.stunned--;
    enemy.intent = null;
    computeIntent(world, region, enemy);
    return 'stunned';
  }
  if (enemy.blinded > 0) {
    enemy.blinded--;
    enemy.intent = null;
    computeIntent(world, region, enemy);
    return 'blinded';
  }
  const intent = enemy.intent;
  if (!intent) {
    computeIntent(world, region, enemy);
    return 'idle';
  }
  const kind = intent.kind;

  if (kind === 'charge') {
    const dir = intent.dir;
    enemy.facing = dir;
    for (let s = 1; s <= 3; s++) {
      const nx = enemy.x + dir.x;
      const ny = enemy.y + dir.y;
      if (nx === p.x && ny === p.y) {
        hurtPlayer(world, 1, 'A Frost Stalker slams into you.');
        break;
      }
      if (!walkableForEnemy(region, nx, ny) && tileAt(region.grid, nx, ny) !== '~') break;
      if (tileAt(region.grid, nx, ny) === '~') {
        const idx = region.enemies.indexOf(enemy);
        if (idx >= 0) region.enemies.splice(idx, 1);
        world.log.push('A Frost Stalker charges clean off the edge into the chasm.');
        return 'fell';
      }
      enemy.x = nx;
      enemy.y = ny;
      const res = resolveTileEffects(world, region, enemy, dir, false);
      if (res === 'fell') return 'fell';
    }
    computeIntent(world, region, enemy);
    return 'charged';
  }

  if (kind === 'stalk' || kind === 'hover' || kind === 'drift' || kind === 'wander' || kind === 'lure') {
    const target = intent.target;
    if (target) {
      if (target.x === p.x && target.y === p.y) {
        hurtPlayer(world, 1, 'A ' + ENEMY_DEFS[enemy.type].name + ' closes in and strikes.');
      } else {
        enemy.facing = intent.dir;
        moveEnemyOnto(world, region, enemy, target.x, target.y);
      }
      if (enemy.type === 'e' && Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) <= 1 && p.lanternOn) {
        if (p.lanternFuel > 0) {
          p.lanternFuel = Math.max(0, p.lanternFuel - 2);
          world.log.push('The wisp sips your lantern fuel.');
          if (p.lanternFuel === 0) {
            p.lanternOn = false;
            world.log.push('The lantern gutters out.');
          }
        }
      }
    }
    computeIntent(world, region, enemy);
    return kind;
  }

  if (kind === 'step' || kind === 'slam') {
    const target = intent.target;
    if (target) {
      enemy.facing = intent.dir;
      moveEnemyOnto(world, region, enemy, target.x, target.y);
    }
    if (kind === 'slam' && Math.abs(enemy.x - p.x) + Math.abs(enemy.y - p.y) <= 1) {
      hurtPlayer(world, 1, 'A Shield Cairn slams you with its stone bulk.');
    }
    computeIntent(world, region, enemy);
    return kind;
  }

  if (kind === 'zone') {
    const center = intent.center;
    let hit = false;
    for (const t of intent.tiles) {
      if (t.x === p.x && t.y === p.y) hit = true;
      if (tileAt(region.grid, t.x, t.y) === '.') setTile(region.grid, t.x, t.y, '=');
    }
    if (hit) hurtPlayer(world, 1, 'Rime frost bursts around you.');
    else if (center) world.log.push('Frost blooms across the ground where the spitter aimed.');
    computeIntent(world, region, enemy);
    return 'zone';
  }

  if (kind === 'push') {
    if (Math.max(Math.abs(p.x - enemy.x), Math.abs(p.y - enemy.y)) <= 2) {
      if (p.anchored) {
        world.log.push('The harpy wind tugs at you, but your anchor holds.');
      } else {
        const dir = intent.dir;
        const dx = dir.x !== 0 ? dir.x : (p.x > enemy.x ? 1 : p.x < enemy.x ? -1 : 0);
        const dy = dir.y !== 0 ? dir.y : (p.y > enemy.y ? 1 : p.y < enemy.y ? -1 : 0);
        const nx = p.x + dx;
        const ny = p.y + dy;
        if (tileAt(region.grid, nx, ny) === '~') {
          p.x = nx;
          p.y = ny;
          hurtPlayer(world, p.hp, 'Blown off the edge by a Gale Harpy.');
        } else if (walkableForEnemy(region, nx, ny) || tileAt(region.grid, nx, ny) === '>' || tileAt(region.grid, nx, ny) === '<') {
          p.x = nx;
          p.y = ny;
          p.dir = { x: dx, y: dy };
          world.log.push('A gust shoves you a tile back.');
          const res = resolveTileEffects(world, region, p, { x: dx, y: dy }, false);
          if (res === 'fell') return 'fell';
        }
      }
    }
    computeIntent(world, region, enemy);
    return 'push';
  }

  computeIntent(world, region, enemy);
  return 'idle';
}

export function hurtEnemy(world, region, enemy, dmg, fromDir, knockDir) {
  if (enemy.type === 'G' && enemy.facing.x === fromDir.x && enemy.facing.y === fromDir.y) {
    world.log.push('The Shield Cairn’s armor turns your blow.');
    return 'immune';
  }
  enemy.hp -= dmg;
  world.stats.fights++;
  if (enemy.hp <= 0) {
    const idx = region.enemies.indexOf(enemy);
    if (idx >= 0) region.enemies.splice(idx, 1);
    world.log.push('You break the ' + ENEMY_DEFS[enemy.type].name + '.');
    return 'dead';
  }
  if (knockDir) {
    const onHigh = tileAt(region.grid, world.player.x, world.player.y) === '^';
    const steps = onHigh ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      const nx = enemy.x + knockDir.x;
      const ny = enemy.y + knockDir.y;
      const t = tileAt(region.grid, nx, ny);
      if (t === '~') {
        const idx = region.enemies.indexOf(enemy);
        if (idx >= 0) region.enemies.splice(idx, 1);
        world.log.push('Your foe is knocked into the chasm.');
        return 'dead';
      }
      if (!walkableForEnemy(region, nx, ny)) break;
      if (enemyAt(region, nx, ny)) break;
      enemy.x = nx;
      enemy.y = ny;
      if (t === '*') {
        resolveTileEffects(world, region, enemy, knockDir, true);
        break;
      }
    }
  }
  return 'hurt';
}

export function resolveTileEffects(world, region, unit, dir, impact) {
  const isPlayer = unit === world.player;
  for (let step = 0; step < 12; step++) {
    const t = tileAt(region.grid, unit.x, unit.y);
    if (t === '~') {
      if (isPlayer) {
        world.player.hp = 0;
        world.screen = 'DEATH';
        world.deathCause = 'You fell into the chasm.';
        world.log.push('The run ends here.');
      } else {
        const idx = region.enemies.indexOf(unit);
        if (idx >= 0) region.enemies.splice(idx, 1);
        world.log.push('A foe slides into the chasm.');
      }
      return 'fell';
    }
    if (t === '=' && dir && (dir.x !== 0 || dir.y !== 0)) {
      const nx = unit.x + dir.x;
      const ny = unit.y + dir.y;
      const nt = tileAt(region.grid, nx, ny);
      if (nt === '.' || nt === '=' || nt === '*' || nt === '^' || nt === '?' || nt === 'C' || nt === '$') {
        unit.x = nx;
        unit.y = ny;
        continue;
      }
      if (nt === '~') {
        unit.x = nx;
        unit.y = ny;
        continue;
      }
      return 'ok';
    }
    if (t === '*' && impact) {
      setTile(region.grid, unit.x, unit.y, '.');
      for (const other of region.enemies) {
        if (other !== unit && Math.abs(other.x - unit.x) <= 1 && Math.abs(other.y - unit.y) <= 1) other.stunned = 2;
      }
      if (!isPlayer && Math.abs(world.player.x - unit.x) <= 1 && Math.abs(world.player.y - unit.y) <= 1) {
        world.player.winded = 1;
      }
      if (isPlayer) world.player.winded = 1;
      world.log.push('A snowdrift gives way in a roar of snow.');
      return 'ok';
    }
    return 'ok';
  }
  return 'ok';
}
