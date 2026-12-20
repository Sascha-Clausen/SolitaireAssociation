import { useCallback, useMemo } from 'react';
import {
  DEFAULT_APP_OPTIONS,
  stepAppOption,
  type AppOptionKey,
} from '@/application/options/app-options';
import { useServices } from '@/presentation/services-context';
import { selectOptionsViewModel, type OptionsViewModel } from '../selectors/options-view-model';
import { useAppOptions } from './use-app-options';

export type UseOptionsResult = {
  readonly viewModel: OptionsViewModel;
  /** Moves one option a step up (1) or down (-1); the running app sees it at once. */
  readonly step: (key: AppOptionKey, direction: 1 | -1) => void;
  /** Restores every development option to its default; the player settings are left alone. */
  readonly reset: () => void;
};

/** The live development options for the Options screen; every change goes through its store. */
export function useOptions(): UseOptionsResult {
  const { options: store } = useServices();
  const options = useAppOptions();

  const step = useCallback(
    (key: AppOptionKey, direction: 1 | -1) => {
      void store.set(stepAppOption(store.get(), key, direction));
    },
    [store],
  );

  const reset = useCallback(() => {
    void store.set(DEFAULT_APP_OPTIONS);
  }, [store]);

  const viewModel = useMemo(() => selectOptionsViewModel(options), [options]);

  return useMemo(() => ({ viewModel, step, reset }), [viewModel, step, reset]);
}
