// Seeded randomness (mulberry32) plus the small helpers the world builder
// uses. The same seed always builds the same pass, so a screenshot staged
// at ?seed=1 is the same game every time it is taken.

// mulberry32: a tiny, well-tested 32-bit PRNG.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const next = createRandom(seed);
  return {
    next,
    int(n) { return Math.floor(next() * n); },
    range(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
  };
}
