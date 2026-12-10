import { COLS, ROWS } from './config.js';
import { createWorld, startRun, playerAction, regionAt } from './world.js';
import { bfsPath, tileAt } from './regions.js';
import { hasGear } from './gear.js';
import { enemyAt } from './enemies.js';

const CAP = 600;
const RETURN_CAP = 2000;

function cheb(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

function intentSet(world) {
  const region = regionAt(world);
  const set = new Set();
  for (const e of region.enemies) {
    if (!e.intent) continue;
    for (const t of e.intent.tiles) set.add(t.x + ',' + t.y);
  }
  return set;
}

function haloSet(world, region, target) {
  const ring = new Set();
  const foes = (region && region.enemies) || [];
  for (const foe of foes) {
    if (!foe || typeof foe.x !== 'number' || typeof foe.y !== 'number') continue;
    if (target && target.kind === 'enemy') {
      if (target.enemy === foe) continue;
      if (target.x === foe.x && target.y === foe.y) continue;
    }
    const reach = foe.type === 'h' ? 2 : 1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        ring.add((foe.x + dx) + ',' + (foe.y + dy));
      }
    }
  }
  return ring;
}

function autoPass(world, region, target) {
  const danger = intentSet(world);
  const ring = haloSet(world, region, target);
  return (x, y, tile) => {
    if (target && x === target.x && y === target.y) return true;
    if (danger.has(x + ',' + y)) return false;
    if (ring.has(x + ',' + y)) return false;
    if (tile === '.' || tile === '=' || tile === '*' || tile === '^' || tile === '>' || tile === '<' || tile === '?' || tile === 'C' || tile === '$' || tile === 'R' || tile === 'A') return true;
    if (tile === 'F') return hasGear(world, 'lantern');
    if (tile === 'X') return hasGear(world, 'pick');
    if (tile === 'V') return hasGear(world, 'bell');
    return false;
  };
}

function findItem(world, kind, gearId) {
  let here = 0;
  if (typeof world.region === 'number') {
    here = world.region;
  } else if (world.region && typeof world.region === 'object') {
    const at = world.regions.indexOf(world.region);
    if (at >= 0) here = at;
  }
  if (here < 0 || here >= world.regions.length) here = 0;
  const home = world.regions[here];
  const p = world.player || (home && home.player) || null;
  let best = null;
  let bestScore = Infinity;
  for (let i = 0; i < world.regions.length; i++) {
    const r = world.regions[i];
    for (const it of r.items) {
      if (it.kind === kind && (!gearId || it.gear === gearId)) {
        const regionGap = Math.abs(i - here);
        const walk = p ? Math.abs(it.x - p.x) + Math.abs(it.y - p.y) : 0;
        const score = regionGap * 100 + walk;
        if (score < bestScore) {
          bestScore = score;
          best = { x: it.x, y: it.y, region: i, kind: 'gear', gear: gearId };
        }
      }
    }
  }
  return best;
}

function findTiles(world, ch) {
  const out = [];
  world.regions.forEach((r, i) => {
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (r.grid[y][x] === ch) out.push({ x, y, region: i });
      }
    }
  });
  return out;
}

