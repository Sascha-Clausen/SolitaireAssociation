import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { useServices } from '@/presentation/services-context';
import { errorText } from '../i18n/error-text';
import { useNewGame } from '../new-game/new-game-context';
import { useStrings } from '../i18n/strings-context';
import {
  selectDifficultyPickerViewModel,
  type DifficultyPickerViewModel,
} from '../selectors/difficulty-picker-view-model';

export type UseDifficultyPickerResult = {
  readonly viewModel: DifficultyPickerViewModel;
  /** True until the saved game has been read. */
  readonly loading: boolean;
  /** Why the last new game of a difficulty could not be made, or `null`. */
  readonly error: string | null;
  readonly generate: (difficulty: Difficulty) => void;
  /** Asks again for the difficulty that failed. */
  readonly retry: () => void;
  readonly reload: () => void;
};

/**
 * Reads the active save for the difficulty picker and asks for new games. The level itself is
 * searched for on the game screen, which `onOpenNewGame` opens (ADR-0041).
 */
export function useDifficultyPicker(onOpenNewGame: () => void): UseDifficultyPickerResult {
  const services = useServices();
  const strings = useStrings();
  const { failure, open } = useNewGame();
  const [saved, setSaved] = useState<GameSaveV2 | null>(null);
  const [loading, setLoading] = useState(true);
  const [reloadToken, setReloadToken] = useState(0);
  // Stops a second press before the game screen covers this one.
  const openingRef = useRef(false);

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
    openingRef.current = false;
    setLoading(true);
    setReloadToken((token) => token + 1);
  }, []);

  const generate = useCallback(
    (difficulty: Difficulty) => {
      if (openingRef.current) {
        return;
      }
      openingRef.current = true;
      open({ mode: difficulty });
      onOpenNewGame();
    },
    [open, onOpenNewGame],
  );

  const retry = useCallback(() => {
    if (failure && failure.request.mode !== 'custom') {
      generate(failure.request.mode);
    }
  }, [failure, generate]);

  const viewModel = useMemo(
    () => selectDifficultyPickerViewModel(saved, strings),
    [saved, strings],
  );
  // Shown in the player's language; the application's own message is English (`errorText`).
  const error = useMemo(
    () =>
      failure === null || failure.request.mode === 'custom'
        ? null
        : errorText(failure.cause, strings),
    [failure, strings],
  );

  return useMemo(
    () => ({ viewModel, loading, error, generate, retry, reload }),
    [viewModel, loading, error, generate, retry, reload],
  );
}
