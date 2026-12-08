import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { systemGenerationClock } from '@/infrastructure/clock/system-generation-clock';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { buildShippedLevelSolution } from '@tests/support/fixtures/shipped-level-solutions';
import { RecordingLogger } from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

describe('composition root', () => {
  it('loads a shipped level, saves every action, and restores the game', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage });
    const session = services.createSession();

    const loaded = await session.load('level-001');
    expect(loaded.restored).toBe(false);
    expect(loaded.level.id).toBe('level-001');

    const { actions } = buildShippedLevelSolution(loaded.level);
    let finalResult: Awaited<ReturnType<typeof session.dispatch>> | undefined;
    for (const action of actions) {
      finalResult = await session.dispatch(action);
    }

    expect(finalResult?.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(storage.read(STORAGE_KEYS.game)).toBeDefined();
    await expect(services.progress.load()).resolves.toEqual({
      completedLevelIds: ['level-001'],
    });

    const secondSession = services.createSession();
    const restored = await secondSession.load('level-001');

    expect(restored.restored).toBe(true);
    expect(restored.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });

  it('starts fresh when the game save is corrupt without losing progress', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage });
    const session = services.createSession();
    const loaded = await session.load('level-001');
    const { actions } = buildShippedLevelSolution(loaded.level);
    for (const action of actions) {
      await session.dispatch(action);
    }

    storage.write(STORAGE_KEYS.game, '{corrupt');

    const freshSession = services.createSession();
    const result = await freshSession.load('level-001');

    expect(result.restored).toBe(false);
    expect(result.state.status).toBe(GAME_STATUS.PLAYING);
    await expect(services.progress.load()).resolves.toEqual({
      completedLevelIds: ['level-001'],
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

  it('creates a generated game that a new session restores', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), seedSource: () => 7 });

    const result = await services.createGeneratedGame('easy');

    expect(result).toEqual({ levelId: 'gen-easy-7', failures: [] });
    const loaded = await services.createSession().load('gen-easy-7');
    expect(loaded.restored).toBe(true);
  });

  it('reports a failed save of a generated game through the injected logger', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, seedSource: () => 7, logger });
    const error = new Error('write failed');
    storage.failSet = error;

    const result = await services.createGeneratedGame('easy');

    expect(result).toEqual({
      levelId: 'gen-easy-7',
      failures: [{ operation: 'saveGame', error }],
    });
    expect(logger.warnings).toEqual([{ message: 'Failed to saveGame.', error }]);
  });

  it('surfaces persistence failures through the injected logger', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, logger });
    const session = services.createSession();
    await session.load('level-001');

    const error = new Error('write failed');
    storage.failSet = error;
    const result = await session.dispatch({ type: 'DRAW_CARD' });

    expect(result.state.movesRemaining).toBe(79);
    expect(result.failures).toEqual([{ operation: 'saveGame', error }]);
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

    const result = await services.createSession().load('level-001');

    expect(result.restored).toBe(false);
    expect(warnings).toEqual(['Discarded an invalid saved game.']);
  });

  it('logs persistence failures through the default console logger', async () => {
    const storage = new MemoryStorage();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const services = createAppServices({ storage });
      const session = services.createSession();
      await session.load('level-001');
      storage.failSet = new Error('write failed');

      await session.dispatch({ type: 'DRAW_CARD' });

      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith('Failed to saveGame.', expect.any(Error));
    } finally {
      warn.mockRestore();
    }
  });

  it('creates a Custom game that a new session restores', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), seedSource: () => 7 });

    const result = await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({ levelId: 'gen-custom-7', failures: [] });
    const loaded = await services.createSession().load('gen-custom-7');
    expect(loaded.restored).toBe(true);
  });

  it('saves the Custom settings and loads them again after a restart', async () => {
    const storage = new MemoryStorage();
    const settings: CustomSettings = { ...DEFAULT_CUSTOM_SETTINGS, drawChance: 60, slack: 40 };
    const services = createAppServices({ storage, seedSource: () => 1 });

    await expect(services.createCustomGame(settings)).resolves.toMatchObject({ failures: [] });

    const restarted = createAppServices({ storage });
    await expect(restarted.loadCustomSettings()).resolves.toEqual({ settings, failures: [] });
  });

  it('loads the starting Custom settings when none are saved', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    await expect(services.loadCustomSettings()).resolves.toEqual({
      settings: DEFAULT_CUSTOM_SETTINGS,
      failures: [],
    });
  });

  it('uses the system generation clock for the Custom search', () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    expect(services.clock).toBe(systemGenerationClock);
  });

  it('lists a failed Custom settings save, logs it, and still makes the level', async () => {
    const storage = new MemoryStorage();
    const logger = new RecordingLogger();
    const services = createAppServices({ storage, seedSource: () => 7, logger });
    const error = new Error('write failed');
    storage.failSet = error;

    const result = await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);

    expect(result).toEqual({
      levelId: 'gen-custom-7',
      failures: [
        { operation: 'saveCustomSettings', error },
        { operation: 'saveGame', error },
      ],
    });
    expect(logger.warnings).toEqual([
      { message: 'Failed to saveCustomSettings.', error },
      { message: 'Failed to saveGame.', error },
    ]);
  });
});
