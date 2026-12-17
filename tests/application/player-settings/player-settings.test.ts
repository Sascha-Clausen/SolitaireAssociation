import {
  BOARD_STYLES,
  DEFAULT_PLAYER_SETTINGS,
  MAX_THEME_ID_LENGTH,
  readPlayerSettings,
} from '@/application/player-settings/player-settings';

describe('player settings', () => {
  it('defaults sound to on and the board to auto', () => {
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({
      soundEnabled: true,
      boardStyle: 'auto',
      dragHelpEnabled: true,
      wordBank: 'english',
      themeId: null,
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
      wordBank: 'english',
      themeId: null,
    });
    expect(readPlayerSettings({ soundEnabled: true })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('reads a saved boardStyle value and keeps the other field', () => {
    expect(
      readPlayerSettings({
        soundEnabled: false,
        boardStyle: '3d',
        dragHelpEnabled: true,
        wordBank: 'english',
        themeId: null,
      }),
    ).toEqual({
      soundEnabled: false,
      boardStyle: '3d',
      dragHelpEnabled: true,
      wordBank: 'english',
      themeId: null,
    });
    expect(
      readPlayerSettings({
        boardStyle: 'classic',
        dragHelpEnabled: true,
        wordBank: 'english',
        themeId: null,
      }),
    ).toEqual({
      soundEnabled: true,
      boardStyle: 'classic',
      dragHelpEnabled: true,
      wordBank: 'english',
      themeId: null,
    });
  });

  it('takes the default for a missing or non-boolean soundEnabled', () => {
    expect(readPlayerSettings({})).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 0 })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 'off' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('takes the default for an unknown boardStyle', () => {
    expect(
      readPlayerSettings({
        boardStyle: '2d',
        dragHelpEnabled: true,
        wordBank: 'english',
        themeId: null,
      }),
    ).toEqual(DEFAULT_PLAYER_SETTINGS);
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
    expect(readPlayerSettings({ dragHelpEnabled: false, themeId: null }).dragHelpEnabled).toBe(
      false,
    );
    expect(readPlayerSettings({ dragHelpEnabled: 'no' }).dragHelpEnabled).toBe(true);
    expect(readPlayerSettings({ soundEnabled: false }).dragHelpEnabled).toBe(true);
  });
});

describe('player settings theme', () => {
  it('keeps a saved theme id as it is, without knowing the themes', () => {
    expect(readPlayerSettings({ themeId: 'classic-felt' }).themeId).toBe('classic-felt');
    expect(readPlayerSettings({ themeId: 'retired-theme' }).themeId).toBe('retired-theme');
  });

  it('reads a missing, empty, too long or non-text theme id as the default theme', () => {
    expect(readPlayerSettings({}).themeId).toBeNull();
    expect(readPlayerSettings({ themeId: '' }).themeId).toBeNull();
    expect(readPlayerSettings({ themeId: 'x'.repeat(MAX_THEME_ID_LENGTH + 1) }).themeId).toBeNull();
    expect(readPlayerSettings({ themeId: 7 }).themeId).toBeNull();
  });

  it('keeps a valid wordBank and defaults an invalid one', () => {
    expect(readPlayerSettings({ wordBank: 'german' }).wordBank).toBe('german');
    expect(readPlayerSettings({ wordBank: 'french' }).wordBank).toBe('english');
    expect(readPlayerSettings({ wordBank: 3 }).wordBank).toBe('english');
  });
});
