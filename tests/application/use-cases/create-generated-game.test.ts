import { LevelGenerationFailedError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import {
  createGeneratedGame,
  SEEDS_PER_REQUEST,
} from '@/application/use-cases/create-generated-game';
import { generateLevel } from '@/domain/generation/generate-level';
import { validateWordBank } from '@/domain/generation/word-bank';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { freshSave, HUB_WORD_BANK, hubBankSeeds } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  InMemoryGameRepository,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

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

      const result = await createGeneratedGame({ games, wordBank, seedSource }, difficulty);

      expect(result).toEqual({ levelId: `gen-${difficulty}-${seed}`, failures: [] });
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
    {
      previousGame: 'a shipped level',
      previous: {
        level: { ...generated.level, id: 'level-001' },
        generation: null,
        state: { ...generated.state, levelId: 'level-001' },
      },
    },
  ])(
    'draws another seed when a level reuses a category of the saved level: $previousGame',
    async ({ previous }) => {
      const avoid = categoryIds(previous.level);
      const [reusing] = easySeeds(avoid, 'reusing', 1);
      const [avoiding] = easySeeds(avoid, 'avoiding', 1);
      const games = new InMemoryGameRepository(previous);
      const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
      const seedSource = seedSourceOf([reusing], avoiding);

      const result = await createGeneratedGame({ games, wordBank, seedSource }, 'easy');

      expect(result).toEqual({ levelId: `gen-easy-${avoiding}`, failures: [] });
      expect(seedSource).toHaveBeenCalledTimes(2);
      // Made avoiding nothing, so the seed and difficulty in the ID rebuild exactly this level.
      expect(games.saved).toEqual(freshSave(avoiding, 'easy'));
    },
  );

  it('keeps the first level made when none of the 50 seeds avoids the saved categories', async () => {
    const previous = freshSave(7, 'easy');
    const [first, later] = easySeeds(categoryIds(previous.level), 'reusing', 2);
    const games = new InMemoryGameRepository(previous);
    const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
    const seedSource = seedSourceOf([first], later);

    const result = await createGeneratedGame({ games, wordBank, seedSource }, 'easy');

    expect(result).toEqual({ levelId: `gen-easy-${first}`, failures: [] });
    expect(seedSource).toHaveBeenCalledTimes(SEEDS_PER_REQUEST);
    expect(games.saveCount).toBe(1);
    expect(games.saved).toEqual(freshSave(first, 'easy'));
  });

  it('avoids nothing when the save cannot be read, and reports and logs the failure', async () => {
    const previous = freshSave(7, 'easy');
    const [seed] = easySeeds(categoryIds(previous.level), 'reusing', 1);
    const games = new InMemoryGameRepository(previous);
    const error = new Error('storage read failed');
    games.failLoad = error;
    const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
    const logger = new RecordingLogger();
    const seedSource = jest.fn(() => seed);

    const result = await createGeneratedGame({ games, wordBank, seedSource, logger }, 'easy');

    expect(result).toEqual({
      levelId: `gen-easy-${seed}`,
      failures: [{ operation: 'loadGame', error }],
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
      { games, wordBank, seedSource: () => 7, logger },
      'easy',
    );

    expect(result).toEqual({
      levelId: 'gen-easy-7',
      failures: [{ operation: 'saveGame', error }],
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

    const result = await createGeneratedGame({ games, wordBank, seedSource }, 'easy');

    expect(result).toEqual({ levelId: `gen-easy-${good}`, failures: [] });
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

    const error: unknown = await createGeneratedGame({ games, wordBank, seedSource }, 'easy').catch(
      (caught: unknown) => caught,
    );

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
});
