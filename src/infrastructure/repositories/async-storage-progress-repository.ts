import {
  EMPTY_PLAYER_PROGRESS,
  type PlayerProgress,
  type ProgressRepository,
} from '@/application/ports/progress-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  PROGRESS_SAVE_VERSION,
  STORAGE_KEYS,
} from './save-envelope';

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
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = asyncStorageAdapter) {
    this.storage = storage;
  }

  async load(): Promise<PlayerProgress> {
    const raw = await this.storage.getItem(STORAGE_KEYS.progress);
    return parsePlayerProgress(decodeSaveEnvelope(raw, PROGRESS_SAVE_VERSION));
  }

  async save(progress: PlayerProgress): Promise<void> {
    await this.storage.setItem(
      STORAGE_KEYS.progress,
      encodeSaveEnvelope(PROGRESS_SAVE_VERSION, progress),
    );
  }
}
