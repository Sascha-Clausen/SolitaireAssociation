import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { useServices } from '@/presentation/services-context';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import {
  selectDifficultyPickerViewModel,
  type DifficultyPickerViewModel,
} from '../selectors/difficulty-picker-view-model';
import { useGenerationRequest } from './use-generation-request';
import { useSound } from './use-sound';

export type UseDifficultyPickerResult = {
  readonly viewModel: DifficultyPickerViewModel;
  /** True until the saved game has been read. */
  readonly loading: boolean;
  readonly generating: boolean;
  readonly error: string | null;
  readonly generate: (difficulty: Difficulty) => void;
  /** Generates again at the difficulty that failed. */
  readonly retry: () => void;
  readonly reload: () => void;
  /** Cancels the running search: no game is saved, opened or reported as failed. */
  readonly cancel: () => void;
};

type GenerationFailure = { readonly difficulty: Difficulty; readonly cause: unknown };

/**
 * Reads the active save for the difficulty picker and generates new games. `onGenerated` receives
 * the ID of each level that was generated; its save may still be running.
 */
export function useDifficultyPicker(
  onGenerated: (levelId: string) => void,
): UseDifficultyPickerResult {
  const services = useServices();
  const strings = useStrings();
  const playSound = useSound();
  const [saved, setSaved] = useState<GameSaveV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const { generating, isGenerating, run, cancel } = useGenerationRequest();
  const [failure, setFailure] = useState<GenerationFailure | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    services.loadActiveSave().then((savedGame) => {
      if (cancelled) {
        return;
      }
      setSaved(savedGame);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [services, reloadToken]);

  const reload = useCallback(() => {
    setLoading(true);
    setFailure(null);
    setReloadToken((token) => token + 1);
  }, []);

  const generate = useCallback(
    (difficulty: Difficulty) => {
      if (isGenerating()) {
        return;
      }
      setFailure(null);

      run((signal) => services.createGeneratedGame(difficulty, signal), {
        onFound: (levelId) => {
          playSound('deal');
          onGenerated(levelId);
        },
        onFailed: (cause) => setFailure({ difficulty, cause }),
      });
    },
    [services, onGenerated, playSound, isGenerating, run],
  );

  const retry = useCallback(() => {
    if (failure) {
      generate(failure.difficulty);
    }
  }, [failure, generate]);

  const viewModel = useMemo(
    () => selectDifficultyPickerViewModel(saved, strings),
    [saved, strings],
  );
  // Shown in the player's language; the application's own message is English (`errorText`).
  const error = useMemo(
    () => (failure === null ? null : errorText(failure.cause, strings)),
    [failure, strings],
  );

  return useMemo(
    () => ({ viewModel, loading, generating, error, generate, retry, reload, cancel }),
    [viewModel, loading, generating, error, generate, retry, reload, cancel],
  );
}
