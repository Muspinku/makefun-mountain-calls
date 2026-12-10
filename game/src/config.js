export const TILE = 20;
export const COLS = 48;
export const ROWS = 24;
export const MAP_W = COLS * TILE;
export const MAP_H = ROWS * TILE;
export const PANEL_W = 320;
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const LOG_H = 96;
export const PLAYER_HP = 8;
export const SLOT_COUNT = 3;
export const DEFAULT_SEED = 'MOUNTAIN-1';
export const SHOT_SEED = '14';

export const PALETTE = {
  bg: '#0a0e14',
  panel: '#101820',
  panelEdge: '#2a3a4a',
  floor: '#c8d0d8',
  wall: '#5a6a7a',
  text: '#e8f0f8',
  dim: '#8a9aaa',
  accent: '#ffd166',
  danger: '#ff5555',
  warn: '#ffb020',
  player: '#4de8ff',
  hp: '#5aff8a',
  hpLow: '#ff5555',
  ice: '#9fd8ff',
  chasm: '#141c2c',
  snow: '#e8f4ff',
  ridge: '#c9a86a',
  clue: '#b8ff9e',
  gear: '#ffd166',
  relic: '#ffe066',
  beast: '#ff7a5c',
  telegraph: '#ff2222',
  frozen: '#aee6ff',
  crystal: '#d9a0ff',
  altar: '#ffe9a8',
  log: '#b8c8d8',
  banner: '#ffcf3f',
};

export const GEAR_DEFS = [
  { id: 'hook', name: 'Grappling Hook', glyph: '/', traversal: 'Cross a 3-tile chasm by latching onto rock', combat: 'Drag an enemy 2 tiles closer, or into a pit', drawback: 'Needs a 1-turn reel rest; cannot latch onto thin air', cooldown: 1 },
  { id: 'pick', name: 'Iron Pickaxe', glyph: 'T', traversal: 'Break cracked ice walls and fallen avalanche boulders', combat: 'Heavy swing: breaks armor and shoves 1 tile', drawback: 'A swing into deep snow leaves you winded for 2 turns', cooldown: 0 },
  { id: 'lantern', name: 'Storm Lantern', glyph: 'o', traversal: 'Thaw frozen gates and light hidden runes in blizzards', combat: 'Blind nearby beasts for 2 turns', drawback: 'While lit, monsters notice you from 3 tiles further away', cooldown: 0, fuel: 20 },
  { id: 'cloak', name: 'Gale Cloak', glyph: ')', traversal: 'Dash 2 tiles over thin ice without it giving way', combat: 'Dodge a telegraphed strike and trade places with a foe', drawback: 'Takes 3 steps of walking to catch the wind again', cooldown: 0 },
  { id: 'pitons', name: 'Pitons & Rope', glyph: '+', traversal: 'Set a safe bridge over crumbling ledges on the way home', combat: 'Pin an enemy down so it cannot lunge or run', drawback: 'Only 2 anchors in a region unless you pull them back out', cooldown: 0 },
  { id: 'bell', name: 'Resonance Bell', glyph: '!', traversal: 'Shatter fragile crystal barriers on hidden paths', combat: 'Draw every enemy within 5 tiles toward the ringing', drawback: 'The sound wakes sleeping apex predators nearby', cooldown: 0 },
  { id: 'relic', name: 'Sun-Idol Relic', glyph: 'R', traversal: 'Its glow steadies the trail on the long walk home', combat: 'A relic surge freezes adjacent foes for 2 turns', drawback: 'Every surge feeds the curse a little more', cooldown: 0 },
];

export const ENEMY_DEFS = {
  w: { name: 'Frost Stalker', glyph: 'w', hp: 2, color: '#8fd8ff', desc: 'Signals a 3-tile charge; slides wild on ice.' },
  G: { name: 'Shield Cairn', glyph: 'G', hp: 3, color: '#b8c0c8', desc: 'Front armor turns blows away; flank it or pit it.' },
  s: { name: 'Rime Spitter', glyph: 's', hp: 2, color: '#a0e8d8', desc: 'Marks a 3x3 frost patch a turn before it bursts.' },
  h: { name: 'Gale Harpy', glyph: 'h', hp: 2, color: '#e8b8ff', desc: 'Shoves you toward cliff edges with gusts.' },
  e: { name: 'Echo Wisp', glyph: 'e', hp: 1, color: '#fff3a0', desc: 'Creeps toward light and sips lantern fuel.' },
};

export const REGION_NAMES = [
  'Trailhead',
  'Lower Valley',
  'Whispering Woods',
  'Frozen Creek',
  'Abandoned Camp',
  'Windscar Ridge',
  'Wyrm Hollow',
  'Cursed Shrine',
  'Summit Sanctum',
];

export const REGION_THEMES = [
  'foothill',
  'valley',
  'woods',
  'ice',
  'camp',
  'ridge',
  'hollow',
  'shrine',
  'summit',
];

export const LEGEND = [
  ['@', 'You, the adventurer'],
  ['#', 'Wall and rock'],
  ['.', 'Safe floor'],
  ['~', 'Chasm — anything shoved in is lost'],
  ['=', 'Glare ice — you slide across it'],
  ['*', 'Snowdrift — a hard hit sets off a slide'],
  ['^', 'High ground — further sight, harder shove'],
  ['>', 'Stairs down to the next region'],
  ['<', 'Stairs up to the last region'],
  ['?', 'Waystone — read the true clue'],
  ['!', 'Marked danger, one turn ahead (red); Bell (gold)'],
  ['R', 'Relic and objective marker'],
  ['Y', 'Cursed Totem'],
  ['B', 'Apex Beast'],
  ['A', 'Summit Altar'],
  ['F', 'Frozen gate — the lantern thaws it'],
  ['X', 'Cracked ice wall — the pickaxe breaks it'],
  ['V', 'Crystal barrier — the bell shatters it'],
  ['C', 'Camp — catch your breath'],
  ['$', 'Supplies'],
];

export const KEYS = {
  up: ['ArrowUp', 'w', 'W', 'k', 'K'],
  down: ['ArrowDown', 's', 'S', 'j', 'J'],
  left: ['ArrowLeft', 'a', 'A', 'h', 'H'],
  right: ['ArrowRight', 'd', 'D', 'l', 'L'],
  upLeft: ['y', 'Y'],
  upRight: ['u', 'U'],
  downLeft: ['b', 'B'],
  downRight: ['n', 'N'],
  wait: [' ', '.'],
  gear: ['1', '2', '3'],
  inspect: ['x', 'X'],
  help: ['?'],
  pause: ['p', 'P'],
  confirm: ['Enter'],
  cancel: ['Escape'],
};
