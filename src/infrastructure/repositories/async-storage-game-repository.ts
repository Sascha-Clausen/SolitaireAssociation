import type { GameRepository } from '@/application/ports/game-repository';
import type { GameState } from '@/domain/models/game-state';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  GAME_SAVE_VERSION,
  STORAGE_KEYS,
} from './save-envelope';

/**
 * Stores the single active game save in AsyncStorage behind a versioned envelope.
 *
 * The stored value is the raw game state, so the application layer can validate it against the
 * level definition before restoring it. Missing, malformed, and version-mismatched saves read as
 * `null`, which makes the application fall back to a fresh game.
 */
export class AsyncStorageGameRepository implements GameRepository {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = asyncStorageAdapter) {
    this.storage = storage;
  }

  async load(): Promise<unknown | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.game);
    return decodeSaveEnvelope(raw, GAME_SAVE_VERSION);
  }

  async save(state: GameState): Promise<void> {
    await this.storage.setItem(STORAGE_KEYS.game, encodeSaveEnvelope(GAME_SAVE_VERSION, state));
  }

  async clear(): Promise<void> {
    await this.storage.removeItem(STORAGE_KEYS.game);
  }
}
