import { createPersistedStore, type PersistedStore } from '../persisted-store';
import type { SessionLogger } from '../game-session-types';
import type { OptionsRepository } from '../ports/options-repository';
import { DEFAULT_APP_OPTIONS, type AppOptions } from './app-options';

/**
 * The running app's options, the Advanced settings
 * (`docs/adr/0040-advanced-settings-are-for-every-player.md`). Code reads `get()` when a unit of
 * work starts, never at import, so a change applies from the next request, undo or render.
 */
export type OptionsStore = PersistedStore<AppOptions>;

export type CreateOptionsStoreDependencies = {
  /** `null` keeps the options in memory only, as in tests. */
  readonly repository: OptionsRepository | null;
  readonly logger?: SessionLogger;
  readonly initial?: Partial<AppOptions>;
};

export function createOptionsStore({
  repository,
  logger,
  initial,
}: CreateOptionsStoreDependencies): OptionsStore {
  return createPersistedStore<AppOptions>({
    initial: { ...DEFAULT_APP_OPTIONS, ...initial },
    repository,
    operations: { load: 'loadOptions', save: 'saveOptions' },
    logger,
  });
}
