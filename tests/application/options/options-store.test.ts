import { DEFAULT_APP_OPTIONS, type AppOptions } from '@/application/options/app-options';
import { createOptionsStore } from '@/application/options/options-store';
import type { OptionsRepository } from '@/application/ports/options-repository';

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function fakeRepository(stored: AppOptions | null = null) {
  const saved: AppOptions[] = [];
  const repository: OptionsRepository = {
    load: jest.fn(async () => stored),
    save: jest.fn(async (options: AppOptions) => {
      saved.push(options);
    }),
  };
  return { repository, saved };
}

const logger = () => ({ warn: jest.fn() });

describe('options store', () => {
  it('gives the defaults before loading', () => {
    const { repository } = fakeRepository({ ...DEFAULT_APP_OPTIONS, branchLimit: 3 });
    expect(createOptionsStore({ repository }).get()).toEqual(DEFAULT_APP_OPTIONS);
  });

  it('applies initial overrides over the defaults', () => {
    const store = createOptionsStore({ repository: null, initial: { undoMode: 'refund' } });
    expect(store.get()).toEqual({ ...DEFAULT_APP_OPTIONS, undoMode: 'refund' });
  });

  it('loads the saved options once and notifies subscribers', async () => {
    const stored = { ...DEFAULT_APP_OPTIONS, branchLimit: 3 };
    const { repository } = fakeRepository(stored);
    const store = createOptionsStore({ repository });
    const listener = jest.fn();
    store.subscribe(listener);

    await Promise.all([store.load(), store.load()]);

    expect(store.get()).toEqual(stored);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(repository.load).toHaveBeenCalledTimes(1);
  });

  it('keeps the current options when nothing is saved', async () => {
    const { repository } = fakeRepository(null);
    const store = createOptionsStore({ repository, initial: { candidateLimit: 2 } });
    await store.load();
    expect(store.get().candidateLimit).toBe(2);
  });

  it('keeps the current options and logs when loading fails', async () => {
    const log = logger();
    const repository: OptionsRepository = {
      load: jest.fn(async () => {
        throw new Error('disk');
      }),
      save: jest.fn(),
    };
    const store = createOptionsStore({ repository, logger: log });
    await expect(store.load()).resolves.toBeUndefined();
    expect(store.get()).toEqual(DEFAULT_APP_OPTIONS);
    expect(log.warn).toHaveBeenCalled();
  });

  it('loads nothing without a repository', async () => {
    const store = createOptionsStore({ repository: null });
    await expect(store.load()).resolves.toBeUndefined();
    expect(store.get()).toEqual(DEFAULT_APP_OPTIONS);
  });

  it('applies a set at once, notifies and saves', async () => {
    const { repository, saved } = fakeRepository();
    const store = createOptionsStore({ repository });
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const next = { ...DEFAULT_APP_OPTIONS, dragMinDistance: 12 };

    const saving = store.set(next);
    expect(store.get()).toEqual(next);
    expect(listener).toHaveBeenCalledTimes(1);
    await saving;
    expect(saved).toEqual([next]);

    unsubscribe();
    await store.set(DEFAULT_APP_OPTIONS);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('saves in order, so the last set wins', async () => {
    const first = deferred<void>();
    const order: number[] = [];
    const repository: OptionsRepository = {
      load: jest.fn(async () => null),
      save: jest.fn(async (options: AppOptions) => {
        if (options.branchLimit === 1) {
          await first.promise;
        }
        order.push(options.branchLimit);
      }),
    };
    const store = createOptionsStore({ repository });

    const a = store.set({ ...DEFAULT_APP_OPTIONS, branchLimit: 1 });
    const b = store.set({ ...DEFAULT_APP_OPTIONS, branchLimit: 2 });
    first.resolve();
    await Promise.all([a, b]);

    expect(order).toEqual([1, 2]);
  });

  it('keeps a set value and logs when saving fails', async () => {
    const log = logger();
    const repository: OptionsRepository = {
      load: jest.fn(async () => null),
      save: jest.fn(async () => {
        throw new Error('full');
      }),
    };
    const store = createOptionsStore({ repository, logger: log });
    const next = { ...DEFAULT_APP_OPTIONS, undoDepth: 9 };

    await expect(store.set(next)).resolves.toBeUndefined();
    expect(store.get()).toEqual(next);
    expect(log.warn).toHaveBeenCalled();
  });

  it('does not let a late load overwrite a value set before it finished', async () => {
    const loading = deferred<AppOptions | null>();
    const repository: OptionsRepository = {
      load: jest.fn(() => loading.promise),
      save: jest.fn(async () => undefined),
    };
    const store = createOptionsStore({ repository });
    const load = store.load();
    const next = { ...DEFAULT_APP_OPTIONS, seedsPerRequest: 10 };
    await store.set(next);

    loading.resolve({ ...DEFAULT_APP_OPTIONS, seedsPerRequest: 100 });
    await load;

    expect(store.get()).toEqual(next);
  });
});
