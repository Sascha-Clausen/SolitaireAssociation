import { readStoredOptions, type StoredOptions } from '@/application/options/stored-options';
import type { OptionsRepository } from '@/application/ports/options-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { OPTIONS_VERSION, STORAGE_KEYS } from './save-envelope';

/**
 * Stores the advanced settings under their own key. A missing, corrupt or other-version entry
 * reads as `null`; a stored entry is read field by field (`readStoredOptions`).
 */
export class AsyncStorageOptionsRepository implements OptionsRepository {
  private readonly envelope;

  constructor(storage?: KeyValueStorage) {
    this.envelope = createEnvelopeRepository<StoredOptions>({
      storage,
      key: STORAGE_KEYS.options,
      version: OPTIONS_VERSION,
      decode: readStoredOptions,
    });
  }

  load(): Promise<StoredOptions | null> {
    return this.envelope.load();
  }

  save(value: StoredOptions): Promise<void> {
    return this.envelope.save(value);
  }
}
