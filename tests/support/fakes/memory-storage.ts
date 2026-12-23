import type { KeyValueStorage } from '@/infrastructure/storage/key-value-storage';

/**
 * A small in-memory `KeyValueStorage` for tests.
 *
 * Failures are opt-in so tests can prove that storage errors propagate to the application layer
 * while the in-memory state stays usable.
 */
export class MemoryStorage implements KeyValueStorage {
  private readonly values = new Map<string, string>();

  failGet: Error | null = null;
  failSet: Error | null = null;
  failRemove: Error | null = null;

  /** Calls of the app per key, failed ones included. */
  readonly readCounts = new Map<string, number>();
  readonly writeCounts = new Map<string, number>();

  async getItem(key: string): Promise<string | null> {
    this.readCounts.set(key, (this.readCounts.get(key) ?? 0) + 1);
    if (this.failGet) {
      throw this.failGet;
    }
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.writeCounts.set(key, (this.writeCounts.get(key) ?? 0) + 1);
    if (this.failSet) {
      throw this.failSet;
    }
    this.values.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    if (this.failRemove) {
      throw this.failRemove;
    }
    this.values.delete(key);
  }

  read(key: string): string | undefined {
    return this.values.get(key);
  }

  write(key: string, value: string): void {
    this.values.set(key, value);
  }

  remove(key: string): void {
    this.values.delete(key);
  }

  clear(): void {
    this.values.clear();
  }
}
