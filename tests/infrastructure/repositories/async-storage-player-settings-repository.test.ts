import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_PLAYER_SETTINGS,
  type PlayerSettings,
} from '@/application/player-settings/player-settings';
import { AsyncStoragePlayerSettingsRepository } from '@/infrastructure/repositories/async-storage-player-settings-repository';
import { PLAYER_SETTINGS_VERSION, STORAGE_KEYS } from '@/infrastructure/repositories/save-envelope';

const SAVED: PlayerSettings = {
  soundEnabled: false,
  boardStyle: '3d',
  dragHelpEnabled: true,
  language: 'en',
  wordBank: 'english',
  themeId: null,
};

describe('AsyncStoragePlayerSettingsRepository', () => {
  const repository = new AsyncStoragePlayerSettingsRepository();

  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('round-trips the saved player settings', async () => {
    await repository.save(SAVED);

    await expect(repository.load()).resolves.toEqual(SAVED);
  });

  it('stores the settings under their own key in a version-1 envelope', async () => {
    await repository.save(SAVED);

    const raw = await AsyncStorage.getItem(STORAGE_KEYS.playerSettings);
    expect(STORAGE_KEYS.playerSettings).toBe('@solitaire-associations/player-settings');
    expect(JSON.parse(raw as string)).toEqual({ version: 1, data: SAVED });
    expect(PLAYER_SETTINGS_VERSION).toBe(1);
  });

  it('returns null when no settings are saved', async () => {
    await expect(repository.load()).resolves.toBeNull();
  });

  it('returns null for corrupted JSON or another version', async () => {
    await AsyncStorage.setItem(STORAGE_KEYS.playerSettings, '{not-json');
    await expect(repository.load()).resolves.toBeNull();

    await AsyncStorage.setItem(
      STORAGE_KEYS.playerSettings,
      JSON.stringify({ version: PLAYER_SETTINGS_VERSION + 1, data: SAVED }),
    );
    await expect(repository.load()).resolves.toBeNull();
  });

  it('reads field by field: a wrong-typed field takes its default, unknown fields are ignored', async () => {
    await AsyncStorage.setItem(
      STORAGE_KEYS.playerSettings,
      JSON.stringify({ version: PLAYER_SETTINGS_VERSION, data: { soundEnabled: 'no', newer: 1 } }),
    );

    await expect(repository.load()).resolves.toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('keeps sound off across a new repository instance, as after a relaunch', async () => {
    await repository.save(SAVED);

    const relaunched = new AsyncStoragePlayerSettingsRepository();
    await expect(relaunched.load()).resolves.toEqual(SAVED);
  });
});
