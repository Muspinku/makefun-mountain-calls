import { COLS, ROWS, REGION_NAMES, REGION_THEMES, ENEMY_DEFS } from './config.js';

const GEAR_BY_REGION = [null, 'hook', 'pick', 'lantern', 'cloak', 'pitons', 'bell', null, null];
const TOTEM_REGIONS = [3, 5, 7];
const BEAST_REGION = 6;
const RELIC_REGION = 8;

export function tileAt(grid, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return '#';
  return grid[y][x];
}

export function setTile(grid, x, y, ch) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
  grid[y][x] = ch;
}

function blankGrid() {
  const g = [];
  for (let y = 0; y < ROWS; y++) g.push(new Array(COLS).fill('#'));
  return g;
}

function carveRoom(g, x0, y0, w, h, path) {
  for (let y = y0; y < y0 + h; y++) {
    for (let x = x0; x < x0 + w; x++) {
      if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) {
        g[y][x] = '.';
        if (path) path.add(x + ',' + y);
      }
    }
  }
}

function carveH(g, x0, x1, y, path) {
  const a = Math.min(x0, x1);
  const b = Math.max(x0, x1);
  for (let x = a; x <= b; x++) {
    if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) {
      g[y][x] = '.';
      if (path) path.add(x + ',' + y);
    }
  }
}

function carveV(g, x, y0, y1, path) {
  const a = Math.min(y0, y1);
  const b = Math.max(y0, y1);
  for (let y = a; y <= b; y++) {
    if (x > 0 && y > 0 && x < COLS - 1 && y < ROWS - 1) {
      g[y][x] = '.';
      if (path) path.add(x + ',' + y);
    }
  }
}

function carveL(g, from, to, path) {
  carveH(g, from.x, to.x, from.y, path);
  carveV(g, to.x, from.y, to.y, path);
}

function randomFloor(rng, g, avoid, path) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.int(1, COLS - 2);
    const y = rng.int(1, ROWS - 2);
    if (g[y][x] !== '.') continue;
    if (path && path.has(x + ',' + y)) continue;
    if (avoid && avoid.some((p) => p.x === x && p.y === y)) continue;
    return { x, y };
  }
  return null;
}

function scatter(g, rng, ch, count, path) {
  let placed = 0;
  for (let tries = 0; tries < count * 40 && placed < count; tries++) {
    const x = rng.int(1, COLS - 2);
    const y = rng.int(1, ROWS - 2);
    if (g[y][x] !== '.') continue;
    if (path && path.has(x + ',' + y)) continue;
    g[y][x] = ch;
    placed++;
  }
  return placed;
}

