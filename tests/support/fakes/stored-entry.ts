import { readSaveEnvelope, encodeSaveEnvelope } from '@/infrastructure/repositories/save-envelope';
import type { MemoryStorage } from '@tests/support/fakes/memory-storage';

/** One versioned entry in a `MemoryStorage`, for tests that seed or inspect what the app stores. */
export class StoredEntry<T> {
  constructor(
    private readonly storage: MemoryStorage,
    private readonly key: string,
    private readonly version: number,
    /** Throws for a value the app would discard, so a bad fixture fails where it is seeded. */
    private readonly check: (value: T) => void = () => undefined,
  ) {}

  /** What storage holds now, or `null`. Every read returns a new object. */
  get saved(): T | null {
    const envelope = readSaveEnvelope(this.storage.read(this.key) ?? null, [this.version]);
    return (envelope?.data ?? null) as T | null;
  }

  /** Seeds the entry without counting as a write of the app. */
  set saved(value: T | null) {
    if (value === null) {
      this.storage.remove(this.key);
    } else {
      this.check(value);
      this.storage.write(this.key, encodeSaveEnvelope(this.version, value));
    }
  }

  get writeCount(): number {
    return this.storage.writeCounts.get(this.key) ?? 0;
  }

  get readCount(): number {
    return this.storage.readCounts.get(this.key) ?? 0;
  }
}
