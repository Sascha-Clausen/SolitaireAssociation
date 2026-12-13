import {
  BOARD_STYLES,
  DEFAULT_PLAYER_SETTINGS,
  readPlayerSettings,
} from '@/application/player-settings/player-settings';

describe('player settings', () => {
  it('defaults sound to on and the board to auto', () => {
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({
      soundEnabled: true,
      boardStyle: 'auto',
      dragHelpEnabled: true,
    });
  });

  it('lists the board styles in Options order', () => {
    expect(BOARD_STYLES).toEqual(['auto', '3d', 'classic']);
  });

  it('reads a saved soundEnabled value', () => {
    expect(readPlayerSettings({ soundEnabled: false })).toEqual({
      soundEnabled: false,
      boardStyle: 'auto',
      dragHelpEnabled: true,
    });
    expect(readPlayerSettings({ soundEnabled: true })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('reads a saved boardStyle value and keeps the other field', () => {
    expect(
      readPlayerSettings({ soundEnabled: false, boardStyle: '3d', dragHelpEnabled: true }),
    ).toEqual({
      soundEnabled: false,
      boardStyle: '3d',
      dragHelpEnabled: true,
    });
    expect(readPlayerSettings({ boardStyle: 'classic', dragHelpEnabled: true })).toEqual({
      soundEnabled: true,
      boardStyle: 'classic',
      dragHelpEnabled: true,
    });
  });

  it('takes the default for a missing or non-boolean soundEnabled', () => {
    expect(readPlayerSettings({})).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 0 })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 'off' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('takes the default for an unknown boardStyle', () => {
    expect(readPlayerSettings({ boardStyle: '2d', dragHelpEnabled: true })).toEqual(
      DEFAULT_PLAYER_SETTINGS,
    );
    expect(readPlayerSettings({ boardStyle: 3 })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('gives the defaults for input that is not an object', () => {
    expect(readPlayerSettings(null)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(undefined)).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings('soundEnabled')).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings(false)).toEqual(DEFAULT_PLAYER_SETTINGS);
  });
});

describe('Drag help setting', () => {
  it('is on by default and read field by field', () => {
    expect(DEFAULT_PLAYER_SETTINGS.dragHelpEnabled).toBe(true);
    expect(readPlayerSettings({ dragHelpEnabled: false }).dragHelpEnabled).toBe(false);
    expect(readPlayerSettings({ dragHelpEnabled: 'no' }).dragHelpEnabled).toBe(true);
    expect(readPlayerSettings({ soundEnabled: false }).dragHelpEnabled).toBe(true);
  });
});
