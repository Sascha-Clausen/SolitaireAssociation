import {
  readPlayerSettings,
  type PlayerSettings,
} from '@/application/player-settings/player-settings';
import type { PlayerSettingsRepository } from '@/application/ports/player-settings-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { PLAYER_SETTINGS_VERSION, STORAGE_KEYS } from './save-envelope';

/**
 * Stores the player settings under their own key. A missing, corrupt or other-version entry
 * reads as `null`; a stored entry is read field by field (`readPlayerSettings`).
 */
export class AsyncStoragePlayerSettingsRepository implements PlayerSettingsRepository {
  private readonly envelope;

  constructor(storage?: KeyValueStorage) {
    this.envelope = createEnvelopeRepository<PlayerSettings>({
      storage,
      key: STORAGE_KEYS.playerSettings,
      version: PLAYER_SETTINGS_VERSION,
      decode: readPlayerSettings,
    });
  }

  load(): Promise<PlayerSettings | null> {
    return this.envelope.load();
  }

  save(value: PlayerSettings): Promise<void> {
    return this.envelope.save(value);
  }
}
