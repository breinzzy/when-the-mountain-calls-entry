// random.js — a small seeded generator (mulberry32) plus the few dice the game rolls.
// The same seed gives the same pass, the same quest and the same fights, which is what makes
// the screenshot scenes repeatable and the runs fair.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A whole number in [0, n). */
export function rollInt(random, n) {
  return Math.floor(random() * n);
}

/** Pick one element of an array, by the seeded roll. */
export function pick(random, list) {
  return list[rollInt(random, list.length)];
}

/** True with probability p (0..1), by the seeded roll. */
export function chance(random, p) {
  return random() < p;
}
