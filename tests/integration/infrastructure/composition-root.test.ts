import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { buildShippedLevelSolution } from '../../fixtures/shipped-level-solutions';
import { MemoryStorage } from '../../fakes/memory-storage';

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

  it('surfaces persistence failures through the injected logger', async () => {
    const storage = new MemoryStorage();
    const warnings: Array<{ message: string; error: unknown }> = [];
    const services = createAppServices({
      storage,
      logger: {
        warn: (message, error) => {
          warnings.push({ message, error });
        },
      },
    });
    const session = services.createSession();
    await session.load('level-001');

    const error = new Error('write failed');
    storage.failSet = error;
    const result = await session.dispatch({ type: 'DRAW_CARD' });

    expect(result.state.movesRemaining).toBe(79);
    expect(result.failures).toEqual([{ operation: 'saveGame', error }]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.error).toBe(error);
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
});
