import { DEFAULT_CORE_OPTIONS } from '@/application/options/stored-options';
import { withLanguage, withWordBank } from '@/application/player-settings/player-settings';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import {
  encodeSaveEnvelope,
  OPTIONS_VERSION,
  PLAYER_SETTINGS_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import englishBank from '@/infrastructure/data/word-bank.json';
import germanHugeBank from '@/infrastructure/data/word-bank-de-huge.json';
import hugeBank from '@/infrastructure/data/word-bank-huge.json';
import largeBank from '@/infrastructure/data/word-bank-large.json';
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
    encodeSaveEnvelope(OPTIONS_VERSION, { ...DEFAULT_CORE_OPTIONS, candidateLimit }),
  );
  return storage;
}

describe('options wiring', () => {
  it('starts with the default options and the given overrides', () => {
    const services = createAppServices({
      storage: new MemoryStorage(),
      options: { undoMode: 'refund' },
    });

    expect(services.options.get()).toEqual({ ...DEFAULT_CORE_OPTIONS, undoMode: 'refund' });
  });

  it('reads the candidate limit when a quick play request starts', async () => {
    const seedSource = countingSeeds();
    const services = createAppServices({ storage: new MemoryStorage(), seedSource });

    await services.options.set({ ...services.options.get(), candidateLimit: 2, branchLimit: 1 });
    await services.createGeneratedGame('medium');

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
    });

    await services.createGeneratedGame('medium');

    expect(seedSource).toHaveBeenCalledTimes(4);
    expect(services.options.get().candidateLimit).toBe(4);
  });

  it('saves a changed option so the next launch reads it', async () => {
    const storage = new MemoryStorage();
    const first = createAppServices({ storage });
    await first.options.load();
    await first.options.set({ ...first.options.get(), dragMinDistance: 15 });

    const second = createAppServices({ storage });
    await second.options.load();

    expect(second.options.get().dragMinDistance).toBe(15);
  });

  it('starts reading the saved options as soon as the services are created', async () => {
    const storage = await storageWithOptions(4);
    const getItem = jest.spyOn(storage, 'getItem');

    const services = createAppServices({ storage });

    await new Promise((resolve) => setImmediate(resolve));

    expect(getItem).toHaveBeenCalledWith(STORAGE_KEYS.options);
    await services.options.load();
    expect(services.options.get().candidateLimit).toBe(4);
  });
});

describe('options in a build without __DEV__', () => {
  const globals = globalThis as unknown as { __DEV__: boolean };
  const originalDev = globals.__DEV__;

  beforeEach(() => {
    globals.__DEV__ = false;
  });

  afterEach(() => {
    globals.__DEV__ = originalDev;
  });

  it('saves a changed option, and the next launch reads it', async () => {
    const storage = new MemoryStorage();
    const first = createAppServices({ storage });
    await first.options.load();
    await first.options.set({ ...first.options.get(), dragMinDistance: 15 });

    const second = createAppServices({ storage });
    await second.options.load();

    expect(second.options.get().dragMinDistance).toBe(15);
  });

  it('carries the fields it does not know through a load and a save', async () => {
    const storage = new MemoryStorage();
    await storage.setItem(
      '@solitaire-associations/options',
      JSON.stringify({
        version: 1,
        data: {
          ...DEFAULT_CORE_OPTIONS,
          dragMinDistance: 15,
          placeSound: 'marimba',
          boardStyle: '3d',
        },
      }),
    );
    const services = createAppServices({ storage });

    await services.options.load();

    const kept = {
      ...DEFAULT_CORE_OPTIONS,
      dragMinDistance: 15,
      placeSound: 'marimba',
      boardStyle: '3d',
    };
    expect(services.options.get()).toEqual(kept);

    await services.options.set({ ...services.options.get(), undoDepth: 9 });

    expect(JSON.parse((await storage.getItem(STORAGE_KEYS.options)) ?? '')).toEqual({
      version: OPTIONS_VERSION,
      data: { ...kept, undoDepth: 9 },
    });
  });

  it('loads the saved English bank', async () => {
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

  describe('word bank', () => {
    it.each([
      ['english-large', largeBank],
      ['english-huge', hugeBank],
    ] as const)('loads the %s bank when the Word bank setting names it', async (id, file) => {
      const services = createAppServices({ storage: new MemoryStorage() });
      const english = withLanguage(services.playerSettings.get(), 'en');
      await services.playerSettings.set(withWordBank(english, id));

      const bank = await services.wordBank.load();

      expect(bank.categories).toHaveLength(file.categories.length);
    });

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

    it('uses the huge German bank by default', async () => {
      const services = createAppServices({ storage: new MemoryStorage() });

      const bank = await services.wordBank.load();

      expect(bank.language).toBe('de');
      expect(bank.categories).toHaveLength(germanHugeBank.categories.length);
      expect(bank.categories[0].name).toBe('Früchte');
    });

    it('follows the Language setting: the huge English bank after switching to English', async () => {
      const services = createAppServices({ storage: new MemoryStorage() });
      await services.playerSettings.set(withLanguage(services.playerSettings.get(), 'en'));

      const bank = await services.wordBank.load();

      expect(bank.language).toBe('en');
      expect(bank.categories).toHaveLength(hugeBank.categories.length);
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

      const english = new Set(hugeBank.categories.flatMap((category) => category.words));
      const words = level.cards.filter((card) => card.type === 'word');
      expect(words.length).toBeGreaterThan(0);
      expect(words.every((card) => english.has(card.text))).toBe(true);
    });
  });
});
