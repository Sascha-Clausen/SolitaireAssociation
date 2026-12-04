import fc from 'fast-check';
import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import {
  findOutOfBand,
  generateLevel,
  measureLevel,
  type LevelMeasurements,
} from '@/domain/generation/generate-level';
import { replaySolution } from '@/domain/generation/replay-solution';
import { validateWordBank } from '@/domain/generation/word-bank';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { createEngineFixture, engineSolution } from '../../../fixtures/engine';
import { TEST_WORD_BANK } from '../../../fixtures/word-bank';

const SEEDS_PER_DIFFICULTY = 50;

function generated(seed: number, difficulty: (typeof DIFFICULTIES)[number]) {
  const result = generateLevel(seed, difficulty, TEST_WORD_BANK);
  if (!result.ok) {
    throw new Error(`Seed ${seed} (${difficulty}) failed: ${result.reason}`);
  }

  return result;
}

describe('TEST_WORD_BANK', () => {
  it('is a valid word bank', () => {
    expect(validateWordBank(TEST_WORD_BANK).ok).toBe(true);
  });
});

describe('measureLevel', () => {
  it('measures the knobs of a level and its solution', () => {
    const { level } = createEngineFixture();

    expect(measureLevel(level, engineSolution())).toEqual({
      columns: 4,
      maxFaceDownPerColumn: 1,
      drawPile: 1,
      recycles: 0,
      draws: 1,
      // Of the 4 adjacent pairs, only Cat under Red mixes categories.
      mixing: 0.25,
      solutionLength: 11,
      // 3 categories × (1 activation + 2 assignments) + 1 draw.
      lowerBound: 10,
      extraMoves: 1,
    });
  });

  it('counts recycles and gives a tableau without pairs no mixing', () => {
    const { level } = createEngineFixture();
    const flat = { ...level, tableau: level.tableau.map((column) => column.slice(-1)) };

    expect(
      measureLevel(flat, [{ type: 'DRAW_CARD' }, { type: 'RECYCLE_WASTE' }, { type: 'DRAW_CARD' }]),
    ).toMatchObject({ recycles: 1, draws: 2, mixing: 0, lowerBound: 12 });
  });
});

