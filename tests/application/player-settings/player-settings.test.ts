import {
  DEFAULT_PLAYER_SETTINGS,
  readPlayerSettings,
} from '@/application/player-settings/player-settings';

describe('player settings', () => {
  it('defaults sound to on', () => {
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({ soundEnabled: true });
  });

  it('reads a saved soundEnabled value', () => {
    expect(readPlayerSettings({ soundEnabled: false })).toEqual({ soundEnabled: false });
    expect(readPlayerSettings({ soundEnabled: true })).toEqual({ soundEnabled: true });
  });

  it('takes the default for a missing or non-boolean soundEnabled', () => {
    expect(readPlayerSettings({})).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 0 })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 'off' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('gives the defaults for input that is not an object', () => {
    expect(readPlayerSettings(null)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(undefined)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings('soundEnabled')).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(false)).toEqual(DEFAULT_PLAYER_SETTINGS);
  });
});