function goalTarget(world, shot) {
  const p = world.player;
  const q = world.quest;

  if (shot === 'encounter') {
    const region = regionAt(world);
    let best = null;
    let bestD = 1e9;
    for (const e of region.enemies) {
      if (e.type !== 'w') continue;
      const d = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    if (!best) return null;
    return { x: best.x, y: best.y, region: world.regionIndex, kind: 'enemy', enemy: best };
  }

  if (shot === 'gear') {
    if (!hasGear(world, 'hook')) {
      const item = findItem(world, 'gear', 'hook');
      if (item) return item;
      return null;
    }
    const landable = ['.', '=', '*', '^', '>', '<'];
    const walkable = ['.', '=', '*', '^', '?', 'C', '$'];
    const crossings = [];
    world.regions.forEach((r, ri) => {
      for (let y = 1; y < ROWS - 1; y++) {
        for (let x = 1; x < COLS - 1; x++) {
          if (r.grid[y][x] !== '~') continue;
          for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
            const nx = x - d.x;
            const ny = y - d.y;
            if (walkable.indexOf(r.grid[ny][nx]) < 0) continue;
            let run = 0;
            let fx = x;
            let fy = y;
            while (run < 3 && r.grid[fy][fx] === '~') {
              run++;
              fx += d.x;
              fy += d.y;
            }
            if (run < 1) continue;
            if (run !== 1) continue;
            if (landable.indexOf(r.grid[fy][fx]) < 0) continue;
            const gap = Math.abs(ri - world.regionIndex) * 100 + Math.abs(nx - p.x) + Math.abs(ny - p.y);
            crossings.push({ x: nx, y: ny, region: ri, kind: 'hookspot', dx: d.x, dy: d.y, score: gap });
          }
        }
      }
    });
    crossings.sort((a, b) => a.score - b.score);
    for (const spot of crossings) {
      if (spot.region !== world.regionIndex) continue;
      const careful = slideMoves(world, world.regions[spot.region], p.x, p.y, spot.x, spot.y, { x: spot.x, y: spot.y }, false);
      if (careful) return spot;
      const bold = slideMoves(world, world.regions[spot.region], p.x, p.y, spot.x, spot.y, { x: spot.x, y: spot.y }, true);
      if (bold) return spot;
    }
    for (const spot of crossings) {
      if (spot.region !== world.regionIndex) return spot;
    }
    return null;
  }

  if (shot === 'return') {
    if (q.type === 'relic' && !hasGear(world, 'lantern') && !q.relicTaken) {
      const item = findItem(world, 'gear', 'lantern');
      if (item) return item;
    }
    if (q.type === 'curse') {
      if (!hasGear(world, 'pick') && q.totemsBroken < 3) {
        const item = findItem(world, 'gear', 'pick');
        if (item) return item;
      }
      if (q.totemsBroken >= 3 && !q.cleansed && !hasGear(world, 'lantern')) {
        const item = findItem(world, 'gear', 'lantern');
        if (item) return item;
      }
    }
    if (q.type === 'beast' && !q.beastOut && !hasGear(world, 'bell')) {
      const item = findItem(world, 'gear', 'bell');
      if (item) return item;
    }
    if (q.type === 'relic' && !q.relicTaken) {
      const region = world.regions[8];
      if (region.relic) return { x: region.relic.x, y: region.relic.y, region: 8, kind: 'relic' };
    }
    if (q.type === 'curse' && q.totemsBroken < 3) {
      let best = null;
      let bestD = 1e9;
      world.regions.forEach((r, i) => {
        for (const t of r.totems) {
          if (t.broken) continue;
          const d = Math.abs(i - world.regionIndex) * 100 + Math.abs(t.x - p.x) + Math.abs(t.y - p.y);
          if (d < bestD) {
            bestD = d;
            best = { x: t.x, y: t.y, region: i, kind: 'totem' };
          }
        }
      });
      if (best) return best;
    }
    if (q.type === 'curse' && q.totemsBroken >= 3 && !q.cleansed) {
      const region = world.regions[8];
      if (region.altar) return { x: region.altar.x, y: region.altar.y, region: 8, kind: 'altar' };
    }
    if (q.type === 'beast' && !q.beastOut) {
      const region = world.regions.find((r) => r.beast && !r.beast.out);
      if (region) {
        const b = region.beast;
        const here = world.regionIndex === region.index;
        const gap = cheb(b.x, b.y, p.x, p.y);
        const chasmBeside = (x, y) => (
          (region.grid[y - 1] && region.grid[y - 1][x] === '~')
          || (region.grid[y + 1] && region.grid[y + 1][x] === '~')
          || region.grid[y][x - 1] === '~'
          || region.grid[y][x + 1] === '~'
        );
        if (here && gap <= 5 && chasmBeside(b.x, b.y)) {
          return { x: p.x, y: p.y, region: world.regionIndex, kind: 'bellspot' };
        }
        if (here && gap <= 5 && gap <= 2) {
          const walkTiles = ['.', '=', '*', '^', '?', 'C', '$'];
          const sides = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
          const lures = [];
          const seenLure = new Set();
          for (let yy = 1; yy < ROWS - 1; yy++) {
            for (let xx = 1; xx < COLS - 1; xx++) {
              if (walkTiles.indexOf(region.grid[yy][xx]) < 0) continue;
              if (Math.max(Math.abs(xx - b.x), Math.abs(yy - b.y)) > 5) continue;
              let pastPit = false;
              for (const cd of sides) {
                const cx = xx + cd.x;
                const cy = yy + cd.y;
                if (!region.grid[cy] || region.grid[cy][cx] !== '~') continue;
                const beastToPit = Math.abs(b.x - cx) + Math.abs(b.y - cy);
                const beastToTile = Math.abs(b.x - xx) + Math.abs(b.y - yy);
                if (beastToPit < beastToTile) { pastPit = true; break; }
              }
              if (!pastPit) continue;
              const key = xx + ',' + yy;
              if (seenLure.has(key)) continue;
              seenLure.add(key);
              lures.push({ x: xx, y: yy, score: Math.abs(xx - p.x) + Math.abs(yy - p.y) });
            }
          }
          lures.sort((a, b2) => a.score - b2.score);
          for (const cand of lures) {
            if (cand.x === p.x && cand.y === p.y) return { x: p.x, y: p.y, region: world.regionIndex, kind: 'bellspot' };
            const careful = slideMoves(world, region, p.x, p.y, cand.x, cand.y, { x: cand.x, y: cand.y }, false);
            const brave = careful || slideMoves(world, region, p.x, p.y, cand.x, cand.y, { x: cand.x, y: cand.y }, true);
            if (brave) return { x: cand.x, y: cand.y, region: region.index, kind: 'lure' };
          }
          return { x: p.x, y: p.y, region: world.regionIndex, kind: 'bellspot' };
        }
        if (here && gap <= 5) {
          return { x: p.x, y: p.y, region: world.regionIndex, kind: 'bellspot' };
        }
        let approach = null;
        let approachDist = Infinity;
        for (let yy = 1; yy < ROWS - 1; yy++) {
          for (let xx = 1; xx < COLS - 1; xx++) {
            const tile = region.grid[yy][xx];
            if (tile !== '.' && tile !== '=' && tile !== '*' && tile !== '^' && tile !== '?' && tile !== 'C' && tile !== '$') continue;
            const toBeast = cheb(xx, yy, b.x, b.y);
            if (toBeast < 2 || toBeast > 5) continue;
            const dist = Math.abs(xx - p.x) + Math.abs(yy - p.y);
            if (dist < approachDist) { approachDist = dist; approach = { x: xx, y: yy }; }
          }
        }
        if (approach) return { x: approach.x, y: approach.y, region: region.index, kind: 'approach' };
        return { x: p.x, y: p.y, region: world.regionIndex, kind: 'bellspot' };
      }
    }
    if (world.regionIndex > 1) {
      const region = regionAt(world);
      if (p.x === region.entry.x && p.y === region.entry.y) {
        const steppable = new Set(['.', '=', '*', '^', '?', 'C', '$']);
        for (const off of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
          const sx = p.x + off.x;
          const sy = p.y + off.y;
          if (sx < 0 || sy < 0 || sx >= COLS || sy >= ROWS) continue;
          if (!steppable.has(region.grid[sy][sx])) continue;
          if (enemyAt(region, sx, sy)) continue;
          return { x: sx, y: sy, region: world.regionIndex, kind: 'stairs-off' };
        }
      }
      return { x: region.entry.x, y: region.entry.y, region: world.regionIndex, kind: 'stairs' };
    }
    return null;
  }

  return null;
}

