import AsyncStorage from '@react-native-async-storage/async-storage';
import { createEnvelopeRepository } from '@/infrastructure/repositories/envelope-repository';
import type { KeyValueStorage } from '@/infrastructure/storage/key-value-storage';

const KEY = '@test/entry';
const repository = createEnvelopeRepository<number>({
  key: KEY,
  version: 3,
  decode: (data) => (typeof data === 'number' ? data : null),
});

describe('createEnvelopeRepository', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips a value in a versioned envelope', async () => {
    await repository.save(5);

    expect(JSON.parse((await AsyncStorage.getItem(KEY)) as string)).toEqual({
      version: 3,
      data: 5,
    });
    await expect(repository.load()).resolves.toBe(5);
  });

  it('reads missing, corrupt, other-version and rejected data as null', async () => {
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, '{nope');
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, JSON.stringify({ version: 2, data: 5 }));
    await expect(repository.load()).resolves.toBeNull();
    await AsyncStorage.setItem(KEY, JSON.stringify({ version: 3, data: 'x' }));
    await expect(repository.load()).resolves.toBeNull();
  });

  it('clears the entry', async () => {
    await repository.save(5);
    await repository.clear();

    await expect(repository.load()).resolves.toBeNull();
  });
});

/** Writes and removals that land only when the test settles them. */
function createSlowStorage() {
  const values = new Map<string, string>();
  const writes: { land: () => void; fail: (error: Error) => void }[] = [];
  const hold = (apply: () => void) =>
    new Promise<void>((resolve, reject) => {
      writes.push({
        land: () => {
          apply();
          resolve();
        },
        fail: reject,
      });
    });
  const storage: KeyValueStorage = {
    getItem: async (key) => values.get(key) ?? null,
    setItem: (key, value) => hold(() => values.set(key, value)),
    removeItem: (key) => hold(() => values.delete(key)),
  };
  return { storage, writes, values };
}

/** Lets every queued promise step run. */
const tick = () => new Promise((resolve) => setImmediate(resolve));

function slowRepository(newestOnly?: boolean) {
  const slow = createSlowStorage();
  const entry = createEnvelopeRepository<number>({
    storage: slow.storage,
    key: KEY,
    version: 3,
    newestOnly,
    decode: (data) => (typeof data === 'number' ? data : null),
  });
  const stored = () => {
    const raw = slow.values.get(KEY);
    return raw === undefined ? null : (JSON.parse(raw) as { data: number }).data;
  };
  /** Lands write `index` once the queue has started it. */
  const land = async (index: number) => {
    await tick();
    slow.writes[index]?.land();
  };
  return { ...slow, entry, stored, land };
}

describe('createEnvelopeRepository write order', () => {
  it('starts each write only after the one before it landed', async () => {
    const { entry, writes, land, stored } = slowRepository();

    const saves = [entry.save(1), entry.save(2), entry.save(3)];
    await tick();
    expect(writes).toHaveLength(1);
    await land(0);
    await tick();
    expect(writes).toHaveLength(2);
    await land(1);
    await tick();
    expect(writes).toHaveLength(3);
    await land(2);

    await Promise.all(saves);
    expect(stored()).toBe(3);
  });

  it('writes only the newest waiting value when asked to', async () => {
    const { entry, writes, land, stored } = slowRepository(true);

    const first = entry.save(1);
    await tick();
    const second = entry.save(2);
    const third = entry.save(3);
    await land(0);
    await tick();
    expect(stored()).toBe(1);
    await land(1);

    await Promise.all([first, second, third]);
    expect(writes).toHaveLength(2);
    expect(stored()).toBe(3);
  });

  it('reads the value being written', async () => {
    const { entry, land } = slowRepository();

    const saved = entry.save(1);
    const loaded = entry.load();
    await land(0);

    await expect(loaded).resolves.toBe(1);
    await saved;
  });

  it('is not undone by a save that was waiting when the entry was cleared', async () => {
    const { entry, land, stored } = slowRepository(true);

    const first = entry.save(1);
    await tick();
    const second = entry.save(2);
    const cleared = entry.clear();
    await land(0);
    await land(1);
    await land(2);

    await Promise.all([first, second, cleared]);
    expect(stored()).toBeNull();
  });

  it('keeps a save made after a clear', async () => {
    const { entry, land, stored } = slowRepository(true);

    const first = entry.save(1);
    await tick();
    const second = entry.save(2);
    const cleared = entry.clear();
    const third = entry.save(3);
    await land(0);
    await land(1);
    await land(2);
    await land(3);

    await Promise.all([first, second, cleared, third]);
    expect(stored()).toBe(3);
  });

  it('rejects a failed write and still runs the next one', async () => {
    const { entry, writes, land, stored } = slowRepository();
    const error = new Error('write failed');

    const first = entry.save(1);
    const second = entry.save(2);
    const rejected = expect(first).rejects.toBe(error);
    await tick();
    writes[0]?.fail(error);
    await land(1);

    await rejected;
    await second;
    expect(stored()).toBe(2);
  });
});
