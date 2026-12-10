import { TILE, COLS, ROWS, MAP_W, MAP_H, PANEL_W, CANVAS_W, CANVAS_H, PALETTE, LEGEND, GEAR_DEFS, ENEMY_DEFS } from './config.js';
import { questObjective, questProgress } from './quest.js';
import { intentTiles } from './enemies.js';

function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = trial;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function tileColor(ch) {
  switch (ch) {
    case '#': return PALETTE.wall;
    case '.': return PALETTE.floor;
    case '~': return '#3a5a8a';
    case '=': return PALETTE.ice;
    case '*': return PALETTE.snow;
    case '^': return PALETTE.ridge;
    case '>': return PALETTE.accent;
    case '<': return PALETTE.accent;
    case '?': return PALETTE.clue;
    case 'F': return PALETTE.frozen;
    case 'X': return '#b8c0c8';
    case 'V': return PALETTE.crystal;
    case 'Y': return '#ff9a7a';
    case 'R': return PALETTE.relic;
    case 'A': return PALETTE.altar;
    case 'C': return '#b8ff9e';
    case '$': return PALETTE.accent;
    default: return PALETTE.floor;
  }
}

function drawTile(ctx, x, y, ch, color) {
  ctx.fillStyle = color;
  ctx.fillText(ch, x * TILE + TILE / 2, y * TILE + TILE / 2 + 1);
}

function drawMap(ctx, world) {
  const region = world.regions[world.regionIndex];
  const p = world.player;
  const grid = region.grid;
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.font = 'bold 16px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const blind = world.blizzard && !p.lanternOn;
  const seen = (x, y) => !blind || Math.max(Math.abs(x - p.x), Math.abs(y - p.y)) <= 4;

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (!seen(x, y)) continue;
      drawTile(ctx, x, y, grid[y][x], tileColor(grid[y][x]));
    }
  }

  const marks = intentTiles(region);
  for (const m of marks) {
    if (!seen(m.x, m.y)) continue;
    ctx.fillStyle = PALETTE.telegraph;
    ctx.fillText('!', m.x * TILE + TILE / 2, m.y * TILE + TILE / 2 + 1);
  }

  for (const item of region.items) {
    if (!seen(item.x, item.y)) continue;
    if (item.kind === 'gear') {
      const def = GEAR_DEFS.find((g) => g.id === item.gear);
      if (def) drawTile(ctx, item.x, item.y, def.glyph, PALETTE.gear);
    } else if (item.kind === 'loot') {
      drawTile(ctx, item.x, item.y, '$', PALETTE.accent);
    }
  }

  if (region.beast && !region.beast.out && seen(region.beast.x, region.beast.y)) {
    drawTile(ctx, region.beast.x, region.beast.y, 'B', PALETTE.beast);
  }

  for (const e of region.enemies) {
    if (!seen(e.x, e.y)) continue;
    const color = e.storm ? '#ff8a5c' : ENEMY_DEFS[e.type].color;
    drawTile(ctx, e.x, e.y, ENEMY_DEFS[e.type].glyph, color);
  }

  if (seen(p.x, p.y)) drawTile(ctx, p.x, p.y, '@', PALETTE.player);

  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, MAP_W - 1, MAP_H - 1);
}

