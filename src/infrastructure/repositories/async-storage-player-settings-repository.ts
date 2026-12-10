import {
  readPlayerSettings,
  type PlayerSettings,
} from '@/application/player-settings/player-settings';
import type { PlayerSettingsRepository } from '@/application/ports/player-settings-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  PLAYER_SETTINGS_VERSION,
  STORAGE_KEYS,
} from './save-envelope';

/**
 * Stores the player settings under their own key. A missing, corrupt or other-version entry
 * reads as `null`; a stored entry is read field by field (`readPlayerSettings`).
 */
export class AsyncStoragePlayerSettingsRepository implements PlayerSettingsRepository {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = asyncStorageAdapter) {
    this.storage = storage;
  }

  async load(): Promise<PlayerSettings | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.playerSettings);
    const data = decodeSaveEnvelope(raw, PLAYER_SETTINGS_VERSION);
    return data === null ? null : readPlayerSettings(data);
  }

  async save(settings: PlayerSettings): Promise<void> {
    await this.storage.setItem(
      STORAGE_KEYS.playerSettings,
      encodeSaveEnvelope(PLAYER_SETTINGS_VERSION, settings),
    );
  }
}
