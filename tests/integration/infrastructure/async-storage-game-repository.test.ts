import AsyncStorage from '@react-native-async-storage/async-storage';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import { GAME_SAVE_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { createEngineFixture } from '../../fixtures/engine';

describe('AsyncStorageGameRepository', () => {
  const repository = new AsyncStorageGameRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips a game state through AsyncStorage', async () => {
    const { state } = createEngineFixture();

    await repository.save(state);

    await expect(repository.load()).resolves.toEqual(state);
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

  it('returns null when the save version does not match', async () => {
    const { state } = createEngineFixture();
    await AsyncStorage.setItem(
      STORAGE_KEYS.game,
      JSON.stringify({ version: GAME_SAVE_VERSION + 1, data: state }),
    );

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the envelope has no data', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.game, JSON.stringify({ version: GAME_SAVE_VERSION }));

    await expect(repository.load()).resolves.toBeNull();
  });

  it('clears the active save', async () => {
    const { state } = createEngineFixture();
    await repository.save(state);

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

    await expect(failing.save(createEngineFixture().state)).rejects.toBe(error);
  });
});
