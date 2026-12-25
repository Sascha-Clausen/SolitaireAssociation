import { CustomGenerationTimedOutError, GenerationCancelledError } from '@/application/errors';
import { generateLevel } from '@/domain/generation/generate-level';
import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import type { WordBank } from '@/domain/generation/word-bank';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { systemGenerationClock } from '@/infrastructure/clock/system-generation-clock';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import {
  FakeGenerationClock,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

describe('composition root', () => {
  it('plays a generated game to the end, saves every action, and restores the game', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, seedSource: () => 7 });
    const { levelId } = await services.createGeneratedGame('easy');
    const session = services.createSession();

    const loaded = await session.load(levelId);
    expect(loaded.restored).toBe(false);
    expect(loaded.level.id).toBe(levelId);

    const generated = generateLevel(7, 'easy', await services.wordBank.load());
    if (!generated.ok) throw new Error(generated.reason);
    let finalResult: Awaited<ReturnType<typeof session.dispatch>> | undefined;
    for (const action of generated.solution) {
      finalResult = await session.dispatch(action);
    }

    expect(finalResult?.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(storage.read(STORAGE_KEYS.game)).toBeDefined();

    const restored = await services.createSession().load(levelId);

    expect(restored.restored).toBe(true);
    expect(restored.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });

  it('leaves the stored game save untouched while a practice table is played', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, seedSource: () => 7 });
    const { levelId } = await services.createGeneratedGame('easy');
    await services.createSession().load(levelId);
    await services.loadActiveSave();
    const before = storage.read(STORAGE_KEYS.game);
    const writes = storage.writeCounts.get(STORAGE_KEYS.game);

    const practice = services.createPracticeSession();
    await practice.load('practice');
    practice.dispatch({ type: 'DRAW_CARD' });
    practice.restart();
    practice.dispatch({ type: 'DRAW_CARD' });
    await practice.flush();
    await services.loadActiveSave();

    expect(before).toBeDefined();
    expect(storage.read(STORAGE_KEYS.game)).toBe(before);
    expect(storage.writeCounts.get(STORAGE_KEYS.game)).toBe(writes);
  });

  it('rebuilds a generated level from its ID when the game save is corrupt', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, seedSource: () => 7 });
    const { levelId } = await services.createGeneratedGame('easy');
    await services.loadActiveSave();
    storage.write(STORAGE_KEYS.game, '{corrupt');

    const result = await createAppServices({ storage }).createSession().load(levelId);

    expect(result.restored).toBe(false);
    expect(result.level.id).toBe(levelId);
    expect(result.state.status).toBe(GAME_STATUS.PLAYING);
  });

  it('reports any other level ID as not found', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    await expect(services.createSession().load('level-001')).rejects.toMatchObject({
      name: 'LevelNotFoundError',
    });
  });

  it('wires the bundled word bank and a 32-bit seed source', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    const wordBank = await services.wordBank.load();
    expect(wordBank.categories.length).toBeGreaterThanOrEqual(30);

    const random = jest.spyOn(Math, 'random');
    try {
      random
        .mockReturnValueOnce(0)
        .mockReturnValueOnce(0.5)
        .mockReturnValueOnce(1 - 2 ** -53);

      expect(services.seedSource()).toBe(0);
      expect(services.seedSource()).toBe(2 ** 31);
      expect(services.seedSource()).toBe(2 ** 32 - 1);
    } finally {
      random.mockRestore();
    }
  });

  it('accepts an injected seed source', () => {
    const seedSource = () => 42;

    const services = createAppServices({ storage: new MemoryStorage(), seedSource });

    expect(services.seedSource).toBe(seedSource);
  });

  it('passes a cancellation signal on to both generating requests', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), seedSource: () => 7 });
    await services.createGeneratedGame('easy');
    const before = await services.loadActiveSave();
    const controller = new AbortController();
    controller.abort();

    await expect(services.createGeneratedGame('hard', controller.signal)).rejects.toBeInstanceOf(
      GenerationCancelledError,
    );
    await expect(
      services.createCustomGame(DEFAULT_CUSTOM_SETTINGS, controller.signal),
    ).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(await services.loadActiveSave()).toEqual(before);
  });

  it('creates a generated game that a new session restores', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, seedSource: () => 7 });

    const result = await services.createGeneratedGame('easy');

    expect(result).toEqual({ levelId: 'gen-easy-7' });
    await services.loadActiveSave();
    const loaded = await createAppServices({ storage }).createSession().load('gen-easy-7');
    expect(loaded.restored).toBe(true);
  });

  it('reports a failed save of a generated game through the injected logger', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, seedSource: () => 7, logger });
    const error = new Error('write failed');
    storage.failSet = error;

    const result = await services.createGeneratedGame('easy');
    await new Promise((resolve) => setImmediate(resolve));

    expect(result).toEqual({ levelId: 'gen-easy-7' });
    expect(logger.warnings).toEqual([{ message: 'Failed to saveGame.', error }]);
  });

  it('surfaces persistence failures through the injected logger', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, logger });
    const session = services.createSession();
    const { level } = await session.load('gen-easy-7');

    const error = new Error('write failed');
    storage.failSet = error;
    const result = await session.dispatch({ type: 'DRAW_CARD' });
    await new Promise((resolve) => setImmediate(resolve));

    expect(result.state.movesRemaining).toBe(level.moves - 1);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('reports a discarded invalid game save through the injected logger', async () => {
    const storage = new MemoryStorage();
    const warnings: string[] = [];
    const services = createAppServices({
      storage,
      logger: {
        warn: (message) => {
          warnings.push(message);
        },
      },
    });
    storage.write(STORAGE_KEYS.game, JSON.stringify({ version: 2, data: { level: null } }));

    const result = await services.createSession().load('gen-easy-7');

    expect(result.restored).toBe(false);
    expect(warnings).toEqual(['Discarded an invalid saved game.']);
  });

  it('logs persistence failures through the default console logger', async () => {
    const storage = new MemoryStorage();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const services = createAppServices({ storage });
      const session = services.createSession();
      await session.load('gen-easy-7');
      storage.failSet = new Error('write failed');

      await session.dispatch({ type: 'DRAW_CARD' });
      await new Promise((resolve) => setImmediate(resolve));

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('Failed to saveGame.', expect.any(Error));
    } finally {
      warn.mockRestore();
    }
  });

  it('creates a Custom game that a new session restores', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, seedSource: () => 7 });

    const result = await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({ levelId: 'gen-custom-7' });
    await services.loadActiveSave();
    const loaded = await createAppServices({ storage }).createSession().load('gen-custom-7');
    expect(loaded.restored).toBe(true);
  });

  it('saves the Custom settings and loads them again after a restart', async () => {
    const storage = new MemoryStorage();
    const settings: CustomSettings = { ...DEFAULT_CUSTOM_SETTINGS, drawChance: 60, slack: 40 };
    const services = createAppServices({ storage, seedSource: () => 1 });

    await expect(services.createCustomGame(settings)).resolves.toEqual({ levelId: 'gen-custom-1' });

    const restarted = createAppServices({ storage });
    await expect(restarted.loadCustomSettings()).resolves.toEqual(settings);
  });

  it('loads the starting Custom settings when none are saved', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    await expect(services.loadCustomSettings()).resolves.toEqual(DEFAULT_CUSTOM_SETTINGS);
  });

  it('uses the system generation clock for the Custom search', () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    expect(services.clock).toBe(systemGenerationClock);
  });

  it('logs a failed Custom settings save and still makes the level', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, seedSource: () => 7, logger });
    const error = new Error('write failed');
    storage.failSet = error;

    const result = await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);
    await new Promise((resolve) => setImmediate(resolve));

    expect(result).toEqual({ levelId: 'gen-custom-7' });
    expect(logger.warnings).toEqual([
      { message: 'Failed to saveCustomSettings.', error },
      { message: 'Failed to saveGame.', error },
    ]);
  });

  it('loads the active save, or null when none is saved', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), seedSource: () => 7 });
    await expect(services.loadActiveSave()).resolves.toBeNull();

    await services.createGeneratedGame('easy');
    const saved = await services.loadActiveSave();
    expect(saved?.level.id).toBe('gen-easy-7');
  });

  it('gives an injected clock to the Custom search', async () => {
    const clock = new FakeGenerationClock(5000);
    const services = createAppServices({ storage: new MemoryStorage(), clock });

    await expect(
      services.createCustomGame({ ...DEFAULT_CUSTOM_SETTINGS, minSolutionLength: 400 }),
    ).rejects.toBeInstanceOf(CustomGenerationTimedOutError);
    expect(clock.yields).toBeGreaterThan(0);
  });

  it('loads the injected word bank that the Word bank setting names', async () => {
    const german: WordBank = { ...TEST_WORD_BANK, language: 'de' };
    const services = createAppServices({
      storage: new MemoryStorage(),
      wordBanks: {
        german: new InMemoryWordBankRepository(german),
        'german-large': new InMemoryWordBankRepository(german),
        'german-huge': new InMemoryWordBankRepository(german),
        english: new InMemoryWordBankRepository(TEST_WORD_BANK),
        'english-large': new InMemoryWordBankRepository(TEST_WORD_BANK),
        'english-huge': new InMemoryWordBankRepository(TEST_WORD_BANK),
      },
    });

    expect(await services.wordBank.load()).toBe(german);
    await services.playerSettings.set({ ...services.playerSettings.get(), wordBank: 'english' });
    expect(await services.wordBank.load()).toBe(TEST_WORD_BANK);
  });
});
