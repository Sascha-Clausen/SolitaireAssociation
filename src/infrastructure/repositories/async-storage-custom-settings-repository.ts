import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import {
  CUSTOM_SETTING_RANGES,
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettingKey,
  type CustomSettings,
  isValidCustomSettings,
} from '@/domain/generation/custom-settings';
import { isRecord } from '@/domain/models/validation';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { CUSTOM_SETTINGS_VERSION, STORAGE_KEYS } from './save-envelope';

const SETTING_KEYS = Object.keys(CUSTOM_SETTING_RANGES) as CustomSettingKey[];

/**
 * Reads the stored settings field by field: a field that is missing or invalid takes its starting
 * value, so an entry from before a setting existed keeps the values it has. A stored entry that
 * is not an object reads as `null`.
 */
function decodeSettings(data: unknown): CustomSettings | null {
  if (!isRecord(data)) {
    return null;
  }

  const stored = { ...DEFAULT_CUSTOM_SETTINGS } as Record<CustomSettingKey, number>;
  for (const key of SETTING_KEYS) {
    const candidate = { ...DEFAULT_CUSTOM_SETTINGS, [key]: data[key] };
    if (isValidCustomSettings(candidate)) {
      stored[key] = candidate[key];
    }
  }

  return stored;
}

/**
 * Stores the Custom generator's settings under their own key, apart from the game save and
 * progress. A missing, corrupt or other-version entry reads as `null`; a stored field that is missing or
 * invalid takes its starting value. The Custom screen saves every step, so writes can overlap: they
 * run in order, and a read waits for the writes before it.
 */
export class AsyncStorageCustomSettingsRepository implements CustomSettingsRepository {
  private readonly envelope;
  /** Settles when the last write has; it never rejects. */
  private writing: Promise<void> = Promise.resolve();

  constructor(storage?: KeyValueStorage) {
    this.envelope = createEnvelopeRepository<CustomSettings>({
      storage,
      key: STORAGE_KEYS.customSettings,
      version: CUSTOM_SETTINGS_VERSION,
      decode: decodeSettings,
    });
  }

  load(): Promise<CustomSettings | null> {
    return this.writing.then(() => this.envelope.load());
  }

  save(settings: CustomSettings): Promise<void> {
    const write = this.writing.then(() => this.envelope.save(settings));
    this.writing = write.catch(() => undefined);
    return write;
  }
}
