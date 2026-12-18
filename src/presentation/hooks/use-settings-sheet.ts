import { useCallback, useState } from 'react';
import { BOARD_STYLES } from '@/application/player-settings/player-settings';
import { WORD_BANK_LANGUAGES } from '@/domain/generation/word-bank';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import {
  selectBoardRow,
  selectDragHelpRow,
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

export type UseSettingsSheetResult = {
  readonly visible: boolean;
  readonly open: () => void;
  /** Closes the sheet and forgets the word bank notice. */
  readonly close: () => void;
  readonly sound: PlayerSettingRow;
  readonly setSoundEnabled: (enabled: boolean) => void;
  readonly dragHelp: PlayerSettingRow;
  readonly setDragHelpEnabled: (enabled: boolean) => void;
  readonly board: PlayerSettingRow;
  /** Moves the board style one step through Auto, 3D and Classic; applies at once. */
  readonly stepBoard: (direction: 1 | -1) => void;
  readonly wordBank: PlayerSettingRow;
  /** Moves the word bank one step; the next new game uses it, the game in progress does not. */
  readonly stepWordBank: (direction: 1 | -1) => void;
  /** True once the word bank changed while the sheet was open. */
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
 * The player's Settings sheet (`docs/game-rules.md` §12.7): every player setting. Each change
 * applies at once and is saved through the player settings store.
 */
export function useSettingsSheet(): UseSettingsSheetResult {
  const { playerSettings } = useServices();
  const settings = usePlayerSettings();
  const current = resolveTheme(settings.themeId);
  const [visible, setVisible] = useState(false);
  const [wordBankNoticeVisible, setWordBankNoticeVisible] = useState(false);

  const open = useCallback(() => setVisible(true), []);
  const close = useCallback(() => {
    setVisible(false);
    setWordBankNoticeVisible(false);
  }, []);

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
      const wordBank = stepped(WORD_BANK_LANGUAGES, before.wordBank, direction);
      if (wordBank !== before.wordBank) {
        void playerSettings.set({ ...before, wordBank });
        setWordBankNoticeVisible(true);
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
    visible,
    open,
    close,
    sound: selectSoundRow(settings),
    setSoundEnabled,
    dragHelp: selectDragHelpRow(settings),
    setDragHelpEnabled,
    board: selectBoardRow(settings),
    stepBoard,
    wordBank: selectWordBankRow(settings),
    stepWordBank,
    wordBankNoticeVisible,
    themes: THEMES.map((theme) => ({
      id: theme.id,
      name: theme.name,
      selected: theme.id === current.id,
    })),
    chooseTheme,
  };
}
