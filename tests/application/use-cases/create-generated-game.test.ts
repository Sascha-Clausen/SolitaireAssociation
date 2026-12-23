import { LevelGenerationFailedError, NewGameCancelledError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import {
  createGeneratedGame,
  QUICK_PLAY_TIME_LIMIT_MS,
  SEEDS_PER_REQUEST,
} from '@/application/use-cases/create-generated-game';
import { GENERATOR_VERSION } from '@/domain/generation/difficulty-config';
import { measureLevel } from '@/domain/generation/generate-level';
import { selectMostInterestingLevel } from '@/domain/generation/level-selection';
import { BRANCH_LIMIT, CANDIDATE_LIMIT } from '@/domain/generation/selection-config';
import { solveLevel } from '@/domain/generation/solver';
import { generateLevel } from '@/domain/generation/generate-level';
import { validateWordBank } from '@/domain/generation/word-bank';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { freshSave, HUB_WORD_BANK, hubBankSeeds } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  FakeGenerationClock,
  InMemoryGameRepository,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

/** One candidate and one branch: the first level made is saved, as before selection. */
const ONE = { candidates: 1, branches: 1 } as const;

const categoryIds = (level: LevelDefinition) => level.categories.map((category) => category.id);

/**
 * The first `count` seeds whose easy level, made avoiding nothing, reuses some of `avoid` or
 * none of it.
 */
function easySeeds(avoid: readonly string[], kind: 'reusing' | 'avoiding', count: number) {
  const seeds: number[] = [];
  for (let seed = 0; seed < 10_000 && seeds.length < count; seed += 1) {
    const result = generateLevel(seed, 'easy', TEST_WORD_BANK);
    const reuses = result.ok && categoryIds(result.level).some((id) => avoid.includes(id));
    if (result.ok && reuses === (kind === 'reusing')) {
      seeds.push(seed);
    }
  }
  if (seeds.length < count) {
    throw new Error(`Found only ${seeds.length} of ${count} ${kind} seeds for ${avoid.join(', ')}`);
  }

  return seeds;
}

/** A seed source that draws each of `first` in turn, then `rest` on every later draw. */
function seedSourceOf(first: readonly number[], rest: number) {
  const seedSource = jest.fn(() => rest);
  first.forEach((seed) => seedSource.mockReturnValueOnce(seed));

  return seedSource;
}

describe('createGeneratedGame', () => {
  it.each([
    { difficulty: 'easy', drawn: 7, seed: 7 },
    { difficulty: 'medium', drawn: 11 + 2 ** 32, seed: 11 },
    { difficulty: 'hard', drawn: 7 - 2 ** 32, seed: 7 },
  ] as const)(
    'saves a fresh $difficulty game from the first seed, read as unsigned 32-bit ($drawn)',
    async ({ difficulty, drawn, seed }) => {
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = jest.fn(() => drawn);

      const result = await createGeneratedGame(
        { games, wordBank, seedSource, clock: new FakeGenerationClock(), selection: ONE },
        difficulty,
      );

      expect(result).toEqual({ levelId: `gen-${difficulty}-${seed}` });
      expect(seedSource).toHaveBeenCalledTimes(1);
      expect(games.saveCount).toBe(1);
      expect(games.saved).toEqual(freshSave(seed, difficulty));
    },
  );

  const generated = freshSave(7, 'easy');

  it.each<{ previousGame: string; previous: GameSaveV2 }>([
    { previousGame: 'a generated game in progress', previous: generated },
    {
      previousGame: 'a completed generated game',
      previous: {
        ...generated,
        state: { ...generated.state, status: GAME_STATUS.LEVEL_COMPLETED },
      },
    },
  ])(
    'leaves out the categories of the saved level, from the first seed: $previousGame',
    async ({ previous }) => {
      const avoid = categoryIds(previous.level);
      // Made avoiding nothing, this seed's level would reuse a saved category.
      const [seed] = easySeeds(avoid, 'reusing', 1);
      const games = new InMemoryGameRepository(previous);
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = jest.fn(() => seed);

      const result = await createGeneratedGame(
        { games, wordBank, seedSource, clock: new FakeGenerationClock(), selection: ONE },
        'easy',
      );

      const expected = generateLevel(seed, 'easy', TEST_WORD_BANK, { avoid });
      if (!expected.ok) throw new Error(expected.reason);
      expect(result).toEqual({ levelId: `gen-easy-${seed}` });
      expect(seedSource).toHaveBeenCalledTimes(1);
      expect(categoryIds(games.saved?.level ?? expected.level)).toEqual(
        expect.not.arrayContaining(avoid),
      );
      expect(games.saved).toEqual({
        level: expected.level,
        generation: { seed, difficulty: 'easy', generatorVersion: GENERATOR_VERSION },
        state: initializeGameState(expected.level),
      });
    },
  );

  it('avoids nothing when the save cannot be read, and reports and logs the failure', async () => {
    const previous = freshSave(7, 'easy');
    const [seed] = easySeeds(categoryIds(previous.level), 'reusing', 1);
    const games = new InMemoryGameRepository(previous);
    const error = new Error('storage read failed');
    games.failLoad = error;
    const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
    const logger = new RecordingLogger();
    const seedSource = jest.fn(() => seed);

    const result = await createGeneratedGame(
      { games, wordBank, seedSource, logger, clock: new FakeGenerationClock(), selection: ONE },
      'easy',
    );

    expect(result).toEqual({
      levelId: `gen-easy-${seed}`,
    });
    expect(seedSource).toHaveBeenCalledTimes(1);
    expect(games.saved).toEqual(freshSave(seed, 'easy'));
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('still returns the new level ID when the save cannot be written', async () => {
    const games = new InMemoryGameRepository();
    const error = new Error('storage write failed');
    games.failSave = error;
    const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
    const logger = new RecordingLogger();

    const result = await createGeneratedGame(
      {
        games,
        wordBank,
        seedSource: () => 7,
        logger,
        clock: new FakeGenerationClock(),
        selection: ONE,
      },
      'easy',
    );

    expect(result).toEqual({
      levelId: 'gen-easy-7',
    });
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('draws a new seed after each failing one, up to the 50th draw', async () => {
    expect(validateWordBank(HUB_WORD_BANK).ok).toBe(true);
    const failing = hubBankSeeds('NO_COMPATIBLE_CATEGORIES', 49);
    const [good] = hubBankSeeds('ok', 1);
    const games = new InMemoryGameRepository();
    const wordBank = new InMemoryWordBankRepository(HUB_WORD_BANK);
    const seedSource = seedSourceOf(failing, good);

    const result = await createGeneratedGame(
      { games, wordBank, seedSource, clock: new FakeGenerationClock(), selection: ONE },
      'easy',
    );

    expect(result).toEqual({ levelId: `gen-easy-${good}` });
    expect(seedSource).toHaveBeenCalledTimes(50);
    expect(games.saveCount).toBe(1);
    expect(games.saved?.level.id).toBe(`gen-easy-${good}`);
  });

  it('throws and leaves the save alone when all 50 seeds fail', async () => {
    const failing = hubBankSeeds('NO_COMPATIBLE_CATEGORIES', 50);
    const [good] = hubBankSeeds('ok', 1);
    const previous = freshSave(7, 'easy');
    const games = new InMemoryGameRepository(previous);
    const wordBank = new InMemoryWordBankRepository(HUB_WORD_BANK);
    // A 51st draw would succeed, so drawing too often cannot loop for ever.
    const seedSource = seedSourceOf(failing, good);

    const error: unknown = await createGeneratedGame(
      { games, wordBank, seedSource, clock: new FakeGenerationClock(), selection: ONE },
      'easy',
    ).catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      name: 'LevelGenerationFailedError',
      difficulty: 'easy',
      reason: 'NO_COMPATIBLE_CATEGORIES',
    });
    expect(error).toBeInstanceOf(LevelGenerationFailedError);
    expect(SEEDS_PER_REQUEST).toBe(50);
    expect(seedSource).toHaveBeenCalledTimes(50);
    expect(games.saveCount).toBe(0);
    expect(games.saved).toBe(previous);
  });
  describe('choosing among candidates', () => {
    /** The seed that selection picks among these seeds' easy levels, scored as the app does. */
    function expectedWinner(seeds: readonly number[], branches: number) {
      const candidates = seeds.map((seed) => {
        const generated = generateLevel(seed, 'easy', TEST_WORD_BANK);
        if (!generated.ok) throw new Error(generated.reason);
        return {
          seed,
          lowerBound: measureLevel(generated.level, generated.solution).lowerBound,
          solver: solveLevel(generated.level, { seed, maxBranches: branches }),
        };
      });
      return selectMostInterestingLevel(candidates).best.seed;
    }

    it('generates CANDIDATE_LIMIT levels by default and saves the most interesting', async () => {
      const seeds = Array.from({ length: CANDIDATE_LIMIT }, (_, index) => index + 1);
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = seedSourceOf(seeds, 999);
      const clock = new FakeGenerationClock();

      const result = await createGeneratedGame({ games, wordBank, seedSource, clock }, 'easy');

      const winner = expectedWinner(seeds, BRANCH_LIMIT);
      expect(seedSource).toHaveBeenCalledTimes(CANDIDATE_LIMIT);
      expect(result).toEqual({ levelId: `gen-easy-${winner}` });
      expect(games.saved).toEqual(freshSave(winner, 'easy'));
    });

    it('honours a smaller candidate and branch count', async () => {
      const seeds = [4, 8, 15];
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = seedSourceOf(seeds, 999);
      const clock = new FakeGenerationClock();

      await createGeneratedGame(
        { games, wordBank, seedSource, clock, selection: { candidates: 3, branches: 2 } },
        'easy',
      );

      expect(seedSource).toHaveBeenCalledTimes(3);
      expect(games.saved).toEqual(freshSave(expectedWinner(seeds, 2), 'easy'));
    });

    it('yields to the UI between seeds', async () => {
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const clock = new FakeGenerationClock();

      await createGeneratedGame(
        {
          games,
          wordBank,
          seedSource: seedSourceOf([1, 2, 3], 4),
          clock,
          selection: { candidates: 3, branches: 1 },
        },
        'easy',
      );

      expect(clock.yields).toBe(2);
    });
  });

  describe('time limit and seed cap', () => {
    it('keeps the best level found so far when the quick play time limit passes', async () => {
      const seeds = [4, 8, 15, 16, 23];
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = seedSourceOf(seeds, 999);
      // Each yield moves the clock 1500 ms, so the 3000 ms default is up after the third seed.
      const clock = new FakeGenerationClock(1500);

      const result = await createGeneratedGame(
        { games, wordBank, seedSource, clock, selection: { candidates: 10, branches: 1 } },
        'easy',
      );

      expect(QUICK_PLAY_TIME_LIMIT_MS).toBe(3000);
      expect(seedSource).toHaveBeenCalledTimes(3);
      expect(seeds.slice(0, 3).map((seed) => `gen-easy-${seed}`)).toContain(result.levelId);
    });

    it('takes the time limit as a dependency', async () => {
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = seedSourceOf([4, 8, 15, 16, 23], 999);
      const clock = new FakeGenerationClock(1500);

      await createGeneratedGame(
        {
          games,
          wordBank,
          seedSource,
          clock,
          timeLimitMs: 6000,
          selection: { candidates: 10, branches: 1 },
        },
        'easy',
      );

      expect(seedSource).toHaveBeenCalledTimes(5);
    });

    it('stops the solver between branches once the time is up', async () => {
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const clock = new FakeGenerationClock();
      const now = jest.spyOn(clock, 'now');
      now.mockReturnValueOnce(0).mockReturnValue(QUICK_PLAY_TIME_LIMIT_MS);

      const result = await createGeneratedGame(
        {
          games,
          wordBank,
          seedSource: seedSourceOf([4], 999),
          clock,
          selection: { candidates: 5, branches: 10 },
        },
        'easy',
      );

      expect(result.levelId).toBe('gen-easy-4');
      expect(now.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    it('takes the seed cap as a dependency', async () => {
      const failing = hubBankSeeds('NO_COMPATIBLE_CATEGORIES', 10);
      const [good] = hubBankSeeds('ok', 1);
      const games = new InMemoryGameRepository();
      const wordBank = new InMemoryWordBankRepository(HUB_WORD_BANK);
      const seedSource = seedSourceOf(failing, good);

      const error: unknown = await createGeneratedGame(
        {
          games,
          wordBank,
          seedSource,
          clock: new FakeGenerationClock(),
          seedsPerRequest: 10,
          selection: ONE,
        },
        'easy',
      ).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(LevelGenerationFailedError);
      expect(seedSource).toHaveBeenCalledTimes(10);
    });
  });
});

describe('createGeneratedGame, cancelled', () => {
  function setup(candidates: number) {
    const games = new InMemoryGameRepository(freshSave(3, 'easy'));
    const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
    const seedSource = jest.fn(() => 7);
    const clock = new FakeGenerationClock();
    let cancelled = false;
    const control = { isCancelled: () => cancelled, onSaving: jest.fn() };
    const dependencies = {
      games,
      wordBank,
      seedSource,
      clock,
      selection: { candidates, branches: 1 },
    };
    return {
      games,
      seedSource,
      clock,
      control,
      dependencies,
      cancel: () => {
        cancelled = true;
      },
    };
  }

  it('stops at the next yield, draws no further seed and saves nothing', async () => {
    const { games, seedSource, clock, control, dependencies, cancel } = setup(3);
    const before = games.saved;
    clock.yield = async () => cancel();

    await expect(createGeneratedGame(dependencies, 'easy', control)).rejects.toThrow(
      NewGameCancelledError,
    );

    expect(seedSource).toHaveBeenCalledTimes(1);
    expect(games.saved).toBe(before);
    expect(control.onSaving).not.toHaveBeenCalled();
  });

  it('saves nothing when cancelled after the last seed', async () => {
    const { games, control, dependencies, cancel } = setup(1);
    const before = games.saved;
    dependencies.seedSource.mockImplementation(() => {
      cancel();
      return 7;
    });

    await expect(createGeneratedGame(dependencies, 'easy', control)).rejects.toThrow(
      NewGameCancelledError,
    );

    expect(games.saved).toBe(before);
  });

  it('calls onSaving once, before the save', async () => {
    const { games, control, dependencies } = setup(1);
    control.onSaving.mockImplementation(() => expect(games.saveCount).toBe(0));

    await createGeneratedGame(dependencies, 'easy', control);

    expect(control.onSaving).toHaveBeenCalledTimes(1);
    expect(games.saveCount).toBe(1);
  });
});
