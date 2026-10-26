/**
 * Mulberry32 seeded pseudo-random number generator
 * Pure, deterministic, zero-dependency.
 */
export function createPrng(seed = 42) {
  let s = Math.floor(Math.abs(seed)) || 1;

  function next() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function pick(array) {
    if (!array || array.length === 0) return null;
    const index = Math.floor(next() * array.length);
    return array[index];
  }

  return {
    next,
    shuffle,
    pick,
  };
}