function drawPanel(ctx, world) {
  const x0 = MAP_W;
  const w = PANEL_W;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x0, 0, w, CANVAS_H);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(x0 + 0.5, 0.5, w - 1, CANVAS_H - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  let y = 14;
  const px = x0 + 14;
  const maxW = w - 28;

  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('QUEST', px, y);
  y += 18;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px monospace';
  for (const line of wrapText(ctx, world.quest.title, maxW)) {
    ctx.fillText(line, px, y);
    y += 16;
  }
  ctx.font = '12px monospace';
  ctx.fillStyle = PALETTE.log;
  for (const line of wrapText(ctx, questObjective(world), maxW)) {
    ctx.fillText(line, px, y);
    y += 15;
  }
  ctx.fillStyle = PALETTE.dim;
  for (const line of wrapText(ctx, questProgress(world), maxW)) {
    ctx.fillText(line, px, y);
    y += 15;
  }
  y += 8;

  ctx.fillStyle = PALETTE.clue;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('TRUE CLUE', px, y);
  y += 18;
  ctx.font = '12px monospace';
  ctx.fillStyle = PALETTE.clue;
  for (const line of wrapText(ctx, world.quest.clue, maxW)) {
    ctx.fillText(line, px, y);
    y += 15;
  }
  y += 8;

  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('EQUIPPED GEAR (3 SLOTS)', px, y);
  y += 18;
  ctx.font = '12px monospace';
  for (let i = 0; i < 3; i++) {
    const id = world.player.gear[i];
    if (!id) {
      ctx.fillStyle = PALETTE.dim;
      ctx.fillText('[' + (i + 1) + '] — empty slot —', px, y);
      y += 16;
      continue;
    }
    const def = GEAR_DEFS.find((g) => g.id === id);
    let state = '';
    if (id === 'lantern') state = world.player.lanternOn ? ' lit, ' + world.player.lanternFuel + ' fuel' : ' unlit, ' + world.player.lanternFuel + ' fuel';
    if (id === 'hook') state = world.player.hookCd > 0 ? ' reeling' : ' ready';
    if (id === 'cloak') state = ' wind ' + Math.min(3, world.player.cloakSteps) + '/3';
    if (id === 'relic') state = ' curse ' + world.cursePressure + '/5';
    ctx.fillStyle = PALETTE.gear;
    ctx.fillText('[' + (i + 1) + '] ' + def.glyph + ' ' + def.name + state, px, y);
    y += 16;
  }
  y += 8;

  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px monospace';
  const hp = world.player.hp;
  const hpColor = hp <= 2 ? PALETTE.hpLow : PALETTE.hp;
  ctx.fillStyle = hpColor;
  let bar = '';
  for (let i = 0; i < world.player.maxHp; i++) bar += i < hp ? '█' : '░';
  ctx.fillText('HP ' + bar + ' ' + hp + '/' + world.player.maxHp, px, y);
  y += 20;

  ctx.fillStyle = PALETTE.text;
  ctx.fillText('REGION ' + (world.regionIndex + 1) + '/9 — ' + world.regions[world.regionIndex].name, px, y);
  y += 18;
  ctx.fillText('TURN ' + world.turns, px, y);
  y += 18;
  ctx.fillText('SEED ' + world.seedStr, px, y);
  y += 18;
  if (world.mutated) {
    ctx.fillStyle = PALETTE.banner;
    ctx.fillText('PASS CHANGED — BLIZZARD', px, y);
    y += 18;
  }
  if (world.pendingSwap) {
    ctx.fillStyle = PALETTE.warn;
    for (const line of wrapText(ctx, 'Pack full! Press 1-3 to swap, Esc to leave it.', maxW)) {
      ctx.fillText(line, px, y);
      y += 15;
    }
  }
  if (world.inspect) {
    y += 6;
    ctx.fillStyle = PALETTE.dim;
    ctx.font = 'bold 12px monospace';
    ctx.fillText('INSPECT', px, y);
    y += 16;
    ctx.font = '12px monospace';
    ctx.fillStyle = PALETTE.log;
    for (const line of wrapText(ctx, world.inspect, maxW)) {
      ctx.fillText(line, px, y);
      y += 15;
    }
  }
}

