import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_CORE_OPTIONS, type StoredOptions } from '@/application/options/stored-options';
import { AsyncStorageOptionsRepository } from '@/infrastructure/repositories/async-storage-options-repository';
import { OPTIONS_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';

const SAVED: StoredOptions = {
  ...DEFAULT_CORE_OPTIONS,
  customTimeLimitMs: 9000,
  undoMode: 'refund',
  dragGhostScale: 1.2,
};

describe('AsyncStorageOptionsRepository', () => {
  const repository = new AsyncStorageOptionsRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips the saved options', async () => {
    await repository.save(SAVED);

    await expect(repository.load()).resolves.toEqual(SAVED);
  });

  it('stores the options under their own key in a version-1 envelope', async () => {
    await repository.save(SAVED);

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.options);
    expect(STORAGE_KEYS.options).toBe('@solitaire-associations/options');
    expect(JSON.parse(raw as string)).toEqual({ version: 1, data: SAVED });
    expect(OPTIONS_VERSION).toBe(1);
  });

  it('returns null when no options are saved', async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null for corrupted JSON or another version', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.options, '{not-json');
    await expect(repository.load()).resolves.toBeNull();

    await AsyncStorage.setItem(
      STORAGE_KEYS.options,
      JSON.stringify({ version: OPTIONS_VERSION + 1, data: SAVED }),
    );
    await expect(repository.load()).resolves.toBeNull();
  });

  it('reads field by field: an invalid field takes its default, the others, unknown ones too, are kept', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.options,
      JSON.stringify({ version: OPTIONS_VERSION, data: { ...SAVED, branchLimit: -4, newer: 1 } }),
    );

    await expect(repository.load()).resolves.toEqual({ ...SAVED, newer: 1 });
  });
});