// Brave routing: the same ground rules as the careful pass, but a
// telegraphed tile counts as ordinary floor. Only used as a fallback
// when the careful search finds no route at all — stepping through a
// frost zone and taking one hit beats waiting forever at a chokepoint.
function boldPass(world, region, target) {
  const openGround = new Set(['.', '=', '*', '^', '>', '<', '?', 'C', '$', 'R', 'A']);
  const gateGear = { F: 'lantern', X: 'pick', V: 'bell' };
  return (x, y, tile) => {
    if (target && target.x === x && target.y === y) return true;
    if (openGround.has(tile)) return true;
    const needed = gateGear[tile];
    if (needed) return hasGear(world, needed);
    return false;
  };
}

// Landing tile after one step in a direction, modelling the glare-ice slide:
// stepping onto '=' carries @ onward in the same direction until solid ground.
function slideLandingTile(region, x, y, dx, dy) {
  let nx = x + dx;
  let ny = y + dy;
  let t = tileAt(region.grid, nx, ny);
  if (t !== '=') return { x: nx, y: ny };
  for (;;) {
    const ax = nx + dx;
    const ay = ny + dy;
    const nt = tileAt(region.grid, ax, ay);
    if (nt === '.' || nt === '=' || nt === '*' || nt === '^' || nt === '?' || nt === 'C' || nt === '$') {
      nx = ax;
      ny = ay;
      if (nt !== '=') break;
    } else if (nt === '~') {
      nx = ax;
      ny = ay;
      break;
    } else {
      break;
    }
  }
  return { x: nx, y: ny };
}

