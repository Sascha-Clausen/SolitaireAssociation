import {
  DuplicateLevelIdError,
  InvalidLevelError,
  JsonLevelRepository,
} from '@/infrastructure/repositories/json-level-repository';
import { createRawLevel, createValidLevel } from '@tests/support/fixtures/levels';

describe('JsonLevelRepository', () => {
  it('lists summaries sorted by level ID', async () => {
    const second = { ...createValidLevel(), id: 'level-002', name: 'Second Level' };
    const first = { ...createValidLevel(), id: 'level-001', name: 'First Level' };
    const repository = new JsonLevelRepository([second, first]);

    const summaries = await repository.list();

    expect(summaries).toEqual([
      { id: 'level-001', name: 'First Level', categoryCount: 2, moves: 20 },
      { id: 'level-002', name: 'Second Level', categoryCount: 2, moves: 20 },
    ]);
  });

  it('loads and validates a level by ID', async () => {
    const level = createValidLevel();
    const repository = new JsonLevelRepository([level]);

    const loaded = await repository.load(level.id);

    expect(loaded).toEqual(level);
  });

  it('returns the same parsed level on repeated loads', async () => {
    const repository = new JsonLevelRepository([createValidLevel()]);

    const first = await repository.load('level-test');
    const second = await repository.load('level-test');

    expect(second).toBe(first);
  });

  it('returns null for an unknown level ID', async () => {
    const repository = new JsonLevelRepository([createValidLevel()]);

    await expect(repository.load('level-missing')).resolves.toBeNull();
  });

  it('throws a structured error when a level is invalid on load', async () => {
    const raw = createRawLevel();
    raw.moves = 0;
    const repository = new JsonLevelRepository([raw]);

    await expect(repository.load('level-test')).rejects.toBeInstanceOf(InvalidLevelError);

    try {
      await repository.load('level-test');
    } catch (error) {
      expect(error).toBeInstanceOf(InvalidLevelError);
      const invalid = error as InvalidLevelError;
      expect(invalid.levelId).toBe('level-test');
      expect(invalid.issues).toEqual(
        expect.arrayContaining([expect.objectContaining({ code: 'LEVEL_MOVES_INVALID' })]),
      );
    }
  });

  it('throws when listing an invalid level instead of silently skipping it', async () => {
    const raw = createRawLevel();
    raw.name = '';
    const repository = new JsonLevelRepository([raw]);

    await expect(repository.list()).rejects.toBeInstanceOf(InvalidLevelError);
  });

  it('rejects duplicate level IDs at construction time', () => {
    const level = createValidLevel();

    expect(() => new JsonLevelRepository([level, level])).toThrow(DuplicateLevelIdError);
  });

  it('ignores raw entries without a usable ID when checking uniqueness', () => {
    expect(() => new JsonLevelRepository([null, 42, 'not-a-level'])).not.toThrow();
  });
});
