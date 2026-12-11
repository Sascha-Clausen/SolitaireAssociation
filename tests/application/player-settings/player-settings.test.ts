import {
  BOARD_STYLES,
  DEFAULT_PLAYER_SETTINGS,
  readPlayerSettings,
} from '@/application/player-settings/player-settings';

describe('player settings', () => {
  it('defaults sound to on and the board to auto', () => {
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({ soundEnabled: true, boardStyle: 'auto' });
  });

  it('lists the board styles in Options order', () => {
    expect(BOARD_STYLES).toEqual(['auto', '3d', 'classic']);
  });

  it('reads a saved soundEnabled value', () => {
    expect(readPlayerSettings({ soundEnabled: false })).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
    });
    expect(readPlayerSettings({ soundEnabled: true })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('reads a saved boardStyle value and keeps the other field', () => {
    expect(readPlayerSettings({ soundEnabled: false, boardStyle: '3d' })).toEqual({
      soundEnabled: false,
      boardStyle: '3d',
    });
    expect(readPlayerSettings({ boardStyle: 'classic' })).toEqual({
      soundEnabled: true,
      boardStyle: 'classic',
    });
  });

  it('takes the default for a missing or non-boolean soundEnabled', () => {
    expect(readPlayerSettings({})).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 0 })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 'off' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('takes the default for an unknown boardStyle', () => {
    expect(readPlayerSettings({ boardStyle: '2d' })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ boardStyle: 3 })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('gives the defaults for input that is not an object', () => {
    expect(readPlayerSettings(null)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(undefined)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings('soundEnabled')).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(false)).toEqual(DEFAULT_PLAYER_SETTINGS);
  });
});
