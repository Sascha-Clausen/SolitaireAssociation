import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import {
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import { useServices } from '@/presentation/services-context';
import {
  describeCustomGenerationError,
  selectCustomSettingsViewModel,
  stepCustomSetting,
  type CustomSettingsViewModel,
} from '../selectors/custom-settings-view-model';
import { useStrings } from '../i18n/strings-context';
import { useNewGame } from '../new-game/new-game-context';
import { selectContinueItem } from '../selectors/difficulty-picker-view-model';

export type UseCustomSettingsResult = {
  readonly viewModel: CustomSettingsViewModel;
  /** True until the saved values and the saved game have been read. */
  readonly loading: boolean;
  /** Why the last search failed, or `null`. Cleared when a value changes or a search starts. */
  readonly error: string | null;
  /** Moves one setting a step up (1) or down (-1) and saves. Ignored while loading or starting. */
  readonly step: (key: CustomSettingKey, direction: 1 | -1) => void;
  /** Restores and saves every starting value. Ignored while loading or starting. */
  readonly reset: () => void;
  /** Saves the values on screen and asks for a level from them. */
  readonly generate: () => void;
};

/**
 * Reads the saved Custom settings and game for the Custom screen, changes them and asks for a
 * level. The level itself is searched for on the game screen, which `onOpenNewGame` opens.
 */
export function useCustomSettings(onOpenNewGame: () => void): UseCustomSettingsResult {
  const services = useServices();
  const strings = useStrings();
  const [settings, setSettings] = useState<CustomSettings>(DEFAULT_CUSTOM_SETTINGS);
  // The newest values: two taps in one frame both count.
  const settingsRef = useRef(settings);
  const [saved, setSaved] = useState<GameSaveV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const { failure, open, clearFailure } = useNewGame();
  // Stops a second press before the game screen replaces this one.
  const openedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([services.loadCustomSettings(), services.loadActiveSave()]).then(
      ([loaded, savedGame]) => {
        if (cancelled) {
          return;
        }
        settingsRef.current = loaded;
        setSettings(loaded);
        setSaved(savedGame);
        setLoading(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [services]);

  const change = useCallback(
    (next: (current: CustomSettings) => CustomSettings) => {
      if (loading || openedRef.current) {
        return;
      }
      const changed = next(settingsRef.current);
      settingsRef.current = changed;
      setSettings(changed);
      clearFailure();
      void services.saveCustomSettings(changed);
    },
    [services, loading, clearFailure],
  );

  const step = useCallback(
    (key: CustomSettingKey, direction: 1 | -1) => {
      change((current) => stepCustomSetting(current, key, direction));
    },
    [change],
  );

  const reset = useCallback(() => {
    change(() => DEFAULT_CUSTOM_SETTINGS);
  }, [change]);

  const generate = useCallback(() => {
    if (openedRef.current) {
      return;
    }
    openedRef.current = true;
    void services.saveCustomSettings(settingsRef.current);
    open({ mode: 'custom', settings: settingsRef.current });
    onOpenNewGame();
  }, [services, open, onOpenNewGame]);

  const inProgressName = useMemo(
    () => selectContinueItem(saved, strings)?.name ?? null,
    [saved, strings],
  );

  const viewModel = useMemo(
    () => selectCustomSettingsViewModel(settings, { inProgressName }, strings),
    [settings, inProgressName, strings],
  );
  const error = useMemo(
    () =>
      failure === null || failure.request.mode !== 'custom'
        ? null
        : describeCustomGenerationError(failure.cause, strings),
    [failure, strings],
  );

  return useMemo(
    () => ({ viewModel, loading, error, step, reset, generate }),
    [viewModel, loading, error, step, reset, generate],
  );
}
