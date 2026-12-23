import { CustomGenerationTimedOutError, NewGameCancelledError } from '@/application/errors';
import { createGameSession } from '@/application/game-session';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { SeedSource } from '@/application/ports/seed-source';
import { createCustomGame, CUSTOM_TIME_LIMIT_MS } from '@/application/use-cases/create-custom-game';
import type { SelectionSettings } from '@/application/use-cases/select-level';
import {
  customConfig,
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { GENERATOR_VERSION } from '@/domain/generation/difficulty-config';
import { ATTEMPTS_PER_SEED, generateLevel, measureLevel } from '@/domain/generation/generate-level';
import { selectMostInterestingLevel } from '@/domain/generation/level-selection';
import { BRANCH_LIMIT, CANDIDATE_LIMIT } from '@/domain/generation/selection-config';
import { solveLevel } from '@/domain/generation/solver';
import type { WordBank } from '@/domain/generation/word-bank';
import { initializeGameState } from '@/domain/services/game-initializer';
import { freshSave, HUB_WORD_BANK } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  FakeGenerationClock,
  InMemoryCustomSettingsRepository,
  InMemoryGameRepository,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

function customLevel(seed: number, settings: CustomSettings) {
  const result = generateLevel(seed, 'custom', TEST_WORD_BANK, { config: customConfig(settings) });
  if (!result.ok) {
    throw new Error(`Seed ${seed} makes no Custom level: ${result.reason}`);
  }

  return result.level;
}

/** The first `count` seeds from 1 whose Custom level from `settings` and `bank` has this outcome. */
function seedsWith(
  outcome: 'ok' | 'NO_COMPATIBLE_CATEGORIES',
  settings: CustomSettings,
  bank: WordBank,
  count: number,
): number[] {
  const seeds: number[] = [];
  for (let seed = 1; seed <= 10_000 && seeds.length < count; seed += 1) {
    const result = generateLevel(seed, 'custom', bank, { config: customConfig(settings) });
    if ((result.ok ? 'ok' : result.reason) === outcome) {
      seeds.push(seed);
    }
  }
  if (seeds.length < count) {
    throw new Error(`Found only ${seeds.length} of ${count} seeds with outcome ${outcome}.`);
  }

  return seeds;
}

/** Draws each seed in turn. Running out is an error, so a search that never stops fails fast. */
function seedSourceOf(seeds: readonly number[]) {
  let next = 0;
  return jest.fn(() => {
    const seed = seeds[next];
    if (seed === undefined) {
      throw new Error('The test ran out of seeds.');
    }
    next += 1;
    return seed;
  });
}

/** Settings whose deck of 204 cards is larger than `TEST_WORD_BANK` can fill, so no seed makes a level. */
const UNFILLABLE: CustomSettings = {
  ...DEFAULT_CUSTOM_SETTINGS,
  columns: 8,
  firstColumnFaceDown: 6,
  drawPileMin: 120,
};

/** The first seed from 1 whose Custom level, made with nothing avoided, reuses one of `avoid`. */
function firstSeedReusing(avoid: readonly string[]): number {
  for (let seed = 1; seed <= 10_000; seed += 1) {
    const result = generateLevel(seed, 'custom', TEST_WORD_BANK, {
      config: customConfig(DEFAULT_CUSTOM_SETTINGS),
    });
    if (result.ok && result.level.categories.some((category) => avoid.includes(category.id))) {
      return seed;
    }
  }

  throw new Error('No seed from 1 to 10000 reuses the given categories.');
}

type SetUpOptions = {
  readonly saved?: GameSaveV2 | null;
  readonly wordBank?: WordBank;
  readonly seedSource: SeedSource;
  readonly clock?: FakeGenerationClock;
  readonly customSettings?: InMemoryCustomSettingsRepository;
  readonly selection?: SelectionSettings;
};

/** One candidate and one branch: the first level made is saved, as before selection. */
const ONE: SelectionSettings = { candidates: 1, branches: 1 };

function setUp(options: SetUpOptions) {
  const games = new InMemoryGameRepository(options.saved ?? null);
  const customSettings = options.customSettings ?? new InMemoryCustomSettingsRepository();
  const wordBank = new InMemoryWordBankRepository(options.wordBank ?? TEST_WORD_BANK);
  const clock = options.clock ?? new FakeGenerationClock();
  const logger = new RecordingLogger();
  const dependencies = {
    games,
    wordBank,
    seedSource: options.seedSource,
    customSettings,
    clock,
    logger,
    selection: options.selection ?? ONE,
  };

  return { dependencies, games, customSettings, clock, logger, wordBank };
}

describe('createCustomGame', () => {
  const [seed] = seedsWith('ok', DEFAULT_CUSTOM_SETTINGS, TEST_WORD_BANK, 1);

  it('saves a fresh Custom game from the first seed that makes a level, and returns its ID', async () => {
    const seedSource = jest.fn(() => seed);
    const { dependencies, games } = setUp({ seedSource });

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    const level = customLevel(seed, DEFAULT_CUSTOM_SETTINGS);
    expect(result).toEqual({ levelId: `gen-custom-${seed}` });
    expect(seedSource).toHaveBeenCalledTimes(1);
    expect(games.saveCount).toBe(1);
    expect(games.saved).toEqual({
      level,
      generation: { seed, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
      state: initializeGameState(level),
    });
  });

  it('tries the next seed after one that makes no level, yielding to the UI after each failed seed', async () => {
    const [failing1, failing2] = seedsWith(
      'NO_COMPATIBLE_CATEGORIES',
      DEFAULT_CUSTOM_SETTINGS,
      HUB_WORD_BANK,
      2,
    );
    const [good] = seedsWith('ok', DEFAULT_CUSTOM_SETTINGS, HUB_WORD_BANK, 1);
    const seedSource = seedSourceOf([failing1, failing2, good]);
    const clock = new FakeGenerationClock();
    const { dependencies, games } = setUp({ wordBank: HUB_WORD_BANK, seedSource, clock });

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({ levelId: `gen-custom-${good}` });
    expect(seedSource).toHaveBeenCalledTimes(3);
    expect(clock.yields).toBe(2);
    expect(games.saved?.generation?.seed).toBe(good);
  });

  it('gives up once 5000 ms have passed with no level, and leaves the game save as it was', async () => {
    const previous = freshSave(7, 'easy');
    const seedSource = seedSourceOf(Array.from({ length: 50 }, (_, index) => index + 1));
    // Each yield moves the clock 1250 ms, from a start that is not 0. The fifth failed seed ends
    // exactly 5000 ms after the start, so the search stops there without a fifth yield.
    const clock = new FakeGenerationClock(1250);
    clock.time = 5000;
    const { dependencies, games } = setUp({ saved: previous, seedSource, clock });

    const error: unknown = await createCustomGame(dependencies, UNFILLABLE).catch(
      (caught: unknown) => caught,
    );

    expect(CUSTOM_TIME_LIMIT_MS).toBe(5000);
    expect(error).toBeInstanceOf(CustomGenerationTimedOutError);
    expect(error).toMatchObject({ name: 'CustomGenerationTimedOutError', attempts: 5 });
    expect(seedSource).toHaveBeenCalledTimes(5);
    expect(clock.yields).toBe(4);
    expect(games.saveCount).toBe(0);
    expect(games.saved).toBe(previous);
  });

  it('takes the time limit as a dependency and reports it in the timeout', async () => {
    const seedSource = seedSourceOf(Array.from({ length: 50 }, (_, index) => index + 1));
    // Each yield moves the clock 1000 ms, so a 2000 ms limit is up after the third seed.
    const clock = new FakeGenerationClock(1000);
    const { dependencies } = setUp({ seedSource, clock });

    const error: unknown = await createCustomGame(
      { ...dependencies, timeLimitMs: 2000 },
      UNFILLABLE,
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(CustomGenerationTimedOutError);
    expect(error).toMatchObject({ attempts: 3, timeLimitMs: 2000 });
    expect(seedSource).toHaveBeenCalledTimes(3);
  });

  it('reports the default time limit in the timeout', async () => {
    const seedSource = seedSourceOf(Array.from({ length: 50 }, (_, index) => index + 1));
    const { dependencies } = setUp({ seedSource, clock: new FakeGenerationClock(2500) });

    const error: unknown = await createCustomGame(dependencies, UNFILLABLE).catch(
      (caught: unknown) => caught,
    );

    expect(error).toMatchObject({ timeLimitMs: CUSTOM_TIME_LIMIT_MS });
  });

  it('names categories as the most-missed check when no seed can fill the deck', async () => {
    const seedSource = seedSourceOf(Array.from({ length: 50 }, (_, index) => index + 1));
    const clock = new FakeGenerationClock(500);
    const { dependencies } = setUp({ seedSource, clock });

    const error: unknown = await createCustomGame(dependencies, UNFILLABLE).catch(
      (caught: unknown) => caught,
    );

    expect(error).toMatchObject({
      attempts: seedSource.mock.calls.length,
      mostMissed: { check: 'categories', missed: seedSource.mock.calls.length },
    });
  });

  it('names the knob that the most attempts missed, and how many attempts missed it', async () => {
    // No preset solution is near 400 moves, so every construction attempt misses this knob.
    const longSolutions: CustomSettings = { ...DEFAULT_CUSTOM_SETTINGS, minSolutionLength: 400 };
    const seedSource = seedSourceOf(Array.from({ length: 200 }, (_, index) => index + 1));
    const clock = new FakeGenerationClock(500);
    const { dependencies } = setUp({ seedSource, clock });

    const error: unknown = await createCustomGame(dependencies, longSolutions).catch(
      (caught: unknown) => caught,
    );

    const attempts = ATTEMPTS_PER_SEED * seedSource.mock.calls.length;
    expect(error).toMatchObject({
      attempts,
      mostMissed: { check: 'solutionLength', missed: attempts },
    });
  });

  it('breaks a tie between two checks in favour of the one that comes first', async () => {
    // No mixing at all, and no solution near 400 moves: every attempt misses both checks.
    const tied: CustomSettings = {
      ...DEFAULT_CUSTOM_SETTINGS,
      mixing: 0,
      mixingTolerance: 0,
      minSolutionLength: 400,
    };
    const seedSource = seedSourceOf(Array.from({ length: 200 }, (_, index) => index + 1));
    const clock = new FakeGenerationClock(500);
    const { dependencies } = setUp({ seedSource, clock });

    const error: unknown = await createCustomGame(dependencies, tied).catch(
      (caught: unknown) => caught,
    );

    const attempts = ATTEMPTS_PER_SEED * seedSource.mock.calls.length;
    expect(error).toMatchObject({ attempts, mostMissed: { check: 'mixing', missed: attempts } });
  });

  it('leaves out the categories of the saved level where the bank allows', async () => {
    const previous = freshSave(7, 'easy');
    const avoid = previous.level.categories.map((category) => category.id);
    const seed = firstSeedReusing(avoid);
    const { dependencies, games } = setUp({ saved: previous, seedSource: () => seed });

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    const expected = generateLevel(seed, 'custom', TEST_WORD_BANK, {
      avoid,
      config: customConfig(DEFAULT_CUSTOM_SETTINGS),
    });
    if (!expected.ok) {
      throw new Error(expected.reason);
    }
    expect(result).toEqual({ levelId: `gen-custom-${seed}` });
    expect(games.saved).toEqual({
      level: expected.level,
      generation: { seed, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
      state: initializeGameState(expected.level),
    });
  });

  it('avoids nothing when the save cannot be read, and lists the failure, which it logs', async () => {
    const previous = freshSave(7, 'easy');
    const seed = firstSeedReusing(previous.level.categories.map((category) => category.id));
    const { dependencies, games, logger } = setUp({ saved: previous, seedSource: () => seed });
    const error = new Error('storage read failed');
    games.failLoad = error;

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({
      levelId: `gen-custom-${seed}`,
    });
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('saves the settings before it draws the first seed', async () => {
    const customSettings = new InMemoryCustomSettingsRepository();
    const savedBeforeSeed: unknown[] = [];
    const seedSource = jest.fn(() => {
      savedBeforeSeed.push(customSettings.saved);
      return seed;
    });
    const { dependencies } = setUp({ seedSource, customSettings });

    await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    expect(savedBeforeSeed).toEqual([DEFAULT_CUSTOM_SETTINGS]);
    expect(customSettings.saveCount).toBe(1);
  });

  it('lists a failed settings save, which it logs, and still generates and saves the game', async () => {
    const customSettings = new InMemoryCustomSettingsRepository();
    const error = new Error('storage write failed');
    customSettings.failSave = error;
    const { dependencies, games, logger } = setUp({ seedSource: () => seed, customSettings });

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({
      levelId: `gen-custom-${seed}`,
    });
    expect(games.saveCount).toBe(1);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('lists a failed game save and still returns the level ID', async () => {
    const { dependencies, games, logger } = setUp({ seedSource: () => seed });
    const error = new Error('storage write failed');
    games.failSave = error;

    const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({
      levelId: `gen-custom-${seed}`,
    });
    expect(logger.warnings).toHaveLength(1);
  });

  it('saves a Custom game that a new session loads back as it was saved', async () => {
    const { dependencies, games, wordBank } = setUp({ seedSource: () => seed });
    const { levelId } = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);
    const session = createGameSession({
      games,
      wordBank,
    });

    const loaded = await session.load(levelId);

    expect(loaded.restored).toBe(true);
    expect(loaded.level).toEqual(games.saved?.level);
    expect(loaded.state).toEqual(games.saved?.state);
  });
  describe('choosing among candidates', () => {
    const goodSeeds = seedsWith('ok', DEFAULT_CUSTOM_SETTINGS, TEST_WORD_BANK, CANDIDATE_LIMIT);

    /** The seed that selection picks among these seeds' Custom levels, scored as the app does. */
    function expectedWinner(seeds: readonly number[], branches: number | readonly number[]) {
      const candidates = seeds.map((candidateSeed, index) => {
        const generated = generateLevel(candidateSeed, 'custom', TEST_WORD_BANK, {
          config: customConfig(DEFAULT_CUSTOM_SETTINGS),
        });
        if (!generated.ok) throw new Error(generated.reason);
        return {
          seed: candidateSeed,
          lowerBound: measureLevel(generated.level, generated.solution).lowerBound,
          solver: solveLevel(generated.level, {
            seed: candidateSeed,
            maxBranches: typeof branches === 'number' ? branches : branches[index],
          }),
        };
      });
      return selectMostInterestingLevel(candidates).best.seed;
    }

    it('solves CANDIDATE_LIMIT levels within the time limit and saves the most interesting', async () => {
      const seedSource = seedSourceOf(goodSeeds);
      const clock = new FakeGenerationClock();
      const { dependencies, games } = setUp({ seedSource, clock, selection: {} });

      const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

      const winner = expectedWinner(goodSeeds, BRANCH_LIMIT);
      expect(seedSource).toHaveBeenCalledTimes(CANDIDATE_LIMIT);
      expect(clock.yields).toBe(CANDIDATE_LIMIT - 1);
      expect(result).toEqual({ levelId: `gen-custom-${winner}` });
      expect(games.saved?.level).toEqual(customLevel(winner, DEFAULT_CUSTOM_SETTINGS));
    });

    it('keeps the best level found so far when the time runs out', async () => {
      const seedSource = seedSourceOf(goodSeeds);
      // Each yield moves the clock 2500 ms. The time is up while the third level is solved, so
      // it gets one branch, and the search ends after it.
      const clock = new FakeGenerationClock(2500);
      const { dependencies, games } = setUp({
        seedSource,
        clock,
        selection: { candidates: 10, branches: 2 },
      });

      const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

      const winner = expectedWinner(goodSeeds.slice(0, 3), [2, 2, 1]);
      expect(seedSource).toHaveBeenCalledTimes(3);
      expect(result.levelId).toBe(`gen-custom-${winner}`);
      expect(games.saved?.generation?.seed).toBe(winner);
    });

    it('asks the clock between solver branches and stops solving once the time is up', async () => {
      const [only] = goodSeeds;
      const clock = new FakeGenerationClock();
      clock.time = 100;
      // Time jumps past the limit as soon as the solver asks after its first branch.
      const now = jest.spyOn(clock, 'now');
      now.mockReturnValueOnce(100).mockReturnValue(100 + CUSTOM_TIME_LIMIT_MS);
      const { dependencies, games } = setUp({
        seedSource: seedSourceOf([only]),
        clock,
        selection: { candidates: 5, branches: 10 },
      });

      const result = await createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS);

      expect(result.levelId).toBe(`gen-custom-${only}`);
      expect(games.saveCount).toBe(1);
      expect(now.mock.calls.length).toBeGreaterThanOrEqual(2);
    });
  });
});

describe('createCustomGame, cancelled', () => {
  function setup() {
    const games = new InMemoryGameRepository();
    const seedSource = jest.fn(() => 1);
    let cancelled = false;
    const control = { isCancelled: () => cancelled, onSaving: jest.fn() };
    const dependencies = {
      customSettings: new InMemoryCustomSettingsRepository(),
      games,
      wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
      seedSource,
      clock: new FakeGenerationClock(),
      selection: { candidates: 3, branches: 1 },
    };
    return {
      games,
      seedSource,
      control,
      dependencies,
      cancel: () => {
        cancelled = true;
      },
    };
  }

  it('stops at the next yield and saves no game', async () => {
    const { games, seedSource, control, dependencies, cancel } = setup();
    dependencies.clock.yield = async () => cancel();

    await expect(createCustomGame(dependencies, DEFAULT_CUSTOM_SETTINGS, control)).rejects.toThrow(
      NewGameCancelledError,
    );

    expect(seedSource).toHaveBeenCalledTimes(1);
    expect(games.saveCount).toBe(0);
  });

  it('saves nothing when cancelled after the last seed, and reports the save otherwise', async () => {
    const late = setup();
    late.dependencies.selection = { candidates: 1, branches: 1 };
    late.dependencies.seedSource.mockImplementation(() => {
      late.cancel();
      return 1;
    });
    await expect(
      createCustomGame(late.dependencies, DEFAULT_CUSTOM_SETTINGS, late.control),
    ).rejects.toThrow(NewGameCancelledError);
    expect(late.games.saveCount).toBe(0);

    const saved = setup();
    await createCustomGame(saved.dependencies, DEFAULT_CUSTOM_SETTINGS, saved.control);
    expect(saved.control.onSaving).toHaveBeenCalledTimes(1);
    expect(saved.games.saveCount).toBe(1);
  });
});
