/** Deterministic, small-footprint random utilities for world generation. */
export function hashSeed(value) {
  const text = String(value);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Mulberry32 with convenience methods sharing one deterministic stream. */
export function makeRng(seed) {
  let state = typeof seed === 'number' ? seed >>> 0 : hashSeed(seed);
  function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    int(n) {
      if (!Number.isInteger(n) || n <= 0) throw new RangeError('int requires a positive integer');
      return Math.floor(next() * n);
    },
    range(a, b) {
      if (b < a) throw new RangeError('range end must be >= start');
      return a + next() * (b - a);
    },
    pick(items) {
      if (!items.length) throw new RangeError('cannot pick from an empty array');
      return items[Math.floor(next() * items.length)];
    },
    chance(probability) {
      return next() < probability;
    },
  };
}
