import { useCallback, useMemo } from 'react';
import { BOARD_STYLES } from '@/application/player-settings/player-settings';
import {
  DEFAULT_APP_OPTIONS,
  stepAppOption,
  type AppOptionKey,
} from '@/application/options/app-options';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import {
  selectBoardRow,
  selectDragHelpRow,
  selectOptionsViewModel,
  selectSoundRow,
  type OptionsViewModel,
  type PlayerSettingRow,
} from '../selectors/options-view-model';
import { useAppOptions } from './use-app-options';
import { usePlayerSettings } from './use-player-settings';

export type UseOptionsResult = {
  readonly viewModel: OptionsViewModel;
  /** Moves one option a step up (1) or down (-1); the running app sees it at once. */
  readonly step: (key: AppOptionKey, direction: 1 | -1) => void;
  /** The Sound row: its text and which stepper buttons apply. */
  readonly sound: PlayerSettingRow;
  /** Sound up (1) turns it On, down (-1) turns it Off; saved through the player settings. */
  readonly stepSound: (direction: 1 | -1) => void;
  /** The Board row: Auto, 3D or Classic. */
  readonly board: PlayerSettingRow;
  /** Moves the board style one step through Auto, 3D and Classic; saved as a player setting. */
  readonly stepBoard: (direction: 1 | -1) => void;
  /** The Drag help row: On or Off. */
  readonly dragHelp: PlayerSettingRow;
  /** Drag help up (1) turns it On, down (-1) turns it Off; saved as a player setting. */
  readonly stepDragHelp: (direction: 1 | -1) => void;
  /** Restores every development option to its default; Sound is left alone. */
  readonly reset: () => void;
};

/** The live options for the Options screen; every change goes through its store. */
export function useOptions(): UseOptionsResult {
  const { options: store, playerSettings, cancelGame } = useServices();
  const options = useAppOptions();
  const settings = usePlayerSettings();

  const step = useCallback(
    (key: AppOptionKey, direction: 1 | -1) => {
      const before = store.get();
      const next = stepAppOption(before, key, direction);
      void store.set(next);
      if (next.wordBank !== before.wordBank) {
        void cancelGame();
      }
    },
    [store, cancelGame],
  );

  const stepSound = useCallback(
    (direction: 1 | -1) => {
      const soundEnabled = direction === 1;
      if (soundEnabled) {
        soundPlayer.play('tap');
      }
      void playerSettings.set({ ...playerSettings.get(), soundEnabled });
    },
    [playerSettings],
  );

  const stepDragHelp = useCallback(
    (direction: 1 | -1) => {
      void playerSettings.set({ ...playerSettings.get(), dragHelpEnabled: direction === 1 });
    },
    [playerSettings],
  );

  const stepBoard = useCallback(
    (direction: 1 | -1) => {
      const current = playerSettings.get();
      const index = BOARD_STYLES.indexOf(current.boardStyle) + direction;
      const boardStyle = BOARD_STYLES[Math.min(BOARD_STYLES.length - 1, Math.max(0, index))];
      void playerSettings.set({ ...current, boardStyle });
    },
    [playerSettings],
  );

  const reset = useCallback(() => {
    const changesBank = store.get().wordBank !== DEFAULT_APP_OPTIONS.wordBank;
    void store.set(DEFAULT_APP_OPTIONS);
    if (changesBank) {
      void cancelGame();
    }
  }, [store, cancelGame]);

  const viewModel = useMemo(() => selectOptionsViewModel(options), [options]);
  const sound = useMemo(() => selectSoundRow(settings), [settings]);
  const board = useMemo(() => selectBoardRow(settings), [settings]);
  const dragHelp = useMemo(() => selectDragHelpRow(settings), [settings]);

  return useMemo(
    () => ({
      viewModel,
      step,
      sound,
      stepSound,
      board,
      stepBoard,
      dragHelp,
      stepDragHelp,
      reset,
    }),
    [viewModel, step, sound, stepSound, board, stepBoard, dragHelp, stepDragHelp, reset],
  );
}
