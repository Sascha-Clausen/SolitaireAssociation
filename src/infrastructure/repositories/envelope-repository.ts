import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import { decodeSaveEnvelope, encodeSaveEnvelope } from './save-envelope';

export type EnvelopeRepositoryOptions<T> = {
  readonly storage?: KeyValueStorage;
  readonly key: string;
  readonly version: number;
  /** Reads the envelope's data; `null` means the data is unusable. Not called for a missing entry. */
  readonly decode: (data: unknown) => T | null;
};

export type EnvelopeRepository<T> = {
  load(): Promise<T | null>;
  save(value: T): Promise<void>;
  clear(): Promise<void>;
};

/**
 * One versioned entry in key-value storage. A missing, corrupt or other-version entry reads as
 * `null`, as does data that `decode` rejects.
 */
export function createEnvelopeRepository<T>({
  storage = asyncStorageAdapter,
  key,
  version,
  decode,
}: EnvelopeRepositoryOptions<T>): EnvelopeRepository<T> {
  return {
    async load() {
      const data = decodeSaveEnvelope(await storage.getItem(key), version);
      return data === null ? null : decode(data);
    },
    async save(value) {
      await storage.setItem(key, encodeSaveEnvelope(version, value));
    },
    async clear() {
      await storage.removeItem(key);
    },
  };
}
