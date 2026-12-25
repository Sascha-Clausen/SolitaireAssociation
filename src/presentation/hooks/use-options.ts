import { useCallback, useMemo } from 'react';
import { withAdvancedDefaults } from '@/application/player-settings/player-settings';
import {
  DEFAULT_APP_OPTIONS,
  readAppOptions,
  stepAppOption,
  type AppOptionKey,
} from '@/presentation/options/app-options';
import { haptics } from '../haptics';
import { useStrings } from '../i18n/strings-context';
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
   * sound menu plays the newly chosen sound, one of the vibration strength vibrates at the new
   * level.
   */
  readonly step: (key: AppOptionKey, direction: 1 | -1) => void;
  /**
   * Restores every setting on the screen to its default, Drag help and Word bank included; Sound,
   * Language and Theme are left alone.
   */
  readonly reset: () => void;
};

/** The live advanced settings for their screen; every change goes through its store. */
export function useOptions(): UseOptionsResult {
  const { options: store, playerSettings } = useServices();
  const options = useAppOptions();
  const playSound = useSound();
  const strings = useStrings();

  const step = useCallback(
    (key: AppOptionKey, direction: 1 | -1) => {
      const before = readAppOptions(store.get());
      const after = stepAppOption(before, key, direction);
      void store.set(after);
      if (after.hapticStrength !== before.hapticStrength) {
        haptics.move(after.hapticStrength);
      }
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
    void playerSettings.set(withAdvancedDefaults(playerSettings.get()));
  }, [store, playerSettings]);

  const viewModel = useMemo(() => selectOptionsViewModel(options, strings), [options, strings]);

  return useMemo(() => ({ viewModel, step, reset }), [viewModel, step, reset]);
}
