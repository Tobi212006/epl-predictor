/**
 * Deterministic Seeded Mulberry32 PRNG + Math Utilities
 * Guarantees reproducible Monte Carlo season and 3D match simulations.
 */

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function samplePoisson(lambda: number, rng: () => number): number {
  const safeLam = Math.max(0.05, Math.min(8.0, lambda));
  const L = Math.exp(-safeLam);
  let k = 0;
  let p = 1.0;
  do {
    k += 1;
    p *= Math.max(1e-12, rng());
  } while (p > L && k < 16);
  return k - 1;
}

export function hashStringSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
