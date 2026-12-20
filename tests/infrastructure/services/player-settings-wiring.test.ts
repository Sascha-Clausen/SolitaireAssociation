import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import {
  encodeSaveEnvelope,
  PLAYER_SETTINGS_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

async function storageWithSound(soundEnabled: boolean) {
  const storage = new MemoryStorage();
  await storage.setItem(
    STORAGE_KEYS.playerSettings,
    encodeSaveEnvelope(PLAYER_SETTINGS_VERSION, { soundEnabled }),
  );
  return storage;
}

describe('player settings wiring', () => {
  it('reads the saved settings when persistence is off, as in a release build', async () => {
    const services = createAppServices({
      storage: await storageWithSound(false),
      persistOptions: false,
    });

    await services.playerSettings.load();

    expect(services.playerSettings.get()).toEqual({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'de',
      wordBank: 'german',
      themeId: null,
    });
  });

  it('ignores a saved boardStyle, so an update from an older build lands on Classic (ADR-0034)', async () => {
    const storage = new MemoryStorage();
    await storage.setItem(
      STORAGE_KEYS.playerSettings,
      encodeSaveEnvelope(PLAYER_SETTINGS_VERSION, { soundEnabled: false, boardStyle: '3d' }),
    );
    const services = createAppServices({ storage, persistOptions: true });

    await services.playerSettings.load();
    await services.options.load();

    expect(services.playerSettings.get()).not.toHaveProperty('boardStyle');
    expect(services.playerSettings.get().soundEnabled).toBe(false);
    expect(services.options.get().boardStyle).toBe('classic');
  });

  it('writes a changed setting even when persistence is off', async () => {
    const storage = new MemoryStorage();
    const services = createAppServices({ storage, persistOptions: false });

    await services.playerSettings.load();
    await services.playerSettings.set({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });

    const raw = JSON.parse((await storage.getItem(STORAGE_KEYS.playerSettings)) as string);
    expect(raw).toEqual({
      version: PLAYER_SETTINGS_VERSION,
      data: {
        soundEnabled: false,
        dragHelpEnabled: true,
        language: 'en',
        wordBank: 'english',
        themeId: null,
      },
    });
  });

  it('keeps the default (sound on) when nothing is saved', async () => {
    const services = createAppServices({ storage: new MemoryStorage(), persistOptions: false });

    await services.playerSettings.load();

    expect(services.playerSettings.get()).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('a changed setting survives a new set of services, as after a relaunch', async () => {
    const storage = new MemoryStorage();
    const first = createAppServices({ storage, persistOptions: false });
    await first.playerSettings.load();
    await first.playerSettings.set({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });

    const second = createAppServices({ storage, persistOptions: false });
    await second.playerSettings.load();

    expect(second.playerSettings.get()).toEqual({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });
  });

  it('starts reading the saved settings as soon as the services are created', async () => {
    const storage = await storageWithSound(false);
    const getItem = jest.spyOn(storage, 'getItem');

    const services = createAppServices({ storage, persistOptions: false });

    expect(getItem).toHaveBeenCalledWith(STORAGE_KEYS.playerSettings);
    await services.playerSettings.load();
    expect(services.playerSettings.get()).toEqual({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'de',
      wordBank: 'german',
      themeId: null,
    });
  });
});
