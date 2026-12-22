import { useCallback, useMemo } from 'react';
import {
  DEFAULT_APP_OPTIONS,
  stepAppOption,
  type AppOptionKey,
} from '@/application/options/app-options';
import { useServices } from '@/presentation/services-context';
import { selectOptionsViewModel, type OptionsViewModel } from '../selectors/options-view-model';
import { changedCue, soundBanksOf } from '../sound/sound-banks';
import { soundPlayer } from '../sound/sound-player';
import { useAppOptions } from './use-app-options';
import { useSound } from './use-sound';

export type UseOptionsResult = {
  readonly viewModel: OptionsViewModel;
  /**
   * Moves one option a step up (1) or down (-1); the running app sees it at once. A step in the
   * sound menu plays the newly chosen sound.
   */
  readonly step: (key: AppOptionKey, direction: 1 | -1) => void;
  /** Restores every development option to its default; the player settings are left alone. */
  readonly reset: () => void;
};

/** The live development options for the Options screen; every change goes through its store. */
export function useOptions(): UseOptionsResult {
  const { options: store } = useServices();
  const options = useAppOptions();
  const playSound = useSound();

  const step = useCallback(
    (key: AppOptionKey, direction: 1 | -1) => {
      const before = store.get();
      const after = stepAppOption(before, key, direction);
      void store.set(after);
      const banks = soundBanksOf(after);
      const cue = changedCue(soundBanksOf(before), banks);
      if (cue !== null) {
        // `useSoundBanks` sets the banks only after the next render, too late for this sound.
        soundPlayer.setBanks(banks);
        playSound(cue);
      }
    },
    [store, playSound],
  );

  const reset = useCallback(() => {
    void store.set(DEFAULT_APP_OPTIONS);
  }, [store]);

  const viewModel = useMemo(() => selectOptionsViewModel(options), [options]);

  return useMemo(() => ({ viewModel, step, reset }), [viewModel, step, reset]);
}
