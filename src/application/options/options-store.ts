import { createPersistedStore, type PersistedStore } from '../persisted-store';
import type { SessionLogger } from '../game-session-types';
import type { OptionsRepository } from '../ports/options-repository';
import { DEFAULT_CORE_OPTIONS, type StoredOptions } from './stored-options';

/**
 * The running app's options, the Advanced settings
 * (`docs/adr/0040-advanced-settings-are-for-every-player.md`). Code reads `get()` when a unit of
 * work starts, never at import, so a change applies from the next request, undo or render.
 */
export type OptionsStore = PersistedStore<StoredOptions>;

export type CreateOptionsStoreDependencies = {
  /** `null` keeps the options in memory only, as in tests. */
  readonly repository: OptionsRepository | null;
  readonly logger?: SessionLogger;
  readonly initial?: Partial<StoredOptions>;
};

export function createOptionsStore({
  repository,
  logger,
  initial,
}: CreateOptionsStoreDependencies): OptionsStore {
  return createPersistedStore<StoredOptions>({
    initial: { ...DEFAULT_CORE_OPTIONS, ...initial },
    repository,
    operations: { load: 'loadOptions', save: 'saveOptions' },
    logger,
  });
}
