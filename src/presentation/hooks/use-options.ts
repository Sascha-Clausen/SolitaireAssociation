import { useCallback, useMemo } from 'react';
import {
  DEFAULT_APP_OPTIONS,
  stepAppOption,
  type AppOptionKey,
} from '@/application/options/app-options';
import { useServices } from '@/infrastructure/services/services-provider';
import { soundPlayer } from '@/presentation/sound/sound-player';
import {
  selectOptionsViewModel,
  selectSoundRow,
  type OptionsViewModel,
  type SoundRow,
} from '../selectors/options-view-model';
import { useAppOptions } from './use-app-options';
import { usePlayerSettings } from './use-player-settings';

export type UseOptionsResult = {
  readonly viewModel: OptionsViewModel;
  /** Moves one option a step up (1) or down (-1); the running app sees it at once. */
  readonly step: (key: AppOptionKey, direction: 1 | -1) => void;
  /** The Sound row: its text and which stepper buttons apply. */
  readonly sound: SoundRow;
  /** Sound up (1) turns it On, down (-1) turns it Off; saved through the player settings. */
  readonly stepSound: (direction: 1 | -1) => void;
  /** Restores every development option to its default; Sound is left alone. */
  readonly reset: () => void;
};

/** The live options for the Options screen; every change goes through its store. */
export function useOptions(): UseOptionsResult {
  const { options: store, playerSettings } = useServices();
  const options = useAppOptions();
  const settings = usePlayerSettings();

  const step = useCallback(
    (key: AppOptionKey, direction: 1 | -1) => {
      void store.set(stepAppOption(store.get(), key, direction));
    },
    [store],
  );

  const stepSound = useCallback(
    (direction: 1 | -1) => {
      const soundEnabled = direction === 1;
      if (soundEnabled) {
        soundPlayer.play('tap');
      }
      void playerSettings.set({ soundEnabled });
    },
    [playerSettings],
  );

  const reset = useCallback(() => {
    void store.set(DEFAULT_APP_OPTIONS);
  }, [store]);

  const viewModel = useMemo(() => selectOptionsViewModel(options), [options]);
  const sound = useMemo(() => selectSoundRow(settings), [settings]);

  return useMemo(
    () => ({ viewModel, step, sound, stepSound, reset }),
    [viewModel, step, sound, stepSound, reset],
  );
}