// Breadth-first route that models ice slides: each step is a direction, and the
// position reached is the slide landing, not the adjacent tile. Returns the list
// of direction moves from the start to the goal, or null when no route exists.
// Landing tiles are tested with the file's careful/bold ground rules, and a
// chasm landing is never allowed.
function slideMoves(world, region, sx, sy, tx, ty, target, bold) {
  if (sx === tx && sy === ty) return [];
  const pass = bold ? boldPass(world, region, target) : autoPass(world, region, target);
  const key = (x, y) => x + ',' + y;
  const seen = new Map();
  const queue = [{ x: sx, y: sy }];
  seen.set(key(sx, sy), null);
  const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of dirs) {
      const land = slideLandingTile(region, cur.x, cur.y, d.x, d.y);
      if (land.x < 0 || land.y < 0 || land.x >= COLS || land.y >= ROWS) continue;
      if (seen.has(key(land.x, land.y))) continue;
      const tile = tileAt(region.grid, land.x, land.y);
      if (tile === '~') continue;
      if (!pass(land.x, land.y, tile)) continue;
      seen.set(key(land.x, land.y), { from: cur, move: d });
      if (land.x === tx && land.y === ty) {
        const moves = [];
        let node = { x: land.x, y: land.y };
        while (!(node.x === sx && node.y === sy)) {
          const rec = seen.get(key(node.x, node.y));
          moves.unshift(rec.move);
          node = rec.from;
        }
        return moves;
      }
      queue.push({ x: land.x, y: land.y });
    }
  }
  return null;
}

function walkTo(world, target) {
  const p = world.player;
  const region = regionAt(world);
  if (p.x === target.x && p.y === target.y) return;
  const steps = slideMoves(world, region, p.x, p.y, target.x, target.y, target, false);
  if (!steps || steps.length === 0) {
    const braveSteps = slideMoves(world, region, p.x, p.y, target.x, target.y, target, true);
    if (braveSteps && braveSteps.length > 0) {
      const lead = braveSteps[0];
      playerAction(world, { kind: 'move', dx: lead.x, dy: lead.y });
      return;
    }
    const closeFoe = nearestFoe(region, p);
    const ENGAGE_REACH = 6;
    if (closeFoe.foe && closeFoe.dist <= ENGAGE_REACH) {
      const marked = intentSet(world);
      const curGap = Math.abs(closeFoe.foe.x - p.x) + Math.abs(closeFoe.foe.y - p.y);
      let bestStep = null;
      let bestGap = curGap;
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        const nx = p.x + d.x;
        const ny = p.y + d.y;
        if (marked.has(nx + ',' + ny)) continue;
        const t = tileAt(region.grid, nx, ny);
        if (t !== '.' && t !== '=' && t !== '*' && t !== '^' && t !== '?' && t !== 'C' && t !== '$') continue;
        const other = enemyAt(region, nx, ny);
        if (other && other !== closeFoe.foe) continue;
        const gap = Math.abs(closeFoe.foe.x - nx) + Math.abs(closeFoe.foe.y - ny);
        if (gap < bestGap) {
          bestGap = gap;
          bestStep = d;
        }
      }
      if (bestStep) {
        playerAction(world, { kind: 'move', dx: bestStep.x, dy: bestStep.y });
        return;
      }
    }
    const gates = [
      { ch: 'F', gear: 'lantern' },
      { ch: 'X', gear: 'pick' },
      { ch: 'V', gear: 'bell' },
    ];
    for (const g of gates) {
      for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
        if (tileAt(region.grid, p.x + d.x, p.y + d.y) === g.ch) {
          const slot = p.gear.indexOf(g.gear);
          if (slot >= 0) {
            playerAction(world, { kind: 'gear', slot, dx: d.x, dy: d.y });
            return;
          }
        }
      }
    }
    // Still stuck. If a foe is right next to @, hit it instead of waiting;
    // waiting is only safe when nothing is close and this tile is not
    // telegraphed.
    const near = nearestFoe(region, p);
    if (near.foe && near.dist === 1) {
      playerAction(world, { kind: 'move', dx: near.foe.x - p.x, dy: near.foe.y - p.y });
      return;
    }
    playerAction(world, { kind: 'wait' });
    return;
  }
  const first = steps[0];
  playerAction(world, { kind: 'move', dx: first.x, dy: first.y });
}

