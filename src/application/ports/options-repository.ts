import type { AppOptions } from '../options/app-options';

/**
 * Keeps the development options in their own entry (`docs/level-format.md` §10). `load` reads
 * them field by field and returns `null` when no usable entry is stored.
 */
export interface OptionsRepository {
  load(): Promise<AppOptions | null>;
  save(options: AppOptions): Promise<void>;
}
