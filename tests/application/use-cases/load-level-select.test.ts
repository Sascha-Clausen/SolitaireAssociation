import { loadLevelSelect } from '@/application/use-cases/load-level-select';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import { initializeGameState } from '@/domain/services/game-initializer';
import { createValidLevel } from '@tests/support/fixtures/levels';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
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
    dependencies.games.failLoad = new Error('storage unavailable');
    dependencies.progress.failLoad = new Error('storage unavailable');

    const data = await loadLevelSelect(dependencies);

    expect(data.levels).toHaveLength(2);
    expect(data.completedCount).toBe(0);
    expect(data.continueLevelId).toBeNull();
  });
});