function swapSlotFor(world) {
  const order = { bell: 1, hook: 2, pick: 2, pitons: 3, cloak: 4, lantern: 5, relic: 99 };
  let bestSlot = 0;
  let bestScore = 1e9;
  for (let i = 0; i < 3; i++) {
    const id = world.player.gear[i];
    const score = id ? order[id] || 3 : 0;
    if (score < bestScore) {
      bestScore = score;
      bestSlot = i;
    }
  }
  return bestSlot;
}

function autopilotTurn(world, shot) {
  const p = world.player;
  const region = regionAt(world);

  if (world.pendingSwap) {
    playerAction(world, { kind: 'swap', slot: swapSlotFor(world) });
    return;
  }

  const danger = intentSet(world);
  if (danger.has(p.x + ',' + p.y)) {
    for (const d of [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]) {
      const nx = p.x + d.x;
      const ny = p.y + d.y;
      if (danger.has(nx + ',' + ny)) continue;
      const t = tileAt(region.grid, nx, ny);
      if (t !== '.' && t !== '=' && t !== '*' && t !== '^' && t !== '?' && t !== 'C' && t !== '$') continue;
      if (enemyAt(region, nx, ny)) continue;
      playerAction(world, { kind: 'move', dx: d.x, dy: d.y });
      return;
    }
  }

  function nearestMend(w) {
    const p = w.player;
    const region = regionAt(w);
    if (!p || !region) return null;
    let best = null;
    let bestScore = Infinity;
    const consider = (x, y) => {
      const score = Math.abs(x - p.x) + Math.abs(y - p.y);
      if (score < bestScore) {
        bestScore = score;
        best = { x, y, region: w.regionIndex, kind: 'heal' };
      }
    };
    for (const item of (region.items || [])) {
      if (item && item.kind === 'loot') consider(item.x, item.y);
    }
    if (!region.campUsed && region.grid) {
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (region.grid[y][x] === 'C') consider(x, y);
        }
      }
    }
    return best;
  }
  if (world.player && world.player.hp <= 4) {
    const mend = nearestMend(world);
    if (mend && (mend.x !== world.player.x || mend.y !== world.player.y)) {
      walkTo(world, mend);
      return;
    }
  }

  const target = goalTarget(world, shot);
  if (!target) {
    playerAction(world, { kind: 'wait' });
    return;
  }

  if (shot !== 'encounter') {
    for (const foe of region.enemies) {
      if (!foe || typeof foe.x !== 'number' || typeof foe.y !== 'number') continue;
      if (target.enemy && target.enemy === foe) continue;
      const wyrm = region.beast;
      if (wyrm && !wyrm.out && wyrm.x === foe.x && wyrm.y === foe.y) continue;
      const gap = Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y));
      if (gap === 1) {
        playerAction(world, { kind: 'move', dx: foe.x - p.x, dy: foe.y - p.y });
        return;
      }
    }
  }

  if (target.region !== world.regionIndex) {
    const stairs = target.region > world.regionIndex ? region.exit : region.entry;
    walkTo(world, { x: stairs.x, y: stairs.y, region: world.regionIndex, kind: 'stairs' });
    return;
  }

  const chebDist = cheb(target.x, target.y, p.x, p.y);
  const manDist = Math.abs(target.x - p.x) + Math.abs(target.y - p.y);

  if (target.kind === 'enemy' && Math.max(Math.abs(target.x - p.x), Math.abs(target.y - p.y)) === 1) {
    const isEncounter = shot === 'encounter';
    if (isEncounter) {
      // This stalker is the showpiece of the encounter shot: never strike
      // it, hold position so its telegraph stays visible for the screenshot.
      // The only exception is standing on a telegraphed tile — flee first.
      if (onTelegraph(region, p)) {
        const fled = fleeStep(world, region, p, 2, false) || fleeStep(world, region, p, 3, true);
        if (!fled) playerAction(world, { kind: 'wait' });
        return;
      }
      playerAction(world, { kind: 'wait' });
      return;
    }
    playerAction(world, { kind: 'move', dx: target.x - p.x, dy: target.y - p.y });
    return;
  }
  if (target.kind === 'gate' && chebDist <= 1) {
    const slot = p.gear.indexOf(target.gear);
    if (slot >= 0) {
      playerAction(world, { kind: 'gear', slot, dx: target.x - p.x, dy: target.y - p.y });
      return;
    }
  }
  if (target.kind === 'totem' && chebDist <= 1) {
    const slot = p.gear.indexOf('pick');
    if (slot >= 0) {
      playerAction(world, { kind: 'gear', slot, dx: target.x - p.x, dy: target.y - p.y });
      return;
    }
  }
  if (target.kind === 'altar' && chebDist <= 1) {
    const slot = p.gear.indexOf('lantern');
    if (slot >= 0) {
      playerAction(world, { kind: 'gear', slot, dx: target.x - p.x, dy: target.y - p.y });
      return;
    }
  }
  if (target.kind === 'bellspot') {
    const slot = p.gear.indexOf('bell');
    if (slot >= 0) {
      playerAction(world, { kind: 'gear', slot, dx: 0, dy: 0 });
      return;
    }
  }
  if (target.kind === 'hookspot' && p.x === target.x && p.y === target.y) {
    const slot = p.gear.indexOf('hook');
    if (slot >= 0) {
      const swung = playerAction(world, { kind: 'gear', slot, dx: target.dx, dy: target.dy });
      if (swung && swung.ok && typeof swung.msg === 'string' && swung.msg.indexOf('swings you over the chasm') >= 0) {
        world.hookCrossed = true;
      }
      return;
    }
  }

  walkTo(world, target);
}

