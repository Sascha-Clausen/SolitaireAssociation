import type { StoredOptions } from '../options/stored-options';

/**
 * Keeps the advanced settings in their own entry (`docs/level-format.md` §8). `load` reads
 * them field by field and returns `null` when no usable entry is stored.
 */
export interface OptionsRepository {
  load(): Promise<StoredOptions | null>;
  save(options: StoredOptions): Promise<void>;
}
