import type { PersistenceOperation, SessionLogger } from './game-session-types';
import { reportPersistenceFailure } from './persistence';

/** The saved entry behind a store. `load` returns `null` when no usable entry is stored. */
export type PersistedValueRepository<T> = {
  load(): Promise<T | null>;
  save(value: T): Promise<void>;
};

export type PersistedStore<T> = {
  readonly get: () => T;
  /** Calls the listener after every change; returns the unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Applies the value at once, notifies, then saves. Saves run in order; a failure is logged. */
  readonly set: (next: T) => Promise<void>;
  /** Reads the saved value once. Later calls return the same promise. */
  readonly load: () => Promise<void>;
};

export type CreatePersistedStoreDependencies<T> = {
  readonly initial: T;
  /** `null` keeps the value in memory only. */
  readonly repository: PersistedValueRepository<T> | null;
  readonly operations: {
    readonly load: PersistenceOperation;
    readonly save: PersistenceOperation;
  };
  readonly logger?: SessionLogger;
};

/**
 * The shared store behind the options and player settings. `get()` is read when work starts,
 * `set` applies at once and saves in order, and a late load never overwrites a set.
 */
export function createPersistedStore<T>({
  initial,
  repository,
  operations,
  logger,
}: CreatePersistedStoreDependencies<T>): PersistedStore<T> {
  let current: T = initial;
  let changedBeforeLoad = false;
  let loading: Promise<void> | null = null;
  let saving: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();

  const apply = (next: T) => {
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
      reportPersistenceFailure(logger, operations.load, error);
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
          reportPersistenceFailure(logger, operations.save, error);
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