function goalMet(world, shot) {
  const p = world.player;
  if (shot === 'cover') return true;
  if (shot === 'encounter') {
    const region = regionAt(world);
    for (const e of region.enemies) {
      if (e.type !== 'w') continue;
      if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) === 1 && e.intent && e.intent.tiles.length > 0) return true;
    }
    return false;
  }
  if (shot === 'gear') {
    return world.hookCrossed === true;
  }
  if (shot === 'return') {
    // The return shot is won the moment the pass changes: the apex is done,
    // the mountain has shifted, and @ is on the way home. Waiting for @ to
    // walk all the way back to region 1 is not needed for this shot.
    return world.mutated === true;
  }
  return false;
}

function telegraphTiles(region) {
  const seen = new Set();
  for (const e of (region.enemies || [])) {
    if (!e) continue;
    if (Array.isArray(e.telegraph)) {
      for (const t of e.telegraph) {
        if (t && typeof t.x === 'number' && typeof t.y === 'number') seen.add(t.x + ',' + t.y);
      }
    }
    if (e.intent && typeof e.intent.x === 'number' && typeof e.intent.y === 'number') {
      seen.add(e.intent.x + ',' + e.intent.y);
    }
    if (Array.isArray(e.intentTiles)) {
      for (const t of e.intentTiles) {
        if (t && typeof t.x === 'number' && typeof t.y === 'number') seen.add(t.x + ',' + t.y);
      }
    }
    if (typeof e.tx === 'number' && typeof e.ty === 'number') seen.add(e.tx + ',' + e.ty);
  }
  return seen;
}

