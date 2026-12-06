import fc from 'fast-check';
import { createRandom, type Random } from '@/domain/generation/random';

/** The results of `count` successive calls to `draw` on one generator made from `seed`. */
function draws<T>(seed: number, count: number, draw: (random: Random) => T): T[] {
  const random = createRandom(seed);

  return Array.from({ length: count }, () => draw(random));
}

/** The first 20 numbers a seed gives. */
function sequence(seed: number): number[] {
  return draws(seed, 20, (random) => random.nextInt(0, 1_000_000));
}

describe('createRandom', () => {
  it('gives the same sequence for the same seed', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        expect(sequence(seed)).toEqual(sequence(seed));
      }),
    );
  });

  it('gives different sequences for different seeds', () => {
    expect(sequence(1)).not.toEqual(sequence(2));
  });

  describe('shuffle', () => {
    const items = Array.from({ length: 10 }, (_, index) => index);

    it('returns a new permutation of the input and leaves the input unchanged', () => {
      fc.assert(
        fc.property(fc.integer(), fc.array(fc.integer({ min: 0, max: 5 })), (seed, input) => {
          const original = [...input];

          const shuffled = createRandom(seed).shuffle(input);

          expect(shuffled).not.toBe(input);
          expect([...shuffled].sort()).toEqual([...original].sort());
          expect(input).toEqual(original);
        }),
      );
    });

    it('gives the same order for the same seed', () => {
      fc.assert(
        fc.property(fc.integer(), (seed) => {
          expect(createRandom(seed).shuffle(items)).toEqual(createRandom(seed).shuffle(items));
        }),
      );
    });

    it('gives different orders for different seeds', () => {
      const orders = [1, 2, 3, 4, 5].map((seed) => createRandom(seed).shuffle(items).join());

      expect(new Set(orders).size).toBe(orders.length);
    });
  });

  describe('pick', () => {
    const items = ['a', 'b', 'c', 'd'];

    /** The first 20 picks a seed gives. */
    function picks(seed: number): string[] {
      return draws(seed, 20, (random) => random.pick(items));
    }

    it('returns an element of the list', () => {
      fc.assert(
        fc.property(fc.integer(), fc.array(fc.integer(), { minLength: 1 }), (seed, input) => {
          expect(input).toContain(createRandom(seed).pick(input));
        }),
      );
    });

    it('reaches every element of a small list', () => {
      const seen = new Set(draws(1, 200, (random) => random.pick(items)));

      expect([...seen].sort()).toEqual(items);
    });

    it('gives the same picks for the same seed', () => {
      fc.assert(
        fc.property(fc.integer(), (seed) => {
          expect(picks(seed)).toEqual(picks(seed));
        }),
      );
    });

    it('throws on an empty list', () => {
      const random = createRandom(1);

      // Without this, calling a missing `pick` would satisfy `toThrow`.
      expect(typeof random.pick).toBe('function');
      expect(() => random.pick([])).toThrow();
    });
  });

  describe('chance', () => {
    /** The first `count` outcomes a seed gives for probability `p`. */
    function outcomes(seed: number, p: number, count: number): boolean[] {
      return draws(seed, count, (random) => random.chance(p));
    }

    // So a missing `chance` fails as an assertion, not as a TypeError.
    beforeEach(() => {
      expect(typeof createRandom(1).chance).toBe('function');
    });

    it('is never true for 0 and always true for 1', () => {
      fc.assert(
        fc.property(fc.integer(), (seed) => {
          expect(outcomes(seed, 0, 100)).not.toContain(true);
          expect(outcomes(seed, 1, 100)).not.toContain(false);
        }),
      );
    });

    it.each([0.25, 0.7])('is true for roughly the share %p of many calls', (p) => {
      const calls = 10_000;

      const share = outcomes(1, p, calls).filter(Boolean).length / calls;

      expect(Math.abs(share - p)).toBeLessThan(0.02);
    });

    it('gives the same outcomes for the same seed', () => {
      fc.assert(
        fc.property(fc.integer(), (seed) => {
          expect(outcomes(seed, 0.5, 20)).toEqual(outcomes(seed, 0.5, 20));
        }),
      );
    });

    it('gives different outcomes for different seeds', () => {
      expect(outcomes(1, 0.5, 20)).not.toEqual(outcomes(2, 0.5, 20));
    });
  });

  describe('nextInt', () => {
    it('returns integers within the inclusive range', () => {
      fc.assert(
        fc.property(
          fc.integer(),
          fc.integer({ min: -1000, max: 1000 }),
          fc.integer({ min: 0, max: 1000 }),
          (seed, min, span) => {
            const max = min + span;
            const random = createRandom(seed);

            for (let call = 0; call < 20; call += 1) {
              const value = random.nextInt(min, max);

              expect(Number.isInteger(value)).toBe(true);
              expect(value).toBeGreaterThanOrEqual(min);
              expect(value).toBeLessThanOrEqual(max);
            }
          },
        ),
      );
    });

    it('reaches every value of a small range, both ends included', () => {
      const seen = new Set(draws(1, 200, (random) => random.nextInt(2, 5)));

      expect([...seen].sort()).toEqual([2, 3, 4, 5]);
    });
  });
});
