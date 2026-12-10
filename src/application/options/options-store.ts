import type { SessionLogger } from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { OptionsRepository } from '../ports/options-repository';
import { DEFAULT_APP_OPTIONS, type AppOptions } from './app-options';

/**
 * The running app's options (`docs/architecture.md` §4, Options). Code reads `get()` when a unit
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
  let current: AppOptions = { ...DEFAULT_APP_OPTIONS, ...initial };
  let changedBeforeLoad = false;
  let loading: Promise<void> | null = null;
  let saving: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const apply = (next: AppOptions) => {
    current = next;
    listeners.forEach((listener) => listener());
  };

  const readSaved = async () => {
    if (repository === null) {
      return;
    }
    try {
      const saved = await repository.load();
      if (saved !== null && !changedBeforeLoad) {
        apply(saved);
      }
    } catch (error) {
      reportPersistenceFailure(logger, 'loadOptions', error);
    }
  };

  return {
    get: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    set: (next) => {
      changedBeforeLoad = true;
      apply(next);
      if (repository === null) {
        return Promise.resolve();
      }
      saving = saving.then(async () => {
        try {
          await repository.save(next);
        } catch (error) {
          reportPersistenceFailure(logger, 'saveOptions', error);
        }
      });
      return saving;
    },
    load: () => {
      loading ??= readSaved();
      return loading;
    },
  };
}
