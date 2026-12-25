import { useCallback } from 'react';
import { withLanguage } from '@/application/player-settings/player-settings';
import type { Language } from '@/domain/generation/word-bank';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { useStrings } from '../i18n/strings-context';
import {
  selectLanguageChoices,
  selectSoundChoices,
  type SettingChoice,
  type SoundChoiceId,
} from '../selectors/options-view-model';
import { resolveTheme, THEMES } from '../themes';
import { usePlayerSettings } from './use-player-settings';
import { useWordBankNotice } from './use-word-bank-notice';

export type UseSettingsScreenResult = {
  readonly sounds: readonly SettingChoice<SoundChoiceId>[];
  readonly chooseSound: (choice: SoundChoiceId) => void;
  readonly languages: readonly SettingChoice<Language>[];
  /**
   * The text changes at once and the word bank switches to the new language's default
   * (`docs/game-rules.md` §12.7).
   */
  readonly chooseLanguage: (language: Language) => void;
  /** True while the word bank differs from the one the screen opened with. */
  readonly wordBankNoticeVisible: boolean;
  /** Every shipped theme, in picker order; the one in use is selected. */
  readonly themes: readonly SettingChoice[];
  /** Applies a theme at once and saves it as a player setting. */
  readonly chooseTheme: (themeId: string) => void;
};

/**
 * The player's Settings screen (`docs/game-rules.md` §12.7): Sound, Language and Theme. Each change
 * applies at once and is saved through the player settings store.
 */
export function useSettingsScreen(): UseSettingsScreenResult {
  const { playerSettings } = useServices();
  const strings = useStrings();
  const settings = usePlayerSettings();
  const current = resolveTheme(settings.themeId);
  // The names live in the text tables by theme id, so a theme carries no copy.
  const themeNames: Readonly<Record<string, string>> = strings.settings.themes;
  const wordBankNoticeVisible = useWordBankNotice();

  const chooseSound = useCallback(
    (choice: SoundChoiceId) => {
      const before = playerSettings.get();
      const soundEnabled = choice === 'on';
      if (soundEnabled === before.soundEnabled) {
        return;
      }
      // The button itself is silent while Sound is off, so turning it on plays its tap here.
      if (soundEnabled) {
        soundPlayer.play('tap');
      }
      void playerSettings.set({ ...before, soundEnabled });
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
    sounds: selectSoundChoices(settings, strings),
    chooseSound,
    languages: selectLanguageChoices(settings, strings),
    chooseLanguage,
    wordBankNoticeVisible,
    themes: THEMES.map((theme) => ({
      id: theme.id,
      name: themeNames[theme.id] ?? theme.id,
      selected: theme.id === current.id,
    })),
    chooseTheme,
  };
}
