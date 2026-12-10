import { GEAR_DEFS } from './config.js';
import { totemRegionNumbers, beastRegionNumber, relicRegionNumber } from './regions.js';

export const QUEST_TYPES = ['relic', 'curse', 'beast'];

export function rollQuest(rng) {
  return rng.pick(QUEST_TYPES);
}

export function questTitle(type) {
  if (type === 'relic') return 'RECOVER THE SUN-IDOL';
  if (type === 'curse') return 'BREAK THE FROST CURSE';
  return 'DRIVE OUT THE RIDGE WYRM';
}

export function neededGearFor(type) {
  if (type === 'relic') return 'lantern';
  if (type === 'curse') return 'pick';
  return 'bell';
}

function gearName(id) {
  const def = GEAR_DEFS.find((g) => g.id === id);
  return def ? def.name : id;
}

function joinList(nums) {
  if (nums.length === 0) return '';
  if (nums.length === 1) return String(nums[0]);
  if (nums.length === 2) return nums[0] + ' and ' + nums[1];
  return nums.slice(0, -1).join(', ') + ' and ' + nums[nums.length - 1];
}

export function makeClue(type, regions) {
  if (type === 'relic') {
    const rn = relicRegionNumber(regions);
    return 'The Sun-Idol waits past the Frozen Gate in Region ' + rn + '. Only the ' + gearName('lantern') + ' can melt that seal.';
  }
  if (type === 'curse') {
    const nums = totemRegionNumbers(regions);
    return 'Three Cursed Totems stand in Regions ' + joinList(nums) + '. Break each one with the ' + gearName('pick') + ', then cleanse at the Summit Altar with the ' + gearName('lantern') + '.';
  }
  const bn = beastRegionNumber(regions);
  return 'The Ridge Wyrm dreads high ringing. Sound the ' + gearName('bell') + ' beside the East Chasm in Region ' + bn + ' and drive it into the deep.';
}

export function questObjective(world) {
  const q = world.quest;
  if (q.type === 'relic') {
    if (!q.relicTaken) return 'Find the Sun-Idol past the Frozen Gate (bring the Storm Lantern).';
    if (!q.done) return 'Carry the Sun-Idol back to the Trailhead, Region 1.';
    return 'Idol recovered. Walk home to the Trailhead to finish.';
  }
  if (q.type === 'curse') {
    if (q.totemsBroken < 3) return 'Break the Cursed Totems (' + q.totemsBroken + '/3).';
    if (!q.done) return 'Cleanse at the Summit Altar with the Storm Lantern.';
    return 'Curse broken. Walk home to the Trailhead to finish.';
  }
  if (!q.beastOut) return 'Lure the Ridge Wyrm to the East Chasm and ring the Bell.';
  return 'Wyrm driven out. Walk home to the Trailhead to finish.';
}

export function questProgress(world) {
  const q = world.quest;
  if (q.type === 'relic') return q.relicTaken ? 'Idol carried' : 'Idol not yet found';
  if (q.type === 'curse') return 'Totems ' + q.totemsBroken + '/3' + (q.done ? ' — curse broken' : '');
  return q.beastOut ? 'Wyrm driven out' : 'Wyrm still stalks the hollow';
}
