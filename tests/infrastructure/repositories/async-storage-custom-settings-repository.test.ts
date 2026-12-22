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
      locks: 4,
      maxKeysPerLock: 3,
    };
    await repository.save(edges);

    await expect(repository.load()).resolves.toEqual(edges);
  });

  async function loadStored(data: unknown): Promise<CustomSettings | null> {
    await AsyncStorage.setItem(
      STORAGE_KEYS.customSettings,
      JSON.stringify({ version: CUSTOM_SETTINGS_VERSION, data }),
    );
    return repository.load();
  }

  it.each<[string, Partial<Record<keyof CustomSettings, unknown>>, Partial<CustomSettings>]>([
    ['a column count above its range', { columns: 9 }, { columns: 5 }],
    ['a mixing share above 100', { mixing: 101 }, { mixing: 55 }],
    ['a draw pile minimum of zero', { drawPileMin: 0 }, { drawPileMin: 50 }],
    ['a draw pile minimum off its step', { drawPileMin: 52 }, { drawPileMin: 50 }],
    ['a fractional slack', { slack: 35.5 }, { slack: 35 }],
    ['a setting stored as text', { foundationSlots: '3' }, { foundationSlots: 3 }],
    ['more than four locks', { locks: 5 }, { locks: 0 }],
    ['a lock with no key', { maxKeysPerLock: 0 }, { maxKeysPerLock: 2 }],
    ['a missing setting', { recycles: undefined }, { recycles: 1 }],
  ])(
    'gives a stored field with %s its starting value and keeps the rest',
    async (_label, bad, fixed) => {
      await expect(loadStored({ ...SAVED, ...bad })).resolves.toEqual({ ...SAVED, ...fixed });
    },
  );

  it('keeps the ten values of an entry from before locks and adds the lock settings', async () => {
    const { locks: _locks, maxKeysPerLock: _maxKeys, ...tenValues } = SAVED;

    await expect(loadStored(tenValues)).resolves.toEqual({
      ...SAVED,
      locks: 0,
      maxKeysPerLock: 2,
    });
  });

  it.each<[string, unknown]>([
    ['data that is not an object', 42],
    ['data that is a list', []],
  ])('returns null when the stored settings are %s', async (_label, data) => {
    await expect(loadStored(data)).resolves.toBeNull();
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

  describe('with writes that overlap', () => {
    /** Storage whose writes land only when the test settles them, in any order. */
    function createSlowStorage() {
      let stored: string | null = null;
      const writes: { readonly land: () => void; readonly fail: () => void }[] = [];
      const storage: KeyValueStorage = {
        getItem: async () => stored,
        setItem: (_key, value) =>
          new Promise((resolve, reject) => {
            writes.push({
              land: () => {
                stored = value;
                resolve();
              },
              fail: () => reject(new Error('disk full')),
            });
          }),
        removeItem: async () => undefined,
      };
      return { storage, writes };
    }

    const flush = () => new Promise((resolve) => setImmediate(resolve));

    it('starts a write only after the one before it, so the newest values stay', async () => {
      const { storage, writes } = createSlowStorage();
      const slow = new AsyncStorageCustomSettingsRepository(storage);

      const first = slow.save(DEFAULT_CUSTOM_SETTINGS);
      const second = slow.save(SAVED);
      await flush();
      expect(writes).toHaveLength(1);
      writes[0]?.land();
      await first;
      await flush();
      writes[1]?.land();
      await second;

      await expect(slow.load()).resolves.toEqual(SAVED);
    });

    it('reads after a write that is still running', async () => {
      const { storage, writes } = createSlowStorage();
      const slow = new AsyncStorageCustomSettingsRepository(storage);

      void slow.save(SAVED);
      const loaded = slow.load();
      await flush();
      writes[0]?.land();

      await expect(loaded).resolves.toEqual(SAVED);
    });

    it('rejects a failed write and still runs the next one', async () => {
      const { storage, writes } = createSlowStorage();
      const slow = new AsyncStorageCustomSettingsRepository(storage);

      const failed = slow.save(DEFAULT_CUSTOM_SETTINGS);
      const rejected = expect(failed).rejects.toThrow('disk full');
      const next = slow.save(SAVED);
      await flush();
      writes[0]?.fail();
      await rejected;
      await flush();
      writes[1]?.land();
      await next;

      await expect(slow.load()).resolves.toEqual(SAVED);
    });
  });
});
