/**
 * Seeded pseudo-random numbers, so the same seed always produces the same dataset.
 * mulberry32 is a tiny, well-known 32-bit generator: fast and good enough for fake data.
 */
export type Rng = {
  /** Uniform in [0, 1). */
  next(): number;
  uniform(min: number, max: number): number;
  /** Integer in [min, max], both included. */
  int(min: number, max: number): number;
  chance(probability: number): boolean;
  pick<T>(items: readonly T[]): T;
  /** Random count with mean `mean`, e.g. units sold in a day. */
  poisson(mean: number): number;
};

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    uniform: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    chance: (probability) => next() < probability,
    pick: (items) => items[Math.floor(next() * items.length)],
    poisson(mean) {
      // Always draw exactly two numbers, so one product's volume never shifts
      // the random sequence of the days after it.
      const u1 = next();
      const u2 = next();
      if (mean <= 0) return 0;
      if (mean >= 30) {
        // Large means: normal approximation (Box-Muller).
        const z = Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
        return Math.max(0, Math.round(mean + z * Math.sqrt(mean)));
      }
      // Small means: walk the cumulative distribution until it passes u1.
      let k = 0;
      let p = Math.exp(-mean);
      let cumulative = p;
      while (u1 > cumulative && k < 200) {
        k += 1;
        p *= mean / k;
        cumulative += p;
      }
      return k;
    },
  };
}

/** Derives an independent seed for a sub-stream, e.g. one per product. */
export function subSeed(seed: number, stream: number, index = 0): number {
  return (Math.imul(seed, 2654435761) ^ Math.imul(stream + 1, 40503) ^ Math.imul(index + 1, 69069)) >>> 0;
}
