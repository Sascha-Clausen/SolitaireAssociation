import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import {
  encodeSaveEnvelope,
  OPTIONS_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

/** Distinct seeds, so every draw makes a new candidate. */
function countingSeeds() {
  let next = 0;
  return jest.fn(() => {
    next += 1;
    return next;
  });
}

async function storageWithOptions(candidateLimit: number) {
  const storage = new MemoryStorage();
  await storage.setItem(
    STORAGE_KEYS.options,
    encodeSaveEnvelope(OPTIONS_VERSION, { ...DEFAULT_APP_OPTIONS, candidateLimit }),
  );
  return storage;
}

describe('options wiring', () => {
  it('starts with the default options and the given overrides', () => {
    const services = createAppServices({
      storage: new MemoryStorage(),
      options: { undoMode: 'refund' },
    });

    expect(services.options.get()).toEqual({ ...DEFAULT_APP_OPTIONS, undoMode: 'refund' });
  });

  it('reads the candidate limit when a quick play request starts', async () => {
    const seedSource = countingSeeds();
    const services = createAppServices({ storage: new MemoryStorage(), seedSource });

    await services.options.set({ ...services.options.get(), candidateLimit: 2, branchLimit: 1 });
    await services.createGeneratedGame('easy');

    expect(seedSource).toHaveBeenCalledTimes(2);
  });

  it('reads the candidate limit when a Custom request starts', async () => {
    const seedSource = countingSeeds();
    const services = createAppServices({
      storage: new MemoryStorage(),
      seedSource,
      options: { candidateLimit: 3, branchLimit: 1 },
    });

    await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);

    expect(seedSource).toHaveBeenCalledTimes(3);
  });

  it('loads the saved options before the first request', async () => {
    const seedSource = countingSeeds();
    const services = createAppServices({
      storage: await storageWithOptions(4),
      seedSource,
      persistOptions: true,
    });

    await services.createGeneratedGame('easy');

    expect(seedSource).toHaveBeenCalledTimes(4);
    expect(services.options.get().candidateLimit).toBe(4);
  });

  it('saves a changed option so the next launch reads it', async () => {
    const storage = new MemoryStorage();
    const first = createAppServices({ storage, persistOptions: true });
    await first.options.load();
    await first.options.set({ ...first.options.get(), dragMinDistance: 15 });

    const second = createAppServices({ storage, persistOptions: true });
    await second.options.load();

    expect(second.options.get().dragMinDistance).toBe(15);
  });

  it('ignores saved options when persistence is off, as in a release build', async () => {
    const storage = await storageWithOptions(4);
    const services = createAppServices({ storage, persistOptions: false });

    await services.options.load();
    await services.options.set({ ...services.options.get(), branchLimit: 2 });

    expect(services.options.get().candidateLimit).toBe(DEFAULT_APP_OPTIONS.candidateLimit);
    expect(
      JSON.parse((await storage.getItem(STORAGE_KEYS.options)) as string).data.branchLimit,
    ).toBe(DEFAULT_APP_OPTIONS.branchLimit);
  });

  it('starts reading the saved options as soon as the services are created', async () => {
    const storage = await storageWithOptions(4);
    const getItem = jest.spyOn(storage, 'getItem');

    const services = createAppServices({ storage, persistOptions: true });

    expect(getItem).toHaveBeenCalledWith(STORAGE_KEYS.options);
    await services.options.load();
    expect(services.options.get().candidateLimit).toBe(4);
  });
});
