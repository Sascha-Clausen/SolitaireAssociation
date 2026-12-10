import { readAppOptions, type AppOptions } from '@/application/options/app-options';
import type { OptionsRepository } from '@/application/ports/options-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  OPTIONS_VERSION,
  STORAGE_KEYS,
} from './save-envelope';

/**
 * Stores the development options under their own key. A missing, corrupt or other-version entry
 * reads as `null`; a stored entry is read field by field (`readAppOptions`).
 */
export class AsyncStorageOptionsRepository implements OptionsRepository {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = asyncStorageAdapter) {
    this.storage = storage;
  }

  async load(): Promise<AppOptions | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.options);
    const data = decodeSaveEnvelope(raw, OPTIONS_VERSION);
    return data === null ? null : readAppOptions(data);
  }

  async save(options: AppOptions): Promise<void> {
    await this.storage.setItem(STORAGE_KEYS.options, encodeSaveEnvelope(OPTIONS_VERSION, options));
  }
}
