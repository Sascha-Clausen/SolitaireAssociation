import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { withLanguage } from '@/application/player-settings/player-settings';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import {
  encodeSaveEnvelope,
  OPTIONS_VERSION,
  PLAYER_SETTINGS_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import englishBank from '@/infrastructure/data/word-bank.json';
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

  it('shows the classic board in a release build, whatever the saved options say', async () => {
    const storage = new MemoryStorage();
    await storage.setItem(
      STORAGE_KEYS.options,
      encodeSaveEnvelope(OPTIONS_VERSION, { ...DEFAULT_APP_OPTIONS, boardStyle: '3d' }),
    );
    const services = createAppServices({ storage, persistOptions: false });

    await services.options.load();

    expect(services.options.get().boardStyle).toBe('classic');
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

describe('options saving follows the development tools switch', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };
  const originalDev = globals.__DEV__;
  const originalSwitch = process.env.EXPO_PUBLIC_DEV_TOOLS;

  afterEach(() => {
    globals.__DEV__ = originalDev;
    if (originalSwitch === undefined) {
      delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    } else {
      process.env.EXPO_PUBLIC_DEV_TOOLS = originalSwitch;
    }
  });

  it('saves a changed option by default in a release build with the preview switch on', async () => {
    globals.__DEV__ = false;
    process.env.EXPO_PUBLIC_DEV_TOOLS = '1';
    const storage = new MemoryStorage();
    const first = createAppServices({ storage });
    await first.options.load();
    await first.options.set({ ...first.options.get(), dragMinDistance: 15 });

    const second = createAppServices({ storage });
    await second.options.load();

    expect(second.options.get().dragMinDistance).toBe(15);
  });

  it('loads the saved English bank in a store build without development tools', async () => {
    globals.__DEV__ = false;
    delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    const storage = new MemoryStorage();
    await storage.setItem(
      STORAGE_KEYS.playerSettings,
      encodeSaveEnvelope(PLAYER_SETTINGS_VERSION, { language: 'en', wordBank: 'english' }),
    );
    const services = createAppServices({ storage });

    const bank = await services.wordBank.load();

    expect(bank.language).toBe('en');
    expect(bank.categories[0].name).toBe('Fruits');
  });

  it('saves nothing by default in a store build', async () => {
    globals.__DEV__ = false;
    delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    const storage = new MemoryStorage();
    const services = createAppServices({ storage });
    await services.options.load();

    await services.options.set({ ...services.options.get(), dragMinDistance: 15 });

    expect(await storage.getItem(STORAGE_KEYS.options)).toBeNull();
  });

  describe('word bank', () => {
    it('generates a game from the German bank by default', async () => {
      const services = createAppServices({
        storage: new MemoryStorage(),
        seedSource: countingSeeds(),
      });

      const { levelId } = await services.createGeneratedGame('easy');
      const session = services.createSession();
      const { level } = await session.load(levelId);

      const german = new Set(
        (await services.wordBank.load()).categories.flatMap((category) => category.words),
      );
      const english = new Set(englishBank.categories.flatMap((category) => category.words));
      const words = level.cards.filter((card) => card.type === 'word');
      expect(words.length).toBeGreaterThan(0);
      expect(words.every((card) => german.has(card.text))).toBe(true);
      expect(words.some((card) => !english.has(card.text))).toBe(true);
    });

    it('uses the German bank by default', async () => {
      const services = createAppServices({ storage: new MemoryStorage() });

      const bank = await services.wordBank.load();

      expect(bank.language).toBe('de');
      expect(bank.categories[0].name).toBe('Früchte');
    });

    it('follows the Language setting: the English bank after switching to English', async () => {
      const services = createAppServices({ storage: new MemoryStorage() });
      await services.playerSettings.set(withLanguage(services.playerSettings.get(), 'en'));

      const bank = await services.wordBank.load();

      expect(bank.language).toBe('en');
      expect(bank.categories[0].name).toBe('Fruits');
    });

    it('generates a game from the English bank once the language is English', async () => {
      const services = createAppServices({
        storage: new MemoryStorage(),
        seedSource: countingSeeds(),
      });
      await services.playerSettings.set(withLanguage(services.playerSettings.get(), 'en'));

      const { levelId } = await services.createGeneratedGame('easy');
      const { level } = await services.createSession().load(levelId);

      const english = new Set(englishBank.categories.flatMap((category) => category.words));
      const words = level.cards.filter((card) => card.type === 'word');
      expect(words.length).toBeGreaterThan(0);
      expect(words.every((card) => english.has(card.text))).toBe(true);
    });

    it('cancelGame logs a failing clear instead of throwing', async () => {
      const storage = new MemoryStorage();
      jest.spyOn(storage, 'removeItem').mockRejectedValue(new Error('disk'));
      const logger = { warn: jest.fn() };
      const services = createAppServices({ storage, logger });

      await expect(services.cancelGame()).resolves.toBeUndefined();

      expect(logger.warn).toHaveBeenCalledTimes(1);
    });

    it('cancelGame clears the saved game', async () => {
      const storage = new MemoryStorage();
      const services = createAppServices({ storage, seedSource: countingSeeds() });
      await services.createGeneratedGame('easy');
      expect(await services.loadActiveSave()).not.toBeNull();

      await services.cancelGame();

      expect(await services.loadActiveSave()).toBeNull();
    });
  });
});
