import { createPersistedStore } from '../persisted-store';
import type { SessionLogger } from '../game-session-types';
import type { OptionsRepository } from '../ports/options-repository';
import { DEFAULT_APP_OPTIONS, type AppOptions } from './app-options';

/**
 * The running app's options (`docs/adr/0011-development-only-tuning.md`). Code reads `get()` when a unit
 * of work starts, never at import, so a change applies from the next request, undo or render.
 */
export type OptionsStore = {
  readonly get: () => AppOptions;
  /** Calls the listener after every change; returns the unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Applies the options at once, notifies, then saves. Saves run in order; a failure is logged. */
  readonly set: (next: AppOptions) => Promise<void>;
  /** Reads the saved options once. Later calls return the same promise. */
  readonly load: () => Promise<void>;
};

export type CreateOptionsStoreDependencies = {
  /** `null` keeps the options in memory only, as in a release build. */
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
