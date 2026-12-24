import * as Clipboard from 'expo-clipboard';
import { useCallback, useMemo } from 'react';
import { useStrings } from '../i18n/strings-context';
import { DEFAULT_APP_OPTIONS, readAppOptions, setAppOption } from '../options/app-options';
import {
  selectThrowLabViewModel,
  THROW_LAB_KEYS,
  throwLabSnippet,
  type SliderRowViewModel,
  type ThrowLabKey,
} from '../selectors/throw-lab-view-model';
import { useServices } from '../services-context';
import { useAppOptions } from './use-app-options';

export type UseThrowLabResult = {
  readonly rows: readonly SliderRowViewModel[];
  /** Sets one value; the running app sees it at once. */
  readonly change: (key: ThrowLabKey, value: number) => void;
  /** Restores the six values of the lab, and leaves every other option alone. */
  readonly reset: () => void;
  /** Puts the six values on the clipboard; false when that failed. */
  readonly copy: () => Promise<boolean>;
};

/** The values the Throw lab tunes; every change goes through the options store. */
export function useThrowLab(): UseThrowLabResult {
  const { options: store } = useServices();
  const options = useAppOptions();
  const strings = useStrings();

  const change = useCallback(
    (key: ThrowLabKey, value: number) => {
      const before = readAppOptions(store.get());
      const after = setAppOption(before, key, value);
      // A slider fires many times per step, and each set is saved.
      if (after[key] !== before[key]) {
        void store.set(after);
      }
    },
    [store],
  );

  const reset = useCallback(() => {
    const defaults = Object.fromEntries(
      THROW_LAB_KEYS.map((key) => [key, DEFAULT_APP_OPTIONS[key]]),
    );
    void store.set({ ...readAppOptions(store.get()), ...defaults });
  }, [store]);

  const copy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(throwLabSnippet(readAppOptions(store.get())));
      return true;
    } catch (error: unknown) {
      console.warn('Failed to copy the throw values.', error);
      return false;
    }
  }, [store]);

  const rows = useMemo(() => selectThrowLabViewModel(options, strings), [options, strings]);

  return { rows, change, reset, copy };
}
