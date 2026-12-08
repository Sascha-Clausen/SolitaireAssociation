import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import { type CustomSettings, isValidCustomSettings } from '@/domain/generation/custom-settings';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  CUSTOM_SETTINGS_VERSION,
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  STORAGE_KEYS,
} from './save-envelope';

/**
 * Stores the Custom generator's settings under their own key, apart from the game save and
 * progress. A missing, corrupt, other-version, or invalid entry reads as `null`.
 */
export class AsyncStorageCustomSettingsRepository implements CustomSettingsRepository {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = asyncStorageAdapter) {
    this.storage = storage;
  }

  async load(): Promise<CustomSettings | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.customSettings);
    const data = decodeSaveEnvelope(raw, CUSTOM_SETTINGS_VERSION);
    return isValidCustomSettings(data) ? data : null;
  }

  async save(settings: CustomSettings): Promise<void> {
    await this.storage.setItem(
      STORAGE_KEYS.customSettings,
      encodeSaveEnvelope(CUSTOM_SETTINGS_VERSION, settings),
    );
  }
}
