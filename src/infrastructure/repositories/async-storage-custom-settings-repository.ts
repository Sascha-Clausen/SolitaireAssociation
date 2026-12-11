import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import { type CustomSettings, isValidCustomSettings } from '@/domain/generation/custom-settings';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { CUSTOM_SETTINGS_VERSION, STORAGE_KEYS } from './save-envelope';

/**
 * Stores the Custom generator's settings under their own key, apart from the game save and
 * progress. A missing, corrupt, other-version, or invalid entry reads as `null`.
 */
export class AsyncStorageCustomSettingsRepository implements CustomSettingsRepository {
  private readonly envelope;

  constructor(storage?: KeyValueStorage) {
    this.envelope = createEnvelopeRepository<CustomSettings>({
      storage,
      key: STORAGE_KEYS.customSettings,
      version: CUSTOM_SETTINGS_VERSION,
      decode: (data) => (isValidCustomSettings(data) ? data : null),
    });
  }

  load(): Promise<CustomSettings | null> {
    return this.envelope.load();
  }

  save(settings: CustomSettings): Promise<void> {
    return this.envelope.save(settings);
  }
}
