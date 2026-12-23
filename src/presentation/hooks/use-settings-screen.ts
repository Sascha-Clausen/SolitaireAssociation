import { useCallback, useState } from 'react';
import { withLanguage, withWordBank } from '@/application/player-settings/player-settings';
import type { WordBankId } from '@/application/player-settings/word-banks';
import type { Language } from '@/domain/generation/word-bank';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { useStrings } from '../i18n/strings-context';
import {
  selectDragHelpRow,
  selectLanguageChoices,
  selectSoundRow,
  selectWordBankChoices,
  type PlayerSettingRow,
  type SettingChoice,
} from '../selectors/options-view-model';
import { resolveTheme, THEMES } from '../themes';
import { usePlayerSettings } from './use-player-settings';

export type UseSettingsScreenResult = {
  readonly sound: PlayerSettingRow;
  readonly setSoundEnabled: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly setDragHelpEnabled: (enabled: boolean) => void;
  readonly languages: readonly SettingChoice<Language>[];
  /**
   * The text changes at once and the word bank switches to the new language's default
   * (`docs/game-rules.md` §12.7).
   */
  readonly chooseLanguage: (language: Language) => void;
  /** Empty while the language has one bank. */
  readonly wordBanks: readonly SettingChoice<WordBankId>[];
  /** The next new game uses the bank, the game in progress does not. */
  readonly chooseWordBank: (wordBank: WordBankId) => void;
  /** True while the word bank differs from the one the screen opened with. */
  readonly wordBankNoticeVisible: boolean;
  /** Every shipped theme, in picker order; the one in use is selected. */
  readonly themes: readonly SettingChoice[];
  /** Applies a theme at once and saves it as a player setting. */
  readonly chooseTheme: (themeId: string) => void;
};

/**
 * The player's Settings screen (`docs/game-rules.md` §12.7): every player setting. Each change
 * applies at once and is saved through the player settings store.
 */
export function useSettingsScreen(): UseSettingsScreenResult {
  const { playerSettings } = useServices();
  const strings = useStrings();
  const settings = usePlayerSettings();
  const current = resolveTheme(settings.themeId);
  // The names live in the text tables by theme id, so a theme carries no copy.
  const themeNames: Readonly<Record<string, string>> = strings.settings.themes;
  const [openedWithBank] = useState(settings.wordBank);

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        soundPlayer.play('tap');
      }
      void playerSettings.set({ ...playerSettings.get(), soundEnabled: enabled });
    },
    [playerSettings],
  );

  const setDragHelpEnabled = useCallback(
    (enabled: boolean) => {
      void playerSettings.set({ ...playerSettings.get(), dragHelpEnabled: enabled });
    },
    [playerSettings],
  );

  const chooseWordBank = useCallback(
    (wordBank: WordBankId) => {
      const before = playerSettings.get();
      if (wordBank !== before.wordBank) {
        void playerSettings.set(withWordBank(before, wordBank));
      }
    },
    [playerSettings],
  );

  const chooseLanguage = useCallback(
    (language: Language) => {
      const before = playerSettings.get();
      const after = withLanguage(before, language);
      if (after !== before) {
        void playerSettings.set(after);
      }
    },
    [playerSettings],
  );

  const chooseTheme = useCallback(
    (themeId: string) => {
      void playerSettings.set({ ...playerSettings.get(), themeId });
    },
    [playerSettings],
  );

  return {
    sound: selectSoundRow(settings, strings),
    setSoundEnabled,
    dragHelp: selectDragHelpRow(settings, strings),
    setDragHelpEnabled,
    languages: selectLanguageChoices(settings, strings),
    chooseLanguage,
    wordBanks: selectWordBankChoices(settings, strings),
    chooseWordBank,
    wordBankNoticeVisible: settings.wordBank !== openedWithBank,
    themes: THEMES.map((theme) => ({
      id: theme.id,
      name: themeNames[theme.id] ?? theme.id,
      selected: theme.id === current.id,
    })),
    chooseTheme,
  };
}
