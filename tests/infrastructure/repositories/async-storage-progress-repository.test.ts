import AsyncStorage from '@react-native-async-storage/async-storage';
import { EMPTY_PLAYER_PROGRESS } from '@/application/ports/progress-repository';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import { AsyncStorageProgressRepository } from '@/infrastructure/repositories/async-storage-progress-repository';
import { PROGRESS_SAVE_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { createEngineFixture } from '@tests/support/fixtures/engine';

describe('AsyncStorageProgressRepository', () => {
  const repository = new AsyncStorageProgressRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips completed-level progress', async () => {
    const progress = { completedLevelIds: ['level-001', 'level-002'] };

    await repository.save(progress);

    await expect(repository.load()).resolves.toEqual(progress);
  });

  it('returns empty progress when nothing is stored', async () => {
    await expect(repository.load()).resolves.toEqual(EMPTY_PLAYER_PROGRESS);
  });

  it('returns empty progress for corrupted JSON', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.progress, '{not-json');

    await expect(repository.load()).resolves.toEqual(EMPTY_PLAYER_PROGRESS);
  });

  it('returns empty progress for a version mismatch', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: PROGRESS_SAVE_VERSION + 1,
        data: { completedLevelIds: ['level-001'] },
      }),
    );

    await expect(repository.load()).resolves.toEqual(EMPTY_PLAYER_PROGRESS);
  });

  it('returns empty progress for an invalid payload shape', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({ version: PROGRESS_SAVE_VERSION, data: { completedLevelIds: 'level-001' } }),
    );

    await expect(repository.load()).resolves.toEqual(EMPTY_PLAYER_PROGRESS);
  });

  it('salvages valid level IDs and removes duplicates', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.progress,
      JSON.stringify({
        version: PROGRESS_SAVE_VERSION,
        data: { completedLevelIds: ['level-001', 42, 'level-002', 'level-001', '  '] },
      }),
    );

    await expect(repository.load()).resolves.toEqual({
      completedLevelIds: ['level-001', 'level-002'],
    });
  });

  it('keeps progress intact when the game save is corrupt', async () => {
    const games = new AsyncStorageGameRepository();
    const progress = new AsyncStorageProgressRepository();
    await progress.save({ completedLevelIds: ['level-001'] });
    await AsyncStorage.setItem(STORAGE_KEYS.game, '{corrupt');

    await expect(games.load()).resolves.toBeNull();
    await expect(progress.load()).resolves.toEqual({ completedLevelIds: ['level-001'] });
  });

  it('keeps progress when the game save is missing', async () => {
    const progress = new AsyncStorageProgressRepository();
    await progress.save({ completedLevelIds: ['level-002'] });
    await AsyncStorage.removeItem(STORAGE_KEYS.game);

    await expect(progress.load()).resolves.toEqual({ completedLevelIds: ['level-002'] });
  });

  it('propagates storage read failures to the application layer', async () => {
    const error = new Error('read failed');
    const failing = new AsyncStorageProgressRepository({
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
    const failing = new AsyncStorageProgressRepository({
      getItem: async () => null,
      setItem: async () => {
        throw error;
      },
      removeItem: async () => undefined,
    });

    await expect(failing.save({ completedLevelIds: [] })).rejects.toBe(error);
  });
});
