import {
  DEFAULT_PLAYER_SETTINGS,
  type PlayerSettings,
} from '@/application/player-settings/player-settings';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import { InMemoryPlayerSettingsRepository } from '@tests/support/fakes/in-memory-repositories';

const logger = () => ({ warn: jest.fn() });

describe('player settings store', () => {
  it('starts with sound on before loading', () => {
    const repository = new InMemoryPlayerSettingsRepository({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    expect(createPlayerSettingsStore({ repository }).get()).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('loads the saved settings once and notifies subscribers', async () => {
    const repository = new InMemoryPlayerSettingsRepository({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    const store = createPlayerSettingsStore({ repository });
    const listener = jest.fn();
    store.subscribe(listener);

    await Promise.all([store.load(), store.load()]);

    expect(store.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(repository.loadCount).toBe(1);
  });

  it('keeps the defaults when nothing is saved', async () => {
    const repository = new InMemoryPlayerSettingsRepository(null);
    const store = createPlayerSettingsStore({ repository });
    await store.load();
    expect(store.get()).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('keeps the defaults and logs when loading fails', async () => {
    const log = logger();
    const repository = new InMemoryPlayerSettingsRepository(null);
    repository.failLoad = new Error('disk');
    const store = createPlayerSettingsStore({ repository, logger: log });

    await expect(store.load()).resolves.toBeUndefined();
    expect(store.get()).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(log.warn).toHaveBeenCalledWith(
      expect.stringContaining('loadPlayerSettings'),
      expect.any(Error),
    );
  });

  it('applies a set at once, notifies, then saves', async () => {
    const repository = new InMemoryPlayerSettingsRepository(null);
    const store = createPlayerSettingsStore({ repository });
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const next: PlayerSettings = {
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    };

    const saving = store.set(next);
    expect(store.get()).toEqual(next);
    expect(listener).toHaveBeenCalledTimes(1);
    await saving;
    expect(repository.saved).toEqual(next);

    unsubscribe();
    await store.set({
      soundEnabled: true,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps a set value and logs when saving fails', async () => {
    const log = logger();
    const repository = new InMemoryPlayerSettingsRepository(null);
    repository.failSave = new Error('full');
    const store = createPlayerSettingsStore({ repository, logger: log });

    await expect(
      store.set({
        soundEnabled: false,
        boardStyle: 'auto',
        dragHelpEnabled: true,
        language: 'en',
        wordBank: 'english',
        themeId: null,
      }),
    ).resolves.toBeUndefined();
    expect(store.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    expect(log.warn).toHaveBeenCalledWith(
      expect.stringContaining('savePlayerSettings'),
      expect.any(Error),
    );
  });

  it('does not let a late load overwrite a value set before it finished', async () => {
    let resolveLoad!: (value: PlayerSettings | null) => void;
    const repository = new InMemoryPlayerSettingsRepository(null);
    repository.load = () =>
      new Promise<PlayerSettings | null>((resolve) => {
        resolveLoad = resolve;
      });
    const store = createPlayerSettingsStore({ repository });
    const load = store.load();

    await store.set({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    resolveLoad({
      soundEnabled: true,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
    await load;

    expect(store.get()).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
  });
});
