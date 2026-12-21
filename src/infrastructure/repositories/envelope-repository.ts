import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import { encodeSaveEnvelope, readSaveEnvelope } from './save-envelope';

export type EnvelopeRepositoryOptions<T> = {
  readonly storage?: KeyValueStorage;
  readonly key: string;
  /** The version `save` writes. */
  readonly version: number;
  /** The versions `load` reads; `version` alone when omitted. `decode` upgrades an older one. */
  readonly readableVersions?: readonly number[];
  /**
   * Reads the envelope's data, written in `version`; `null` means the data is unusable. Not
   * called for a missing entry.
   */
  readonly decode: (data: unknown, version: number) => T | null;
};

export type EnvelopeRepository<T> = {
  load(): Promise<T | null>;
  save(value: T): Promise<void>;
  clear(): Promise<void>;
};

/**
 * One versioned entry in key-value storage. A missing, corrupt or unreadable-version entry reads as
 * `null`, as does data that `decode` rejects.
 */
export function createEnvelopeRepository<T>({
  storage = asyncStorageAdapter,
  key,
  version,
  readableVersions = [version],
  decode,
}: EnvelopeRepositoryOptions<T>): EnvelopeRepository<T> {
  return {
    async load() {
      const envelope = readSaveEnvelope(await storage.getItem(key), readableVersions);
      return envelope === null || envelope.data === null
        ? null
        : decode(envelope.data, envelope.version);
    },
    async save(value) {
      await storage.setItem(key, encodeSaveEnvelope(version, value));
    },
    async clear() {
      await storage.removeItem(key);
    },
  };
}
