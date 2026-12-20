import { useCallback, useState } from 'react';
import {
  BOARD_STYLES,
  withLanguage,
  withWordBank,
} from '@/application/player-settings/player-settings';
import { banksFor } from '@/application/player-settings/word-banks';
import { LANGUAGES } from '@/domain/generation/word-bank';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { useStrings } from '../i18n/strings-context';
import {
  selectBoardRow,
  selectDragHelpRow,
  selectLanguageRow,
  selectSoundRow,
  selectWordBankRow,
  type PlayerSettingRow,
} from '../selectors/options-view-model';
import { resolveTheme, THEMES } from '../themes';
import { usePlayerSettings } from './use-player-settings';

export type ThemeChoice = {
  readonly id: string;
  readonly name: string;
  readonly selected: boolean;
};

export type UseSettingsScreenResult = {
  readonly sound: PlayerSettingRow;
  readonly setSoundEnabled: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly setDragHelpEnabled: (enabled: boolean) => void;
  readonly board: PlayerSettingRow;
  /** Moves the board style one step through Auto, 3D and Classic; applies at once. */
  readonly stepBoard: (direction: 1 | -1) => void;
  readonly language: PlayerSettingRow;
  /**
   * Moves the language one step; the text changes at once and the word bank switches to the new
   * language's default (`docs/game-rules.md` §12.7).
   */
  readonly stepLanguage: (direction: 1 | -1) => void;
  readonly wordBank: PlayerSettingRow;
  /** Moves the word bank one step through the banks of the language; the next new game uses it, the game in progress does not. */
  readonly stepWordBank: (direction: 1 | -1) => void;
  /** True once the word bank changed while the screen was open; leaving the screen forgets it. */
  readonly wordBankNoticeVisible: boolean;
  /** Every shipped theme, in picker order; the one in use is selected. */
  readonly themes: readonly ThemeChoice[];
  /** Applies a theme at once and saves it as a player setting. */
  readonly chooseTheme: (themeId: string) => void;
};

function stepped<T>(list: readonly T[], current: T, direction: 1 | -1): T {
  const index = list.indexOf(current) + direction;
  return list[Math.min(list.length - 1, Math.max(0, index))];
}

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
  const [wordBankNoticeVisible, setWordBankNoticeVisible] = useState(false);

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

  const stepBoard = useCallback(
    (direction: 1 | -1) => {
      const before = playerSettings.get();
      const boardStyle = stepped(BOARD_STYLES, before.boardStyle, direction);
      void playerSettings.set({ ...before, boardStyle });
    },
    [playerSettings],
  );

  const stepWordBank = useCallback(
    (direction: 1 | -1) => {
      const before = playerSettings.get();
      const wordBank = stepped(banksFor(before.language), before.wordBank, direction);
      if (wordBank !== before.wordBank) {
        void playerSettings.set(withWordBank(before, wordBank));
        setWordBankNoticeVisible(true);
      }
    },
    [playerSettings],
  );

  const stepLanguage = useCallback(
    (direction: 1 | -1) => {
      const before = playerSettings.get();
      const after = withLanguage(before, stepped(LANGUAGES, before.language, direction));
      if (after !== before) {
        void playerSettings.set(after);
        // The language brings its own bank, which the next new game uses.
        if (after.wordBank !== before.wordBank) {
          setWordBankNoticeVisible(true);
        }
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
    board: selectBoardRow(settings, strings),
    stepBoard,
    language: selectLanguageRow(settings, strings),
    stepLanguage,
    wordBank: selectWordBankRow(settings, strings),
    stepWordBank,
    wordBankNoticeVisible,
    themes: THEMES.map((theme) => ({
      id: theme.id,
      name: themeNames[theme.id] ?? theme.id,
      selected: theme.id === current.id,
    })),
    chooseTheme,
  };
}