function drawLog(ctx, world) {
  const y0 = MAP_H;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, y0, MAP_W, CANVAS_H - y0);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(0.5, y0 + 0.5, MAP_W - 1, CANVAS_H - y0 - 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.font = '13px monospace';
  ctx.fillStyle = PALETTE.log;
  const lines = world.log.slice(-3);
  let y = y0 + 12;
  for (const line of lines) {
    for (const wrapped of wrapText(ctx, line, MAP_W - 28)) {
      ctx.fillText(wrapped, 14, y);
      y += 17;
    }
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px monospace';
  ctx.fillText('Move Arrows/WASD · Wait Space · Gear 1-3 + direction · Inspect X · Help ? · Pause P', 14, CANVAS_H - 24);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 44px monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', CANVAS_W / 2, 90);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '16px monospace';
  ctx.fillText('An original ASCII roguelike. Nine regions. One adventurer. One quest.', CANVAS_W / 2, 140);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px monospace';
  ctx.fillText('Every ordinary fight is a decision. The pass changes behind you. Death ends the run.', CANVAS_W / 2, 168);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.clue;
  ctx.font = 'bold 13px monospace';
  ctx.fillText('LEGEND', 120, 210);
  ctx.font = '13px monospace';
  ctx.fillStyle = PALETTE.log;
  let y = 232;
  const half = Math.ceil(LEGEND.length / 2);
  for (let i = 0; i < half; i++) {
    ctx.fillText(LEGEND[i][0] + '  ' + LEGEND[i][1], 120, y);
    y += 18;
  }
  y = 232;
  for (let i = half; i < LEGEND.length; i++) {
    ctx.fillText(LEGEND[i][0] + '  ' + LEGEND[i][1], 700, y);
    y += 18;
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SEED: ' + world.seedDraft + '  (type to change it)', CANVAS_W / 2, 560);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 18px monospace';
  ctx.fillText('Press Enter to begin', CANVAS_W / 2, 600);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '12px monospace';
  ctx.fillText('Same seed and same keys always build the same mountain.', CANVAS_W / 2, 630);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.92)';
  ctx.fillRect(40, 40, MAP_W - 80, MAP_H - 80);
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.strokeRect(40.5, 40.5, MAP_W - 81, MAP_H - 81);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('HOW TO PLAY', 70, 60);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '13px monospace';
  const lines = [
    'Move: Arrow keys, WASD, or vi keys (h j k l y u b n). One key, one turn.',
    'Wait: Space or . — let the mountain act while you hold still.',
    'Gear: press 1-3, then a direction key when the gear needs one.',
    'Inspect: X, then the tile is described in the side panel. Click also works.',
    'Enemies show their next move with a red ! one turn ahead. Step aside,',
    'bait the attack onto ice or a chasm, or break it up with gear.',
    'Gear opens the way: lantern thaws frozen gates, pickaxe breaks ice walls,',
    'bell shatters crystal, hook crosses chasms, pitons bridge gaps.',
    'Read the waystones. The clue is always true and always names the gear.',
    'When the quest is done the pass changes behind you. Walk home to win.',
    'Death ends the run. Press Enter on the death screen for a fresh run.',
  ];
  let y = 92;
  for (const line of lines) {
    ctx.fillText(line, 70, y);
    y += 20;
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.fillText('Press ? or Esc to close this help.', 70, y + 12);
}

function drawEnd(ctx, world) {
  ctx.fillStyle = 'rgba(6, 10, 16, 0.88)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (world.screen === 'DEATH') {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = 'bold 40px monospace';
    ctx.fillText('THE RUN ENDS', CANVAS_W / 2, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '16px monospace';
    ctx.fillText(world.deathCause || 'The mountain claims another climber.', CANVAS_W / 2, 320);
  } else {
    ctx.fillStyle = PALETTE.hp;
    ctx.font = 'bold 40px monospace';
    ctx.fillText('THE MOUNTAIN LETS YOU GO', CANVAS_W / 2, 260);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px monospace';
    const wrapped = wrapText(ctx, world.victoryText, 900);
    let y = 320;
    ctx.font = '15px monospace';
    for (const line of wrapped) {
      ctx.fillText(line, CANVAS_W / 2, y);
      y += 22;
    }
  }
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '13px monospace';
  ctx.fillText('Seed ' + world.seedStr + ' · Turns survived ' + world.turns, CANVAS_W / 2, 420);
  ctx.fillStyle = PALETTE.accent;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('Press Enter for a new run', CANVAS_W / 2, 470);
}

export function render(ctx, world) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (world.screen === 'TITLE') {
    drawTitle(ctx, world);
    return;
  }
  drawMap(ctx, world);
  drawPanel(ctx, world);
  drawLog(ctx, world);
  if (world.screen === 'HELP') drawHelp(ctx);
  if (world.screen === 'PAUSED') {
    ctx.fillStyle = 'rgba(6, 10, 16, 0.8)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 32px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — press P to carry on', CANVAS_W / 2, CANVAS_H / 2);
  }
  if (world.screen === 'DEATH' || world.screen === 'VICTORY') drawEnd(ctx, world);
}
