import { useCallback } from 'react';
import { withWordBank } from '@/application/player-settings/player-settings';
import type { WordBankId } from '@/application/player-settings/word-banks';
import { useServices } from '@/presentation/services-context';
import { useStrings } from '../i18n/strings-context';
import {
  selectDragHelpRow,
  selectWordBankChoices,
  type PlayerSettingRow,
  type SettingChoice,
} from '../selectors/options-view-model';
import { usePlayerSettings } from './use-player-settings';
import { useWordBankNotice } from './use-word-bank-notice';

export type UseAdvancedPlayerSettingsResult = {
  readonly dragHelp: PlayerSettingRow;
  readonly setDragHelpEnabled: (enabled: boolean) => void;
  /** The banks of the chosen language. */
  readonly wordBanks: readonly SettingChoice<WordBankId>[];
  /** The next new game uses the bank, the game in progress does not. */
  readonly chooseWordBank: (wordBank: WordBankId) => void;
  readonly wordBankNoticeVisible: boolean;
};

/**
 * The two player settings that the Advanced settings screen shows (`docs/game-rules.md` §12.4).
 * They are saved in the player settings store, not with the options (ADR-0057).
 */
export function useAdvancedPlayerSettings(): UseAdvancedPlayerSettingsResult {
  const { playerSettings } = useServices();
  const strings = useStrings();
  const settings = usePlayerSettings();
  const wordBankNoticeVisible = useWordBankNotice();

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

  return {
    dragHelp: selectDragHelpRow(settings, strings),
    setDragHelpEnabled,
    wordBanks: selectWordBankChoices(settings, strings),
    chooseWordBank,
    wordBankNoticeVisible,
  };
}
