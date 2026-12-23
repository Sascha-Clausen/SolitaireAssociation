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
import { selectContinueItem } from '../selectors/difficulty-picker-view-model';
import { useGenerationRequest } from './use-generation-request';
import { useSound } from './use-sound';

export type UseCustomSettingsResult = {
  readonly viewModel: CustomSettingsViewModel;
  /** True until the saved values and the saved game have been read. */
  readonly loading: boolean;
  /** True while a level is being searched for. */
  readonly generating: boolean;
  /** Why the last search failed, or `null`. Cleared when a value changes or a search starts. */
  readonly error: string | null;
  /** Moves one setting a step up (1) or down (-1) and saves. Ignored while loading or searching. */
  readonly step: (key: CustomSettingKey, direction: 1 | -1) => void;
  /** Restores and saves every starting value. Ignored while loading or searching. */
  readonly reset: () => void;
  /** Saves the values on screen, searches for a level from them and passes its ID on. */
  readonly generate: () => void;
  /** Cancels the running search: no game is saved, opened or reported as failed. */
  readonly cancel: () => void;
};

/** Reads the saved Custom settings and game for the Custom screen, changes them and generates. */
export function useCustomSettings(onGenerated: (levelId: string) => void): UseCustomSettingsResult {
  const services = useServices();
  const strings = useStrings();
  const playSound = useSound();
  const [settings, setSettings] = useState<CustomSettings>(DEFAULT_CUSTOM_SETTINGS);
  // The newest values: two taps in one frame both count.
  const settingsRef = useRef(settings);
  const [saved, setSaved] = useState<GameSaveV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const { generating, isGenerating, run, cancel } = useGenerationRequest();
  const [failure, setFailure] = useState<{ readonly cause: unknown } | null>(null);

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
      if (loading || isGenerating()) {
        return;
      }
      const changed = next(settingsRef.current);
      settingsRef.current = changed;
      setSettings(changed);
      setFailure(null);
      void services.saveCustomSettings(changed);
    },
    [services, loading, isGenerating],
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
    if (isGenerating()) {
      return;
    }
    setFailure(null);

    run((signal) => services.createCustomGame(settingsRef.current, signal), {
      onFound: (levelId) => {
        playSound('deal');
        onGenerated(levelId);
      },
      onFailed: (cause) => setFailure({ cause }),
    });
  }, [services, onGenerated, playSound, isGenerating, run]);

  const inProgressName = useMemo(
    () => selectContinueItem(saved, strings)?.name ?? null,
    [saved, strings],
  );

  const viewModel = useMemo(
    () => selectCustomSettingsViewModel(settings, { inProgressName }, strings),
    [settings, inProgressName, strings],
  );
  const error = useMemo(
    () => (failure === null ? null : describeCustomGenerationError(failure.cause, strings)),
    [failure, strings],
  );

  return useMemo(
    () => ({ viewModel, loading, generating, error, step, reset, generate, cancel }),
    [viewModel, loading, generating, error, step, reset, generate, cancel],
  );
}
