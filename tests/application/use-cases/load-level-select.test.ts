import { loadLevelSelect } from '@/application/use-cases/load-level-select';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import { initializeGameState } from '@/domain/services/game-initializer';
import { createValidLevel } from '@tests/support/fixtures/levels';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

function saveFor(levelId: string): GameSaveV2 {
  const level = { ...createValidLevel(), id: levelId };
  return { level, generation: null, state: initializeGameState(level) };
}

function createDependencies(options: {
  completedLevelIds?: readonly string[];
  saved?: GameSaveV2;
}) {
  const level = createValidLevel();
  const second = { ...createValidLevel(), id: 'level-test-2', name: 'Second Test Level' };
  const levels = new InMemoryLevelRepository([second, level]);
  const games = new InMemoryGameRepository(options.saved ?? null);
  const progress = new InMemoryProgressRepository({
    completedLevelIds: options.completedLevelIds ?? [],
  });

  return { levels, games, progress };
}

describe('loadLevelSelect', () => {
  it('lists levels with completion flags and counts', async () => {
    const dependencies = createDependencies({ completedLevelIds: ['level-test'] });

    const data = await loadLevelSelect(dependencies);

    expect(data.totalCount).toBe(2);
    expect(data.completedCount).toBe(1);
    expect(data.levels).toEqual([
      expect.objectContaining({ id: 'level-test', completed: true }),
      expect.objectContaining({ id: 'level-test-2', completed: false }),
    ]);
    expect(data.completedLevelIds).toEqual(['level-test']);
  });

  it('offers Continue for the level in the active save', async () => {
    const dependencies = createDependencies({ saved: saveFor('level-test-2') });

    const data = await loadLevelSelect(dependencies);

    expect(data.continueLevelId).toBe('level-test-2');
    expect(data.continueLevelName).toBe('Second Test Level');
  });

  it('ignores a save for a completed level', async () => {
    const dependencies = createDependencies({
      completedLevelIds: ['level-test-2'],
      saved: saveFor('level-test-2'),
    });

    const data = await loadLevelSelect(dependencies);

    expect(data.continueLevelId).toBeNull();
    expect(data.continueLevelName).toBeNull();
  });

  it('ignores a save whose level is not shipped', async () => {
    const dependencies = createDependencies({ saved: saveFor('level-missing') });

    const data = await loadLevelSelect(dependencies);

    expect(data.continueLevelId).toBeNull();
  });

  it('still lists levels when storage reads fail', async () => {
    const dependencies = createDependencies({});
    const gamesError = new Error('games storage unavailable');
    const progressError = new Error('progress storage unavailable');
    dependencies.games.failLoad = gamesError;
    dependencies.progress.failLoad = progressError;
    const logger = new RecordingLogger();

    const data = await loadLevelSelect({ ...dependencies, logger });

    expect(data.levels).toHaveLength(2);
    expect(data.completedCount).toBe(0);
    expect(data.continueLevelId).toBeNull();
    expect(logger.warnings).toHaveLength(2);
    expect(logger.warnings).toEqual(
      expect.arrayContaining([
        { message: 'Failed to loadProgress.', error: progressError },
        { message: 'Failed to loadGame.', error: gamesError },
      ]),
    );
  });
});
