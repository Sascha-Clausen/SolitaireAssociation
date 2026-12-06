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

  async getItem(key: string): Promise<string | null> {
    if (this.failGet) {
      throw this.failGet;
    }
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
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

  clear(): void {
    this.values.clear();
  }
}
