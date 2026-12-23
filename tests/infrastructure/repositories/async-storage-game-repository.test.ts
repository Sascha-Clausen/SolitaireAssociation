import AsyncStorage from '@react-native-async-storage/async-storage';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import { customConfig, DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { generateLevel } from '@/domain/generation/generate-level';
import { GENERATOR_VERSION } from '@/domain/generation/difficulty-config';
import { initializeGameState } from '@/domain/services/game-initializer';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import { GAME_SAVE_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { cardId, createEngineFixture } from '@tests/support/fixtures/engine';
import { asGeneratedLevel } from '@tests/support/fixtures/generation';
import { play } from '@tests/support/fixtures/locks';
import { BLUE, COLORS, createStuckFixture, DOG } from '@tests/support/fixtures/stuck';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

function createGeneratedSave(difficulty: 'easy' | 'hard' = 'hard'): GameSaveV2 {
  const result = generateLevel(7, difficulty, TEST_WORD_BANK);
  if (!result.ok) {
    throw new Error(`Seed 7 no longer generates a level: ${result.reason}`);
  }

  return {
    level: result.level,
    generation: { seed: 7, difficulty, generatorVersion: GENERATOR_VERSION },
    state: initializeGameState(result.level),
  };
}

/** A save of the first seed that makes a Custom level from the starting settings. */
function createCustomSave(): GameSaveV2 {
  const config = customConfig(DEFAULT_CUSTOM_SETTINGS);
  for (let seed = 1; seed <= 100; seed += 1) {
    const result = generateLevel(seed, 'custom', TEST_WORD_BANK, { config });
    if (result.ok) {
      return {
        level: result.level,
        generation: { seed, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
        state: initializeGameState(result.level),
      };
    }
  }

  throw new Error('No seed from 1 to 100 makes a Custom level from the starting settings.');
}

/** A Custom game right after a Send back: Colors keeps Blue. */
function createSentBackSave(): GameSaveV2 {
  const fixture = createStuckFixture();
  const level = asGeneratedLevel(fixture.level);
  const state = play(
    { ...fixture.state, levelId: level.id },
    { type: 'SEND_BACK_CATEGORY', slotIndex: 0 },
  );

  return {
    level,
    generation: { seed: 1, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
    state,
  };
}

async function writeRawSave(data: unknown, version: number = GAME_SAVE_VERSION): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.game, JSON.stringify({ version, data }));
}

describe('AsyncStorageGameRepository', () => {
  const repository = new AsyncStorageGameRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('writes only the newest of the saves that wait for a running write', async () => {
    const storage = new MemoryStorage();
    const setItem = jest.spyOn(storage, 'setItem');
    const games = new AsyncStorageGameRepository(storage);
    const save = createGeneratedSave();
    const withMoves = (movesRemaining: number): GameSaveV2 => ({
      ...save,
      state: { ...save.state, movesRemaining },
    });

    const running = games.save(withMoves(9));
    await Promise.resolve();
    expect(setItem).toHaveBeenCalledTimes(1);
    await Promise.all([running, games.save(withMoves(8)), games.save(withMoves(7))]);

    expect(setItem).toHaveBeenCalledTimes(2);
    await expect(games.load()).resolves.toEqual(withMoves(7));
  });

  it('uses save envelope version 4', async () => {
    await repository.save(createGeneratedSave());

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.game);
    expect(JSON.parse(raw as string).version).toBe(4);
  });

  it('round-trips the locks of a Hard game', async () => {
    const save = createGeneratedSave();
    expect(save.state.locks.length).toBeGreaterThan(0);

    await repository.save(save);

    await expect(repository.load()).resolves.toEqual(save);
  });

  it('upgrades a version-2 save to a lock-free game', async () => {
    const save = createGeneratedSave('easy');
    const {
      locks: _locks,
      collectedKeyIds: _collected,
      savedWordIds: _saved,
      ...version2State
    } = save.state;
    await writeRawSave({ ...save, state: version2State }, 2);

    await expect(repository.load()).resolves.toEqual(save);
  });

  it('upgrades a version-3 save with no saved words and keeps its locks', async () => {
    const save = createGeneratedSave();
    const { savedWordIds: _saved, ...version3State } = save.state;
    await writeRawSave({ ...save, state: version3State }, 3);

    const loaded = await repository.load();

    expect(loaded).toEqual(save);
    expect(loaded?.state.savedWordIds).toEqual({});
    expect(loaded?.state.locks.length).toBeGreaterThan(0);
  });

  it('keeps saved words through a save and load', async () => {
    const save = createSentBackSave();
    expect(Object.keys(save.state.savedWordIds)).toEqual([COLORS]);

    await repository.save(save);

    await expect(repository.load()).resolves.toEqual(save);
  });

  it('still discards a version-2 save whose state is invalid', async () => {
    const save = createGeneratedSave();
    const {
      locks: _locks,
      collectedKeyIds: _collected,
      savedWordIds: _saved,
      ...version2State
    } = save.state;
    await writeRawSave({ ...save, state: { ...version2State, movesRemaining: -1 } }, 2);

    await expect(repository.load()).resolves.toBeNull();
  });

  it('round-trips a game with locks and collected keys', async () => {
    const result = generateLevel(3, 'custom', TEST_WORD_BANK, {
      config: customConfig({ ...DEFAULT_CUSTOM_SETTINGS, locks: 2 }),
    });
    if (!result.ok) {
      throw new Error(`Seed 3 failed: ${result.reason}`);
    }
    const save: GameSaveV2 = {
      level: result.level,
      generation: { seed: 3, difficulty: 'custom', generatorVersion: GENERATOR_VERSION },
      state: initializeGameState(result.level),
    };

    await repository.save(save);

    const loaded = await repository.load();
    expect(loaded).toEqual(save);
    expect(loaded?.level.locks).toHaveLength(2);
    expect(loaded?.state.locks).toHaveLength(2);
  });

  it('returns null for a save of a shipped level from an earlier build', async () => {
    const { level, state } = createEngineFixture();
    await writeRawSave({ level, generation: null, state });

    await expect(repository.load()).resolves.toBeNull();
  });

  it('round-trips a generated level, its metadata, and its state', async () => {
    const save = createGeneratedSave();

    await repository.save(save);

    await expect(repository.load()).resolves.toEqual(save);
  });

  it('round-trips a Custom game, its custom metadata, and its state', async () => {
    const save = createCustomSave();

    await repository.save(save);

    await expect(repository.load()).resolves.toEqual(save);
  });

  it('returns null when a custom save names a seed its level ID does not', async () => {
    const save = createCustomSave();
    const generation = { ...save.generation, seed: (save.generation?.seed ?? 0) + 1 };
    await writeRawSave({ ...save, generation });

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when no save exists', async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null for corrupted JSON', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.game, '{not-json');

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null for a non-object document', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.game, '42');

    await expect(repository.load()).resolves.toBeNull();
  });

  it('reads a version-1 save as no save', async () => {
    await writeRawSave(createEngineFixture().state, 1);

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the save version is newer', async () => {
    await writeRawSave(createGeneratedSave(), GAME_SAVE_VERSION + 1);

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the envelope has no data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.game, JSON.stringify({ version: GAME_SAVE_VERSION }));

    await expect(repository.load()).resolves.toBeNull();
  });

  it.each([
    ['not an object', 'save'],
    ['a list', []],
  ])('returns null when the data is %s', async (_label, data) => {
    await writeRawSave(data);

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the saved definition fails validation', async () => {
    const save = createGeneratedSave();
    await writeRawSave({ ...save, level: { ...save.level, moves: 0 } });

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the state does not fit the saved definition', async () => {
    const save = createGeneratedSave();
    await writeRawSave({ ...save, state: { ...save.state, levelId: 'level-other' } });

    await expect(repository.load()).resolves.toBeNull();
  });

  it.each<[string, unknown]>([
    ['missing', undefined],
    ['not an object', 7],
    ['a seed below zero', { seed: -1, difficulty: 'hard', generatorVersion: 1 }],
    ['a seed above 32 bits', { seed: 2 ** 32, difficulty: 'hard', generatorVersion: 1 }],
    ['a fractional seed', { seed: 1.5, difficulty: 'hard', generatorVersion: 1 }],
    ['an unknown difficulty', { seed: 7, difficulty: 'extreme', generatorVersion: 1 }],
    ['no generator version', { seed: 7, difficulty: 'hard' }],
  ])('returns null when the generation metadata is %s', async (_label, generation) => {
    await writeRawSave({ ...createGeneratedSave(), generation });

    await expect(repository.load()).resolves.toBeNull();
  });

  it.each<[string, (save: GameSaveV2) => unknown]>([
    ['a generated level has no metadata', (save) => ({ ...save, generation: null })],
    [
      'the seed differs from the level ID',
      (save) => ({ ...save, generation: { ...save.generation, seed: 8 } }),
    ],
    [
      'the difficulty differs from the level ID',
      (save) => ({ ...save, generation: { ...save.generation, difficulty: 'easy' } }),
    ],
  ])('returns null when %s', async (_label, corrupt) => {
    await writeRawSave(corrupt(createGeneratedSave()));

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the level ID is not the one its metadata makes', async () => {
    const { level, state } = createEngineFixture();
    const generation = { seed: 7, difficulty: 'hard', generatorVersion: GENERATOR_VERSION };
    await writeRawSave({ level, generation, state });

    await expect(repository.load()).resolves.toBeNull();
  });

  describe('with a logger', () => {
    const warn = jest.fn();
    const logged = new AsyncStorageGameRepository(undefined, { warn });

    beforeEach(() => {
      warn.mockClear();
    });

    it('warns when it discards a version-2 save that fails validation', async () => {
      const save = createGeneratedSave();
      await writeRawSave({ ...save, level: { ...save.level, moves: 0 } });

      await expect(logged.load()).resolves.toBeNull();

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('Discarded an invalid saved game.', expect.anything());
    });

    it('discards a version-4 save whose saved words are invalid, with a warning', async () => {
      const save = createSentBackSave();
      // Dog, a Pets word, takes Blue's place among the saved words of the Colors card.
      const [pets, ...rest] = save.state.tableau;
      const tableau = [[...pets.slice(0, -1), cardId(BLUE)], ...rest];
      await writeRawSave({
        ...save,
        state: { ...save.state, tableau, savedWordIds: { [COLORS]: [DOG] } },
      });

      await expect(logged.load()).resolves.toBeNull();

      expect(warn).toHaveBeenCalledWith(
        'Discarded an invalid saved game.',
        expect.arrayContaining([expect.objectContaining({ code: 'SAVED_WORD_CATEGORY_MISMATCH' })]),
      );
    });

    it('stays quiet for a missing save and a version-1 save', async () => {
      await expect(logged.load()).resolves.toBeNull();
      await writeRawSave(createEngineFixture().state, 1);
      await expect(logged.load()).resolves.toBeNull();

      expect(warn).not.toHaveBeenCalled();
    });

    it('stays quiet for a save of a shipped level from an earlier build', async () => {
      const { level, state } = createEngineFixture();
      await writeRawSave({ level, generation: null, state });

      await expect(logged.load()).resolves.toBeNull();

      expect(warn).not.toHaveBeenCalled();
    });

    it('stays quiet for a valid save', async () => {
      await logged.save(createGeneratedSave());

      await expect(logged.load()).resolves.not.toBeNull();

      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('only touches the game key', async () => {
    const touched: string[] = [];
    const spying = new AsyncStorageGameRepository({
      getItem: async (key) => {
        touched.push(key);
        return null;
      },
      setItem: async (key) => {
        touched.push(key);
      },
      removeItem: async (key) => {
        touched.push(key);
      },
    });

    await spying.save(createGeneratedSave());
    await spying.load();
    await spying.clear();

    expect(new Set(touched)).toEqual(new Set([STORAGE_KEYS.game]));
  });

  it('clears the active save', async () => {
    await repository.save(createGeneratedSave());

    await repository.clear();

    await expect(repository.load()).resolves.toBeNull();
  });

  it('propagates storage read failures to the application layer', async () => {
    const error = new Error('read failed');
    const failing = new AsyncStorageGameRepository({
      getItem: async () => {
        throw error;
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    });

    await expect(failing.load()).rejects.toBe(error);
  });

  it('propagates storage write failures to the application layer', async () => {
    const error = new Error('write failed');
    const failing = new AsyncStorageGameRepository({
      getItem: async () => null,
      setItem: async () => {
        throw error;
      },
      removeItem: async () => undefined,
    });

    await expect(failing.save(createGeneratedSave())).rejects.toBe(error);
  });
});
