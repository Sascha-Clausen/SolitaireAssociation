import type { LevelDefinition } from '@/domain/models/level-definition';
import { AsyncStorageGameRepository } from '@/infrastructure/repositories/async-storage-game-repository';
import type { KeyValueStorage } from '@/infrastructure/storage/key-value-storage';
import { createBloomFixture, createEngineFixture } from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';

/**
 * Saves a fresh game of `level` into `storage`, the way every game starts. Returns the level, whose
 * ID a session loads.
 */
export async function seedGame(
  storage: KeyValueStorage,
  level: LevelDefinition,
): Promise<LevelDefinition> {
  await new AsyncStorageGameRepository(storage).save(savedGame(level));
  return level;
}

/** The engine fixture level, seeded (`seedGame`). */
export function seedEngineGame(storage: KeyValueStorage): Promise<LevelDefinition> {
  return seedGame(storage, createEngineFixture().level);
}

/** The "First Bloom" fixture level, seeded (`seedGame`): the one the whole-board tests play. */
export function seedBloomGame(storage: KeyValueStorage): Promise<LevelDefinition> {
  return seedGame(storage, createBloomFixture().level);
}
