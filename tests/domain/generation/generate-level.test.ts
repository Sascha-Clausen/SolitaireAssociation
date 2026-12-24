import fc from 'fast-check';
import {
  CUSTOM_SETTING_RANGES,
  customConfig,
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  tableauLayout,
  tableauSize,
} from '@/domain/generation/difficulty-config';
import {
  ATTEMPTS_PER_SEED,
  findOutOfBand,
  generateLevel,
  measureLevel,
  type AttemptReport,
  type GenerateLevelOptions,
  type LevelMeasurements,
} from '@/domain/generation/generate-level';
import { replaySolution } from '@/domain/generation/replay-solution';
import { validateWordBank } from '@/domain/generation/word-bank';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import { createEngineFixture, engineSolution } from '@tests/support/fixtures/engine';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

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
  it('counts the locks of a level', () => {
    const { level } = createEngineFixture();
    const locked = {
      ...level,
      locks: [
        { cardId: level.tableau[0][1], color: 'red' as const, keyCardIds: [level.tableau[1][0]] },
      ],
    };

    expect(measureLevel(level, engineSolution()).locks).toBe(0);
    expect(measureLevel(locked, engineSolution()).locks).toBe(1);
  });

  it('measures the knobs of a level and its solution', () => {
    const { level } = createEngineFixture();

    expect(measureLevel(level, engineSolution())).toEqual({
      columns: 4,
      faceDownPerColumn: [1, 1, 1, 1],
      faceUpPerColumn: [1, 1, 1, 1],
      drawPile: 1,
      recycles: 0,
      draws: 1,
      locks: 0,
      // Of the 4 adjacent pairs, only Cat under Red mixes categories.
      mixing: 0.25,
      solutionLength: 11,
      // 3 categories × (1 activation + 2 assignments) + 1 draw.
      lowerBound: 10,
      extraMoves: 1,
    });
  });

  it('counts the face-down and face-up cards of each column', () => {
    const { level } = createEngineFixture();
    const [bottom] = level.tableau[0];
    const cards = level.cards.map((card) =>
      card.id === bottom ? { ...card, faceUp: true } : card,
    );

    expect(measureLevel({ ...level, cards }, engineSolution())).toMatchObject({
      faceDownPerColumn: [0, 1, 1, 1],
      faceUpPerColumn: [2, 1, 1, 1],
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
    columns: 4,
    faceDownPerColumn: [2, 3, 4, 5],
    faceUpPerColumn: [1, 1, 1, 1],
    drawPile: 50,
    recycles: 0,
    draws: 50,
    locks: 0,
    mixing: 0.45,
    solutionLength: 20,
    lowerBound: 20,
    extraMoves: 0,
  };

  it('names the locks knob when the lock count is outside the band', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, locks: { min: 1, max: 2 } };

    expect(findOutOfBand(inBand, config)).toEqual(['locks']);
    expect(findOutOfBand({ ...inBand, locks: 2 }, config)).toEqual([]);
    expect(findOutOfBand({ ...inBand, locks: 3 }, config)).toEqual(['locks']);
  });

  it('accepts measurements inside every band', () => {
    expect(findOutOfBand(inBand, DIFFICULTY_CONFIG.easy)).toEqual([]);
  });

  it('accepts mixing at the edges of its band', () => {
    expect(findOutOfBand({ ...inBand, mixing: 0.3 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
    expect(findOutOfBand({ ...inBand, mixing: 0.6 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
  });

  it('names every knob outside its band', () => {
    expect(
      findOutOfBand(
        {
          ...inBand,
          columns: 5,
          faceDownPerColumn: [2, 3, 4, 5, 6],
          faceUpPerColumn: [1, 1, 1, 1, 1],
          drawPile: 1,
          recycles: 2,
          mixing: 0.61,
          extraMoves: 3,
        },
        { ...DIFFICULTY_CONFIG.easy, minSolutionLength: 21 },
      ),
    ).toEqual([
      'columns',
      'layout',
      'drawPile',
      'recycles',
      'mixing',
      'extraMoves',
      'solutionLength',
    ]);
  });

  it('rejects a draw pile below its band', () => {
    expect(findOutOfBand({ ...inBand, drawPile: 39 }, DIFFICULTY_CONFIG.easy)).toEqual([
      'drawPile',
    ]);
  });

  it('accepts a draw pile at the bottom of its band', () => {
    expect(findOutOfBand({ ...inBand, drawPile: 40 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
  });

  it('rejects a face-down count that is not the staircase', () => {
    expect(
      findOutOfBand({ ...inBand, faceDownPerColumn: [2, 3, 4, 4] }, DIFFICULTY_CONFIG.easy),
    ).toEqual(['layout']);
  });

  it('rejects a column with two face-up cards', () => {
    expect(
      findOutOfBand({ ...inBand, faceUpPerColumn: [1, 2, 1, 1] }, DIFFICULTY_CONFIG.easy),
    ).toEqual(['layout']);
  });

  it('rejects an empty column', () => {
    expect(
      findOutOfBand(
        { ...inBand, faceDownPerColumn: [2, 3, 4, 0], faceUpPerColumn: [1, 1, 1, 0] },
        DIFFICULTY_CONFIG.easy,
      ),
    ).toEqual(['layout']);
  });

  it('rejects a solution shorter than minSolutionLength, naming solutionLength', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, minSolutionLength: 21 };

    expect(findOutOfBand(inBand, config)).toEqual(['solutionLength']);
  });

  it('accepts a solution exactly at minSolutionLength', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, minSolutionLength: 20 };

    expect(findOutOfBand(inBand, config)).toEqual([]);
  });

  it('never rejects on solution length when minSolutionLength is 0', () => {
    expect(findOutOfBand({ ...inBand, solutionLength: 0 }, DIFFICULTY_CONFIG.easy)).toEqual([]);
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
      const required = level.categories.map((category) => category.requiredCount);

      const target = tableauSize(config) + config.drawPile.min;

      expect(level.foundationSlots).toBe(3);
      expect(required.every((count) => count >= 3 && count <= 9)).toBe(true);
      expect(level.cards).toHaveLength(required.reduce((total, count) => total + count + 1, 0));
      // Categories are added until the cards reach the target, and no further.
      expect(level.cards.length).toBeGreaterThanOrEqual(target);
      expect(level.cards.length - (required[required.length - 1] + 1)).toBeLessThan(target);
    }
  });

  it('gives categories different word counts', () => {
    const counts = new Set(
      [7, 11, 13].flatMap((seed) =>
        generated(seed, 'hard').level.categories.map((category) => category.requiredCount),
      ),
    );

    expect(counts.size).toBeGreaterThan(1);
  });

  it('deals the cards left over after the tableau to the draw pile', () => {
    for (const difficulty of DIFFICULTIES) {
      for (const seed of [7, 11]) {
        const { level } = generated(seed, difficulty);

        expect(level.drawPile).toHaveLength(
          level.cards.length - tableauSize(DIFFICULTY_CONFIG[difficulty]),
        );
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

  it('rejects a level whose witness solution is shorter than minSolutionLength', () => {
    const solutionLength = generated(3, 'easy').solution.length;
    const config = { ...DIFFICULTY_CONFIG.easy, minSolutionLength: 1000 };

    expect(solutionLength).toBeLessThan(1000);
    expect(generateLevel(3, 'easy', TEST_WORD_BANK, { config })).toEqual({
      ok: false,
      reason: 'KNOBS_OUT_OF_BAND',
      knobs: ['solutionLength'],
    });
  });

  it('needs a config to build a custom level, since no preset holds its values', () => {
    expect(() => generateLevel(7, 'custom', TEST_WORD_BANK)).toThrow('options.config');
  });

  it('builds a custom level from its config, named Custom with the ID gen-custom-<seed>', () => {
    const result = generateLevel(1, 'custom', TEST_WORD_BANK, {
      config: customConfig(DEFAULT_CUSTOM_SETTINGS),
    });
    if (!result.ok) throw new Error(result.reason);

    expect(result.level.id).toBe('gen-custom-1');
    expect(result.level.name).toBe('Custom');
  });

  it('builds or fails for any valid custom settings, never throws, and keeps every band', () => {
    const setting = (key: CustomSettingKey) => {
      const { min, max, step } = CUSTOM_SETTING_RANGES[key];
      return fc.integer({ min: 0, max: (max - min) / step }).map((index) => min + index * step);
    };
    const settings = fc.record(
      Object.fromEntries(
        (Object.keys(CUSTOM_SETTING_RANGES) as CustomSettingKey[]).map((key) => [
          key,
          setting(key),
        ]),
      ) as Record<CustomSettingKey, fc.Arbitrary<number>>,
    ) as fc.Arbitrary<CustomSettings>;
    const corner = (override: Partial<CustomSettings>) => ({
      ...DEFAULT_CUSTOM_SETTINGS,
      ...override,
    });

    fc.assert(
      fc.property(settings, fc.integer({ min: 0, max: 2 ** 32 - 1 }), (custom, seed) => {
        const config = customConfig(custom);
        const result = generateLevel(seed, 'custom', TEST_WORD_BANK, { config });
        if (!result.ok) return;

        const { level, solution } = result;
        expect(validateLevelDefinition(level).ok).toBe(true);
        expect(level.foundationSlots).toBe(custom.foundationSlots);
        expect(solution.length).toBeGreaterThanOrEqual(custom.minSolutionLength);
        expect(findOutOfBand(measureLevel(level, solution), config)).toEqual([]);
        const replay = replaySolution(level, solution);
        expect(replay.ok && replay.movesUsed).toBeLessThanOrEqual(level.moves);
      }),
      {
        numRuns: SEEDS_PER_DIFFICULTY,
        examples: [
          [corner({ drawPileMin: 5, recycles: 4 }), 1],
          [corner({ foundationSlots: 1, columns: 8, firstColumnFaceDown: 6 }), 2],
          [corner({ firstColumnFaceDown: 0, columns: 3, drawPileMin: 120 }), 3],
          [corner({ mixing: 100, mixingTolerance: 0, slack: 0, drawChance: 100 }), 4],
          [corner({ mixing: 0, drawChance: 0, minSolutionLength: 400 }), 5],
        ],
      },
    );
  });

  it('can take a tuned config in place of the difficulty’s', () => {
    const config = { ...DIFFICULTY_CONFIG.easy, name: 'Tuned', slack: 1 };
    const result = generateLevel(3, 'easy', TEST_WORD_BANK, { config });
    if (!result.ok) throw new Error(result.reason);

    expect(result.level.name).toBe('Tuned');
    expect(result.level.moves).toBe(result.solution.length * 2);
  });

  describe('onAttempt', () => {
    function reportsFor(
      seed: number,
      difficulty: (typeof DIFFICULTIES)[number],
      options: GenerateLevelOptions = {},
    ) {
      const reports: AttemptReport[] = [];
      const result = generateLevel(seed, difficulty, TEST_WORD_BANK, {
        ...options,
        onAttempt: (report) => reports.push(report),
      });

      return { result, reports };
    }

    it('reports every attempt in order, the rejected ones with their missed knobs', () => {
      let found: ReturnType<typeof reportsFor> | undefined;
      for (const difficulty of DIFFICULTIES) {
        for (let seed = 1; seed <= 500 && found === undefined; seed += 1) {
          const run = reportsFor(seed, difficulty);
          if (run.result.ok && run.reports.length > 1) {
            found = run;
          }
        }
      }

      // Some accepted seed in 1..500 needs more than one attempt.
      expect(found).toBeDefined();
      const { result, reports } = found as ReturnType<typeof reportsFor>;
      if (!result.ok) throw new Error(result.reason);

      expect(reports.map((report) => report.attempt)).toEqual(reports.map((_, index) => index + 1));
      expect(reports.slice(0, -1).every((report) => report.missed.length > 0)).toBe(true);
      expect(reports[reports.length - 1].missed).toEqual([]);
      expect(reports[reports.length - 1].measurements).toEqual(
        measureLevel(result.level, result.solution),
      );
    });

    it('never changes the result', () => {
      for (const difficulty of DIFFICULTIES) {
        for (const seed of [1, 7, 42, 2847193]) {
          expect(reportsFor(seed, difficulty).result).toEqual(
            generateLevel(seed, difficulty, TEST_WORD_BANK),
          );
        }
      }
    });

    it('reports all attempts of a failed seed, the last naming the result’s knobs', () => {
      const config = { ...DIFFICULTY_CONFIG.easy, mixingTolerance: -1 };
      const { result, reports } = reportsFor(3, 'easy', { config });
      if (result.ok || result.reason !== 'KNOBS_OUT_OF_BAND') {
        throw new Error('Expected KNOBS_OUT_OF_BAND');
      }

      expect(reports).toHaveLength(ATTEMPTS_PER_SEED);
      expect(reports.every((report) => report.missed.length > 0)).toBe(true);
      expect(reports[reports.length - 1].missed).toEqual(result.knobs);
    });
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

    it('deals the fixed staircase: face-down cards under one face-up card on top of each column', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level } = generated(seed, difficulty);
          const layout = tableauLayout(config);
          const faceUp = new Map(level.cards.map((card) => [card.id, card.faceUp]));
          const faceDownIn = (column: (typeof level.tableau)[number]) =>
            column.filter((cardId) => !faceUp.get(cardId)).length;

          expect(level.tableau.map((column) => faceDownIn(column))).toEqual(layout);
          expect(level.tableau.map((column) => column.length - faceDownIn(column))).toEqual(
            layout.map(() => 1),
          );
          expect(level.tableau.every((column) => faceUp.get(column[column.length - 1]))).toBe(true);
        }),
        runs,
      );
    });

    it('fills the tableau exactly and deals the rest to the draw pile', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level } = generated(seed, difficulty);
          const tableauCards = level.tableau.reduce((total, column) => total + column.length, 0);

          expect(level.drawPile).toHaveLength(level.cards.length - tableauSize(config));
          expect(level.drawPile.length).toBeGreaterThanOrEqual(config.drawPile.min);
          expect(tableauCards).toBe(tableauSize(config));
        }),
        runs,
      );
    });

    it('uses no extra moves: the witness solution is exactly the lower bound', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const { level, solution } = generated(seed, difficulty);

          expect(measureLevel(level, solution).extraMoves).toBe(0);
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