function onTelegraph(region, p) {
  return telegraphTiles(region).has(p.x + ',' + p.y);
}

function nearestFoe(region, p) {
  let best = null;
  let bestD = Infinity;
  for (const e of (region.enemies || [])) {
    if (!e || typeof e.x !== 'number' || typeof e.y !== 'number') continue;
    const d = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
    if (d < bestD) { bestD = d; best = e; }
  }
  return { foe: best, dist: bestD };
}

function fleeStep(world, region, p, maxDist, allowDanger) {
  const foes = (region.enemies || []).filter((e) => e && typeof e.x === 'number' && typeof e.y === 'number');
  if (foes.length === 0) return false;
  let nearest = Infinity;
  for (const e of foes) {
    nearest = Math.min(nearest, Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)));
  }
  if (nearest > maxDist) return false;
  const danger = telegraphTiles(region);
  const blocked = new Set(['#', '~', 'v', 'F', 'X', 'V']);
  const pick = (floor, skipDanger) => {
    let best = null;
    let bestD = -Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = p.x + dx;
        const ny = p.y + dy;
        if (skipDanger && danger.has(nx + ',' + ny)) continue;
        const ch = tileAt(region.grid, nx, ny);
        if (ch == null || !floor.has(ch)) continue;
        if (foes.some((e) => e.x === nx && e.y === ny)) continue;
        let d = Infinity;
        for (const e of foes) {
          d = Math.min(d, Math.max(Math.abs(e.x - nx), Math.abs(e.y - ny)));
        }
        if (d > bestD) { bestD = d; best = { dx, dy }; }
      }
    }
    return best;
  };
  let step = pick(new Set(['.']), true);
  if (!step) step = pick(new Set(['.', '=']), true);
  if (!step && allowDanger) step = pick(new Set(['.', '=']), false);
  if (!step && allowDanger) {
    let best = null;
    let bestD = -Infinity;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = p.x + dx;
        const ny = p.y + dy;
        const ch = tileAt(region.grid, nx, ny);
        if (ch == null || blocked.has(ch)) continue;
        if (foes.some((e) => e.x === nx && e.y === ny)) continue;
        let d = Infinity;
        for (const e of foes) {
          d = Math.min(d, Math.max(Math.abs(e.x - nx), Math.abs(e.y - ny)));
        }
        if (d > bestD) { bestD = d; best = { dx, dy }; }
      }
    }
    step = best;
  }
  if (!step) return false;
  playerAction(world, { kind: 'move', dx: step.dx, dy: step.dy });
  return true;
}

function locatePlayer(world) {
  if (!world || !Array.isArray(world.regions) || world.regions.length === 0) return null;
  let region = null;
  if (world.region && typeof world.region === 'object') region = world.region;
  else if (typeof world.region === 'number') region = world.regions[world.region];
  if (!region) region = world.regions[0];
  let p = world.player || (region && region.player) || null;
  if (!p) {
    for (const r of world.regions) {
      if (r && r.player && typeof r.player.x === 'number') { region = r; p = r.player; break; }
    }
  }
  if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') return null;
  return { region, p };
}

function fleeFromCloseEnemy(world) {
  const found = locatePlayer(world);
  if (!found) return false;
  return fleeStep(world, found.region, found.p, 2, false);
}

export function stageShot(world, name) {
  startRun(world);
  if (name === 'cover') return world;
  if (goalMet(world, name)) return world;
  const cap = name === 'return' ? RETURN_CAP : CAP;
  let guard = 0;
  let lastX = world.player ? world.player.x : -1;
  let lastY = world.player ? world.player.y : -1;
  let stillTurns = 0;
  while (guard < cap && world.screen === 'PLAY') {
    autopilotTurn(world, name);
    guard++;
    if (world.player && world.player.x === lastX && world.player.y === lastY) {
      stillTurns++;
    } else {
      stillTurns = 0;
      if (world.player) {
        lastX = world.player.x;
        lastY = world.player.y;
      }
    }
    if (stillTurns >= 25) break;
    if (goalMet(world, name)) break;
  }
  return world;
}

export { createWorld };
