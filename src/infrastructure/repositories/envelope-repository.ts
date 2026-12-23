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
  /** Writes only the newest value among the saves still waiting for their turn. */
  readonly newestOnly?: boolean;
};

export type EnvelopeRepository<T> = {
  load(): Promise<T | null>;
  save(value: T): Promise<void>;
  clear(): Promise<void>;
};

/**
 * One versioned entry in key-value storage. A missing, corrupt or unreadable-version entry reads as
 * `null`, as does data that `decode` rejects. Writes take effect in call order, and a read waits
 * for the writes before it.
 */
export function createEnvelopeRepository<T>({
  storage = asyncStorageAdapter,
  key,
  version,
  readableVersions = [version],
  decode,
  newestOnly = false,
}: EnvelopeRepositoryOptions<T>): EnvelopeRepository<T> {
  /** Settles when the last queued write has; it never rejects. */
  let lastWrite: Promise<void> = Promise.resolve();
  /** The queued save that a newer value may still replace. */
  let waiting: { readonly save: { value: T }; readonly written: Promise<void> } | null = null;

  const enqueue = (write: () => Promise<void>): Promise<void> => {
    const written = lastWrite.then(write);
    lastWrite = written.catch(() => undefined);
    return written;
  };

  return {
    async load() {
      await lastWrite;
      const envelope = readSaveEnvelope(await storage.getItem(key), readableVersions);
      return envelope === null || envelope.data === null
        ? null
        : decode(envelope.data, envelope.version);
    },
    save(value) {
      if (waiting !== null) {
        waiting.save.value = value;
        return waiting.written;
      }

      const save = { value };
      const written = enqueue(() => {
        if (waiting?.save === save) {
          waiting = null;
        }
        return storage.setItem(key, encodeSaveEnvelope(version, save.value));
      });
      waiting = newestOnly ? { save, written } : null;
      return written;
    },
    clear() {
      // A later save must run after this clear, so it may not join a save queued before it.
      waiting = null;
      return enqueue(() => storage.removeItem(key));
    },
  };
}
