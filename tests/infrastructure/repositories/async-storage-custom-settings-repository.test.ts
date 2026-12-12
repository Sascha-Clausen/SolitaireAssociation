import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import { AsyncStorageCustomSettingsRepository } from '@/infrastructure/repositories/async-storage-custom-settings-repository';
import { CUSTOM_SETTINGS_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import type { KeyValueStorage } from '@/infrastructure/storage/key-value-storage';

/** Settings that differ from the starting values, so a round trip proves the values are kept. */
const SAVED: CustomSettings = {
  ...DEFAULT_CUSTOM_SETTINGS,
  columns: 7,
  drawPileMin: 85,
  mixing: 40,
  drawChance: 60,
};

describe('AsyncStorageCustomSettingsRepository', () => {
  const repository = new AsyncStorageCustomSettingsRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips the saved settings', async () => {
    await repository.save(SAVED);

    await expect(repository.load()).resolves.toEqual(SAVED);
  });

  it('stores the settings under their own key in a version-1 envelope', async () => {
    await repository.save(SAVED);

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.customSettings);
    expect(JSON.parse(raw as string)).toEqual({ version: 1, data: SAVED });
    expect(CUSTOM_SETTINGS_VERSION).toBe(1);
  });

  it('returns null when no settings are saved', async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null for corrupted JSON', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.customSettings, '{not-json');

    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null when the envelope version is another version', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.customSettings,
      JSON.stringify({ version: CUSTOM_SETTINGS_VERSION + 1, data: SAVED }),
    );

    await expect(repository.load()).resolves.toBeNull();
  });

  it('keeps settings at the edges of their ranges', async () => {
    const edges: CustomSettings = {
      foundationSlots: 6,
      columns: 8,
      firstColumnFaceDown: 0,
      drawPileMin: 5,
      recycles: 4,
      mixing: 100,
      mixingTolerance: 0,
      minSolutionLength: 400,
      slack: 200,
      drawChance: 0,
    };
    await repository.save(edges);

    await expect(repository.load()).resolves.toEqual(edges);
  });

  it.each<[string, unknown]>([
    ['a column count above its range', { ...SAVED, columns: 9 }],
    ['a mixing share above 100', { ...SAVED, mixing: 101 }],
    ['a draw pile minimum of zero', { ...SAVED, drawPileMin: 0 }],
    ['a draw pile minimum off its step', { ...SAVED, drawPileMin: 52 }],
    ['a fractional slack', { ...SAVED, slack: 35.5 }],
    ['a setting stored as text', { ...SAVED, foundationSlots: '3' }],
    [
      'a missing setting',
      Object.fromEntries(Object.entries(SAVED).filter(([key]) => key !== 'recycles')),
    ],
    ['data that is not an object', 42],
    ['data that is a list', []],
  ])('returns null when the stored settings have %s', async (_label, data) => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.customSettings,
      JSON.stringify({ version: CUSTOM_SETTINGS_VERSION, data }),
    );

    await expect(repository.load()).resolves.toBeNull();
  });

  it('never touches the game or progress keys', async () => {
    const touched: string[] = [];
    const spying = new AsyncStorageCustomSettingsRepository({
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

    await spying.save(SAVED);
    await spying.load();

    expect(new Set(touched)).toEqual(new Set([STORAGE_KEYS.customSettings]));
  });

  it('propagates storage read failures to the application layer', async () => {
    const error = new Error('read failed');
    const failing: KeyValueStorage = {
      getItem: async () => {
        throw error;
      },
      setItem: async () => undefined,
      removeItem: async () => undefined,
    };

    await expect(new AsyncStorageCustomSettingsRepository(failing).load()).rejects.toBe(error);
  });

  it('propagates storage write failures to the application layer', async () => {
    const error = new Error('write failed');
    const failing: KeyValueStorage = {
      getItem: async () => null,
      setItem: async () => {
        throw error;
      },
      removeItem: async () => undefined,
    };

    await expect(new AsyncStorageCustomSettingsRepository(failing).save(SAVED)).rejects.toBe(error);
  });
});