export function bfsPath(grid, sx, sy, tx, ty, passFn) {
  if (sx === tx && sy === ty) return [];
  const key = (x, y) => x + ',' + y;
  const seen = new Map();
  const queue = [{ x: sx, y: sy }];
  seen.set(key(sx, sy), null);
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const d of dirs) {
      const nx = cur.x + d[0];
      const ny = cur.y + d[1];
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      if (seen.has(key(nx, ny))) continue;
      if (!passFn(nx, ny, grid[ny][nx])) continue;
      seen.set(key(nx, ny), cur);
      if (nx === tx && ny === ty) {
        const steps = [];
        let node = { x: nx, y: ny };
        while (node && !(node.x === sx && node.y === sy)) {
          steps.unshift(node);
          node = seen.get(key(node.x, node.y));
        }
        return steps;
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export function reachable(grid, sx, sy, tx, ty, passFn) {
  return bfsPath(grid, sx, sy, tx, ty, passFn) !== null;
}

export const FLOOR_PASS = (x, y, tile) =>
  tile === '.' || tile === '=' || tile === '*' || tile === '^' ||
  tile === '>' || tile === '<' || tile === '?' || tile === 'C' ||
  tile === '$' || tile === 'R' || tile === 'A';

function enemyTypesFor(theme) {
  if (theme === 'ice') return ['w', 's', 'w'];
  if (theme === 'ridge') return ['h', 'w', 'h'];
  if (theme === 'hollow') return ['e', 'w', 'e'];
  if (theme === 'shrine') return ['G', 's', 'w'];
  if (theme === 'camp') return ['w', 'e', 'w'];
  if (theme === 'woods') return ['w', 's', 'e'];
  if (theme === 'summit') return ['G', 'w', 's'];
  return ['w', 's'];
}

function buildOneRegion(rng, i) {
  const grid = blankGrid();
  const path = new Set();
  const name = REGION_NAMES[i];
  const theme = REGION_THEMES[i];

  const entry = { x: 1, y: rng.int(4, ROWS - 5) };
  const exit = { x: COLS - 2, y: rng.int(4, ROWS - 5) };
  const mid1 = { x: Math.floor(COLS / 3), y: rng.int(3, ROWS - 4) };
  const mid2 = { x: Math.floor((2 * COLS) / 3), y: rng.int(3, ROWS - 4) };

  const carvePlazas = (grid, path, entry, exit) => {
    // Two big open plazas hanging off the middle rooms, shifted so they
    // extend past the rooms instead of sitting inside them: one hangs
    // below the first middle room, one above the second. Each overlaps
    // its room by several rows, so the new floor is always connected to
    // the spanning path.
    carveRoom(grid, mid1.x - 5, mid1.y + 1, 10, 6, path);
    carveRoom(grid, mid2.x - 5, mid2.y - 5, 10, 6, path);
    // Widen the main corridor into a two-wide walkway by carving a 2x2
    // block at every step of the spanning path. Stair tiles are skipped
    // so the entry and exit stairs are never paved over. The path is
    // copied first so carving can never grow the list being walked.
    if (Array.isArray(path)) {
      const spine = path.slice();
      for (const step of spine) {
        if (!step || typeof step.x !== 'number' || typeof step.y !== 'number') continue;
        if (Math.abs(step.x - entry.x) <= 1 && Math.abs(step.y - entry.y) <= 1) continue;
        if (Math.abs(step.x - exit.x) <= 1 && Math.abs(step.y - exit.y) <= 1) continue;
        carveRoom(grid, step.x, step.y, 2, 2, path);
      }
    }
  };
  carveRoom(grid, entry.x - 3, entry.y - 2, 8, 5, path);
  carveRoom(grid, mid1.x - 5, mid1.y - 3, 12, 7, path);
  carveRoom(grid, mid2.x - 5, mid2.y - 3, 12, 7, path);
  carveRoom(grid, exit.x - 3, exit.y - 2, 8, 5, path);
  carvePlazas(grid, path, entry, exit);
  carveL(grid, entry, mid1, path);
  carveL(grid, mid1, mid2, path);
  carveL(grid, mid2, exit, path);

  const altY = rng.chance(0.5) ? 2 : ROWS - 3;
  carveH(grid, mid1.x, mid2.x, altY, path);
  carveV(grid, mid1.x, mid1.y, altY, path);
  carveV(grid, mid2.x, mid2.y, altY, path);

  const sideRooms = [];
  for (let s = 0; s < 2; s++) {
    const rx = rng.int(3, COLS - 8);
    const ry = rng.int(3, ROWS - 6);
    carveRoom(grid, rx, ry, 5, 4, null);
    const door = { x: rx + 2, y: ry + 1 };
    const anchor = rng.chance(0.5) ? mid1 : mid2;
    sideRooms.push({ room: { x: rx, y: ry }, door, anchor });
  }

  if (i === 0) {
    grid[entry.y][entry.x] = '.';
  } else {
    grid[entry.y][entry.x] = '<';
  }
  if (i === 8) {
    grid[exit.y][exit.x] = '.';
  } else {
    grid[exit.y][exit.x] = '>';
  }

  if (theme === 'ice') scatter(grid, rng, '=', 7, path);
  if (theme === 'woods') scatter(grid, rng, '*', 6, path);
  if (theme === 'ridge') scatter(grid, rng, '^', 7, path);
  scatter(grid, rng, '~', 4, path);

  const region = {
    index: i,
    name,
    theme,
    grid,
    entry,
    exit,
    items: [],
    enemies: [],
    waystones: [],
    totems: [],
    relic: null,
    beast: null,
    altar: null,
    mutated: false,
    anchors: 0,
    campUsed: false,
    path: Array.from(path),
  };

  const avoid = [entry, exit, mid1, mid2];

  if (i <= 2) {
    const spot = randomFloor(rng, grid, avoid, null);
    if (spot) {
      grid[spot.y][spot.x] = '?';
      region.waystones.push({ x: spot.x, y: spot.y });
    }
  }

  if (TOTEM_REGIONS.includes(i)) {
    const spot = randomFloor(rng, grid, avoid, path);
    if (spot) {
      grid[spot.y][spot.x] = 'Y';
      region.totems.push({ x: spot.x, y: spot.y, broken: false });
    }
  }

  if (GEAR_BY_REGION[i]) {
    const spot = randomFloor(rng, grid, avoid, null);
    if (spot) region.items.push({ kind: 'gear', gear: GEAR_BY_REGION[i], x: spot.x, y: spot.y });
  }

  if (theme === 'camp') {
    const spot = randomFloor(rng, grid, avoid, null);
    if (spot) grid[spot.y][spot.x] = 'C';
    for (let k = 0; k < 2; k++) {
      const loot = randomFloor(rng, grid, avoid, null);
      if (loot) region.items.push({ kind: 'loot', x: loot.x, y: loot.y });
    }
  }

  if (i === BEAST_REGION) {
    const spot = randomFloor(rng, grid, avoid, null);
    if (spot) region.beast = { x: spot.x, y: spot.y, out: false };
    scatter(grid, rng, '~', 3, path);
    for (let k = 0; k < 2; k++) {
      const x = rng.int(COLS - 10, COLS - 3);
      const y = rng.int(2, ROWS - 3);
      if (grid[y][x] === '.') grid[y][x] = '~';
    }
  }

  if (i === 5) {
    const side = sideRooms[0];
    if (side) {
      carveL(grid, side.anchor, side.door, null);
      grid[side.door.y][side.door.x] = 'X';
      const loot = randomFloor(rng, grid, avoid, null);
      if (loot) region.items.push({ kind: 'loot', x: loot.x, y: loot.y });
    }
  }

  if (i === 6) {
    const side = sideRooms[1];
    if (side) {
      carveL(grid, side.anchor, side.door, null);
      grid[side.door.y][side.door.x] = 'V';
      const loot = randomFloor(rng, grid, avoid, null);
      if (loot) region.items.push({ kind: 'loot', x: loot.x, y: loot.y });
    }
  }

  if (i === RELIC_REGION) {
    const side = sideRooms[0];
    if (side) {
      carveL(grid, side.anchor, side.door, null);
      grid[side.door.y][side.door.x] = 'F';
      const relicSpot = randomFloor(rng, grid, avoid, null);
      if (relicSpot) {
        grid[relicSpot.y][relicSpot.x] = 'R';
        region.relic = { x: relicSpot.x, y: relicSpot.y, taken: false };
      }
    }
    const altarSpot = randomFloor(rng, grid, avoid, path);
    if (altarSpot) {
      grid[altarSpot.y][altarSpot.x] = 'A';
      region.altar = { x: altarSpot.x, y: altarSpot.y };
    }
  }

  const types = enemyTypesFor(theme);
  const count = i === 0 ? 1 : 2 + (i % 2);
  for (let k = 0; k < count; k++) {
    const type = types[k % types.length];
    const spot = randomFloor(rng, grid, avoid, null);
    if (!spot) continue;
    if (Math.abs(spot.x - entry.x) + Math.abs(spot.y - entry.y) < 4) continue;
    if (Math.abs(spot.x - exit.x) + Math.abs(spot.y - exit.y) < 2) continue;
    region.enemies.push({
      type,
      x: spot.x,
      y: spot.y,
      hp: ENEMY_DEFS[type].hp,
      facing: { x: 0, y: 1 },
      intent: null,
      stunned: 0,
      blinded: 0,
      tethered: 0,
      storm: false,
      lured: null,
    });
  }

  return region;
}

export function generateRegions(rng) {
  const out = [];
  for (let i = 0; i < 9; i++) {
    let region = null;
    for (let attempt = 0; attempt < 12 && !region; attempt++) {
      const cand = buildOneRegion(rng, i);
      if (reachable(cand.grid, cand.entry.x, cand.entry.y, cand.exit.x, cand.exit.y, FLOOR_PASS)) {
        region = cand;
      }
    }
    if (!region) region = buildOneRegion(rng, i);
    out.push(region);
  }
  return out;
}

export function gearSpawnRegion(gearId) {
  return GEAR_BY_REGION.indexOf(gearId);
}

export function totemRegionNumbers(regions) {
  const nums = [];
  regions.forEach((r) => {
    if (r.totems.length > 0) nums.push(r.index + 1);
  });
  return nums;
}

export function beastRegionNumber(regions) {
  const r = regions.find((x) => x.beast);
  return r ? r.index + 1 : 7;
}

export function relicRegionNumber(regions) {
  const r = regions.find((x) => x.relic);
  return r ? r.index + 1 : 9;
}
