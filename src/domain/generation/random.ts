/** The number of distinct unsigned 32-bit integers. */
const UINT32_RANGE = 2 ** 32;

/** A seeded pseudo-random sequence. Each instance keeps its own position. */
export type Random = {
  /** An integer from `min` to `max`, both ends included. */
  readonly nextInt: (min: number, max: number) => number;
  /** One element of the list. Throws if the list is empty. */
  readonly pick: <T>(items: readonly T[]) => T;
  /** A new array with the items in random order. The input is left unchanged. */
  readonly shuffle: <T>(items: readonly T[]) => T[];
  /** True with probability `p`: never for 0, always for 1. */
  readonly chance: (p: number) => boolean;
};

/** Creates a mulberry32 generator, so the same seed always gives the same sequence. */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;

  /** The next number in [0, 1). */
  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / UINT32_RANGE;
  }

  function nextInt(min: number, max: number): number {
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty list.');
    }

    return items[nextInt(0, items.length - 1)];
  }

  /** Fisher-Yates on a copy of the input. */
  function shuffle<T>(items: readonly T[]): T[] {
    const result = [...items];

    for (let last = result.length - 1; last > 0; last -= 1) {
      const other = nextInt(0, last);
      [result[last], result[other]] = [result[other], result[last]];
    }

    return result;
  }

  function chance(p: number): boolean {
    return next() < p;
  }

  return { nextInt, pick, shuffle, chance };
}
