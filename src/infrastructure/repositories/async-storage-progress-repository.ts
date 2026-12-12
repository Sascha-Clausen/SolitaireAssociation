import {
  EMPTY_PLAYER_PROGRESS,
  type PlayerProgress,
  type ProgressRepository,
} from '@/application/ports/progress-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { PROGRESS_SAVE_VERSION, STORAGE_KEYS } from './save-envelope';

function parsePlayerProgress(data: unknown): PlayerProgress {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return EMPTY_PLAYER_PROGRESS;
  }

  const completedLevelIds = (data as { readonly completedLevelIds?: unknown }).completedLevelIds;
  if (!Array.isArray(completedLevelIds)) {
    return EMPTY_PLAYER_PROGRESS;
  }

  const validIds = completedLevelIds.filter(
    (levelId): levelId is string => typeof levelId === 'string' && levelId.trim().length > 0,
  );

  return { completedLevelIds: Array.from(new Set(validIds)) };
}

/**
 * Stores completed-level progress under its own key, separate from the active game save.
 *
 * A corrupt game save therefore cannot erase progress. Missing, malformed, and
 * version-mismatched progress documents read as empty progress instead of crashing.
 */
export class AsyncStorageProgressRepository implements ProgressRepository {
  private readonly envelope;

  constructor(storage?: KeyValueStorage) {
    this.envelope = createEnvelopeRepository<PlayerProgress>({
      storage,
      key: STORAGE_KEYS.progress,
      version: PROGRESS_SAVE_VERSION,
      decode: parsePlayerProgress,
    });
  }

  async load(): Promise<PlayerProgress> {
    return (await this.envelope.load()) ?? EMPTY_PLAYER_PROGRESS;
  }

  save(progress: PlayerProgress): Promise<void> {
    return this.envelope.save(progress);
  }
}
