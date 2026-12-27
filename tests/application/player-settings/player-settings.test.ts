import {
  DEFAULT_PLAYER_SETTINGS,
  MAX_THEME_ID_LENGTH,
  readPlayerSettings,
  withAdvancedDefaults,
  withLanguage,
  withWordBank,
} from '@/application/player-settings/player-settings';
import {
  WORD_BANKS,
  banksFor,
  defaultBankFor,
  languageOfBank,
} from '@/application/player-settings/word-banks';

describe('player settings', () => {
  it('defaults sound to on', () => {
    expect(DEFAULT_PLAYER_SETTINGS).toEqual({
      soundEnabled: true,
      dragHelpEnabled: true,
      language: 'de',
      wordBank: 'german-huge',
      themeId: null,
    });
  });

  it('reads a saved soundEnabled value', () => {
    expect(readPlayerSettings({ soundEnabled: false })).toEqual({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'de',
      wordBank: 'german-huge',
      themeId: null,
    });
    expect(readPlayerSettings({ soundEnabled: true })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('takes the default for a missing or non-boolean soundEnabled', () => {
    expect(readPlayerSettings({})).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 0 })).toEqual(DEFAULT_PLAYER_SETTINGS);
    expect(readPlayerSettings({ soundEnabled: 'off' })).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('drops a boardStyle that an older build saved', () => {
    for (const boardStyle of ['auto', '3d', 'classic']) {
      const read = readPlayerSettings({
        ...DEFAULT_PLAYER_SETTINGS,
        soundEnabled: false,
        boardStyle,
      });
      expect(read).toEqual({ ...DEFAULT_PLAYER_SETTINGS, soundEnabled: false });
      expect(read).not.toHaveProperty('boardStyle');
    }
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

  it('keeps a valid wordBank of the stored language and defaults an invalid one', () => {
    expect(readPlayerSettings({ language: 'de', wordBank: 'german' }).wordBank).toBe('german');
    expect(readPlayerSettings({ language: 'en', wordBank: 'english' }).wordBank).toBe('english');
    expect(readPlayerSettings({ language: 'en', wordBank: 'french' }).wordBank).toBe(
      'english-huge',
    );
    expect(readPlayerSettings({ language: 'de', wordBank: 3 }).wordBank).toBe('german-huge');
  });
});

describe('player settings language', () => {
  it('is German by default, for the UI text and the word bank', () => {
    expect(DEFAULT_PLAYER_SETTINGS.language).toBe('de');
    expect(DEFAULT_PLAYER_SETTINGS.wordBank).toBe('german-huge');
  });

  it('is read field by field: a missing or invalid language takes German', () => {
    expect(readPlayerSettings({ language: 'en', wordBank: 'english' }).language).toBe('en');
    expect(readPlayerSettings({ soundEnabled: false }).language).toBe('de');
    expect(readPlayerSettings({ language: 'fr' }).language).toBe('de');
    expect(readPlayerSettings({ language: 'english' }).language).toBe('de');
    expect(readPlayerSettings({ language: 4 }).language).toBe('de');
  });

  it('repairs a stored bank of the other language to the language default', () => {
    expect(readPlayerSettings({ language: 'de', wordBank: 'english' })).toMatchObject({
      language: 'de',
      wordBank: 'german-huge',
    });
    expect(readPlayerSettings({ language: 'en', wordBank: 'german' })).toMatchObject({
      language: 'en',
      wordBank: 'english-huge',
    });
    expect(readPlayerSettings({ language: 'en' })).toMatchObject({
      language: 'en',
      wordBank: 'english-huge',
    });
  });

  it('withLanguage sets the language and switches to its default bank', () => {
    const english = withLanguage(DEFAULT_PLAYER_SETTINGS, 'en');
    expect(english).toEqual({
      ...DEFAULT_PLAYER_SETTINGS,
      language: 'en',
      wordBank: 'english-huge',
    });
    expect(withLanguage(english, 'de')).toEqual(DEFAULT_PLAYER_SETTINGS);
  });

  it('withLanguage leaves the settings alone for the same language', () => {
    expect(withLanguage(DEFAULT_PLAYER_SETTINGS, 'de')).toBe(DEFAULT_PLAYER_SETTINGS);
  });

  it('withAdvancedDefaults resets Drag help and the bank within the language, and nothing else', () => {
    const kept = { soundEnabled: false, language: 'en', themeId: 'classic-felt' } as const;
    expect(withAdvancedDefaults({ ...kept, dragHelpEnabled: false, wordBank: 'english' })).toEqual({
      ...kept,
      dragHelpEnabled: true,
      wordBank: 'english-huge',
    });
  });

  it('withWordBank takes a bank of the current language only', () => {
    expect(withWordBank(DEFAULT_PLAYER_SETTINGS, 'german')).toEqual({
      ...DEFAULT_PLAYER_SETTINGS,
      wordBank: 'german',
    });
    expect(withWordBank(DEFAULT_PLAYER_SETTINGS, 'english')).toBe(DEFAULT_PLAYER_SETTINGS);
  });
});

describe('the word bank catalog', () => {
  it('lists the banks of one language by size, the huge one being its default', () => {
    expect(banksFor('de')).toEqual(['german', 'german-large', 'german-huge']);
    expect(banksFor('en')).toEqual(['english', 'english-large', 'english-huge']);
    expect(defaultBankFor('de')).toBe('german-huge');
    expect(defaultBankFor('en')).toBe('english-huge');
  });

  it('gives every bank a language and every language a bank', () => {
    expect(WORD_BANKS.map((bank) => languageOfBank(bank.id))).toEqual([
      'de',
      'de',
      'de',
      'en',
      'en',
      'en',
    ]);
    expect(banksFor('de').length).toBeGreaterThan(0);
    expect(banksFor('en').length).toBeGreaterThan(0);
  });
});