describe('findOutOfBand', () => {
  const inBand: LevelMeasurements = {
    columns: 5,
    maxFaceDownPerColumn: 1,
    drawPile: 5,
    recycles: 0,
    draws: 5,
    mixing: 0.3,
    solutionLength: 20,
    lowerBound: 20,
    extraMoves: 0,
  };

  it('accepts measurements inside every band', () => {
    expect(findOutOfBand(inBand, DIFFICULTY_CONFIG.easy)).toEqual([]);
  });

  it('accepts mixing at the edges of its band', () => {
    expect(findOutOfBand({ ...inBand, mixing: 0.15 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
    expect(findOutOfBand({ ...inBand, mixing: 0.45 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
  });

  it('names every knob outside its band', () => {
    expect(
      findOutOfBand(
        {
          ...inBand,
          columns: 6,
          maxFaceDownPerColumn: 2,
          drawPile: 7,
          recycles: 1,
          mixing: 0.46,
          extraMoves: 3,
        },
        DIFFICULTY_CONFIG.easy,
      ),
    ).toEqual(['columns', 'maxFaceDownPerColumn', 'drawPile', 'recycles', 'mixing', 'extraMoves']);
  });

  it.each([3, 4, 6])('rejects a draw pile of %i, other than the exact size', (drawPile) => {
    expect(findOutOfBand({ ...inBand, drawPile }, DIFFICULTY_CONFIG.easy)).toEqual(['drawPile']);
  });
});

describe('generateLevel', () => {
  it('gives the same level and solution for the same seed and difficulty', () => {
    expect(generateLevel(42, 'medium', TEST_WORD_BANK)).toEqual(
      generateLevel(42, 'medium', TEST_WORD_BANK),
    );
  });

  it('names the level after its difficulty and seed', () => {
    const { level } = generated(2847193, 'hard');

    expect(level.id).toBe('gen-hard-2847193');
    expect(level.name).toBe('Hard');
  });

  it('builds the difficulty’s categories, words and foundation slots', () => {
    for (const difficulty of DIFFICULTIES) {
      const config = DIFFICULTY_CONFIG[difficulty];
      const { level } = generated(7, difficulty);

      expect(level.foundationSlots).toBe(3);
      expect(level.categories).toHaveLength(config.categories);
      expect(
        level.categories.every((category) => category.requiredCount === config.wordsPerCategory),
      ).toBe(true);
      expect(level.cards).toHaveLength(config.categories * (config.wordsPerCategory + 1));
    }
  });

  it('deals exactly the difficulty’s draw pile size to the draw pile', () => {
    for (const difficulty of DIFFICULTIES) {
      for (const seed of [7, 11]) {
        const { level } = generated(seed, difficulty);

        expect(level.drawPile).toHaveLength(DIFFICULTY_CONFIG[difficulty].drawPile);
      }
    }
  });

  it('sets the budget to the solution length plus the difficulty’s slack, rounded up', () => {
    for (const difficulty of DIFFICULTIES) {
      const { level, solution } = generated(11, difficulty);

      expect(level.moves).toBe(
        Math.ceil(solution.length * (1 + DIFFICULTY_CONFIG[difficulty].slack) - 1e-9),
      );
    }
  });

  it('skips the avoided categories', () => {
    const avoid = ['fruits', 'animals', 'tools'];
    const result = generateLevel(5, 'easy', TEST_WORD_BANK, { avoid });

    expect(result.ok && result.level.categories.map((category) => category.id)).toEqual(
      expect.not.arrayContaining(avoid),
    );
  });

  it('fails when the bank has no compatible set of categories', () => {
    const bank = {
      ...TEST_WORD_BANK,
      categories: TEST_WORD_BANK.categories.slice(0, 2),
    };

    expect(generateLevel(1, 'easy', bank)).toEqual({
      ok: false,
      reason: 'NO_COMPATIBLE_CATEGORIES',
    });
  });

  it('fails when every attempt misses a band, naming the knobs', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, mixingTolerance: -1 };

    expect(generateLevel(3, 'easy', TEST_WORD_BANK, { config })).toEqual({
      ok: false,
      reason: 'KNOBS_OUT_OF_BAND',
      knobs: ['mixing'],
    });
  });

  it('can take a tuned config in place of the difficulty’s', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, columns: 6, slack: 1 };
    const { level, solution } = (() => {
      const result = generateLevel(3, 'easy', TEST_WORD_BANK, { config });
      if (!result.ok) throw new Error(result.reason);
      return result;
    })();

    expect(level.tableau).toHaveLength(6);
    expect(level.moves).toBe(solution.length * 2);
  });

  describe.each(DIFFICULTIES)('over %s seeds', (difficulty) => {
    const config = DIFFICULTY_CONFIG[difficulty];
    const seeds = fc.integer({ min: 0, max: 2 ** 32 - 1 });
    const runs = { numRuns: SEEDS_PER_DIFFICULTY };

    it('generates a valid level whose solution replays to completion within budget', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level, solution } = generated(seed, difficulty);

          expect(validateLevelDefinition(level).ok).toBe(true);
          const replay = replaySolution(level, solution);
          expect(replay.ok).toBe(true);
          expect(replay.ok && replay.movesUsed).toBeLessThanOrEqual(level.moves);
        }),
        runs,
      );
    });

    it('keeps every knob in its band and the solution within maxExtraMoves', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level, solution } = generated(seed, difficulty);
          const measured = measureLevel(level, solution);

          expect(findOutOfBand(measured, config)).toEqual([]);
          expect(measured.extraMoves).toBeLessThanOrEqual(config.maxExtraMoves);
        }),
        runs,
      );
    });

    it('starts every column with at least one card', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level } = generated(seed, difficulty);

          expect(level.tableau.every((column) => column.length > 0)).toBe(true);
        }),
        runs,
      );
    });

    it('never combines two categories marked never together', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const ids: string[] = generated(seed, difficulty).level.categories.map(
            (category) => category.id,
          );

          expect(ids.includes('fruits') && ids.includes('desserts')).toBe(false);
        }),
        runs,
      );
    });
  });
});
