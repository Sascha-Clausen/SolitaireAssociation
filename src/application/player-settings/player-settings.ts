import { isLanguage, type Language } from '../../domain/generation/word-bank';
import {
  banksFor,
  defaultBankFor,
  isWordBankId,
  languageOfBank,
  type WordBankId,
} from './word-banks';

/** The look of the game board (`docs/game-rules.md` §12.6), in the order Options lists them. */
export const BOARD_STYLES = ['auto', '3d', 'classic'] as const;

export type BoardStyleSetting = (typeof BOARD_STYLES)[number];

/**
 * Player settings (`docs/level-format.md` §8): choices the player makes in the app, kept in
 * their own entry. They apply in release builds too.
 */
export type PlayerSettings = {
  readonly soundEnabled: boolean;
  readonly boardStyle: BoardStyleSetting;
  /** Throws and near misses on drops (`docs/game-rules.md` §5.6); off lands only under the finger. */
  readonly dragHelpEnabled: boolean;
  /** The language of the UI text (`docs/game-rules.md` §12.7). */
  readonly language: Language;
  /**
   * The bank the next new game draws its words from (`docs/game-rules.md` §12.7). It is always a
   * bank of `language`: `readPlayerSettings` and the `with…` helpers keep it so.
   */
  readonly wordBank: WordBankId;
  /**
   * The chosen look of the app (`docs/game-rules.md` §12.7), by theme id, or `null` for the app's
   * default theme. The application keeps it as an opaque id; the presentation resolves it, so an id
   * the app no longer ships falls back to the default theme.
   */
  readonly themeId: string | null;
};

/** The longest theme id the settings keep; anything longer is not an id. */
export const MAX_THEME_ID_LENGTH = 64;

export const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  soundEnabled: true,
  boardStyle: 'auto',
  dragHelpEnabled: true,
  language: 'de',
  wordBank: 'german',
  themeId: null,
};

const isThemeId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_THEME_ID_LENGTH;

const isBoardStyle = (value: unknown): value is BoardStyleSetting =>
  (BOARD_STYLES as readonly unknown[]).includes(value);

/**
 * Reads stored player settings field by field: a missing or invalid field takes its default.
 */
export function readPlayerSettings(data: unknown): PlayerSettings {
  const record =
    typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : {};
  const language = isLanguage(record.language) ? record.language : DEFAULT_PLAYER_SETTINGS.language;
  return {
    soundEnabled:
      typeof record.soundEnabled === 'boolean'
        ? record.soundEnabled
        : DEFAULT_PLAYER_SETTINGS.soundEnabled,
    boardStyle: isBoardStyle(record.boardStyle)
      ? record.boardStyle
      : DEFAULT_PLAYER_SETTINGS.boardStyle,
    dragHelpEnabled:
      typeof record.dragHelpEnabled === 'boolean'
        ? record.dragHelpEnabled
        : DEFAULT_PLAYER_SETTINGS.dragHelpEnabled,
    language,
    // A stored bank of another language (or none) gives way to the language's own default.
    wordBank:
      isWordBankId(record.wordBank) && languageOfBank(record.wordBank) === language
        ? record.wordBank
        : defaultBankFor(language),
    themeId: isThemeId(record.themeId) ? record.themeId : DEFAULT_PLAYER_SETTINGS.themeId,
  };
}

/** The settings with this language, and that language's default bank (unchanged for the same language). */
export function withLanguage(settings: PlayerSettings, language: Language): PlayerSettings {
  return language === settings.language
    ? settings
    : { ...settings, language, wordBank: defaultBankFor(language) };
}

/** The settings with this bank; a bank of another language leaves them unchanged. */
export function withWordBank(settings: PlayerSettings, bank: WordBankId): PlayerSettings {
  return banksFor(settings.language).includes(bank) ? { ...settings, wordBank: bank } : settings;
}
