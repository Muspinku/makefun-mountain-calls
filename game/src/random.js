export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function makeRng(seedInt) {
  let a = (seedInt >>> 0) || 0x9e3779b9;
  let b = (a ^ 0x85ebca6b) >>> 0;
  function next() {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    b ^= (b << 13) >>> 0;
    b ^= b >>> 17;
    b ^= (b << 5) >>> 0;
    b >>>= 0;
    let t = (a ^ b) >>> 0;
    t = Math.imul(t ^ (t >>> 15), 2246822519);
    t ^= t >>> 13;
    t = Math.imul(t ^ (t >>> 7), 3266489917);
    t ^= t >>> 16;
    return (t >>> 0) / 4294967296;
  }
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    chance(p) {
      return next() < p;
    },
    shuffle(list) {
      const out = list.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
      }
      return out;
    },
    fork(salt) {
      return makeRng((a ^ Math.imul((salt | 1) >>> 0, 2654435761)) >>> 0);
    },
  };
}
