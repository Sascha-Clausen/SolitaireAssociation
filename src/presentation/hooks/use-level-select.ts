import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadLevelSelect } from '@/application/use-cases/load-level-select';
import { useServices } from '@/infrastructure/services/services-provider';
import {
  selectLevelSelectViewModel,
  type LevelSelectViewModel,
} from '../selectors/level-select-view-model';

export type UseLevelSelectResult = {
  readonly viewModel: LevelSelectViewModel | null;
  readonly loading: boolean;
  readonly error: string | null;
  readonly reload: () => void;
};

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Loads the level list, completion progress, and the active save for the level-select screen.
 */
export function useLevelSelect(): UseLevelSelectResult {
  const services = useServices();
  const [viewModel, setViewModel] = useState<LevelSelectViewModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    loadLevelSelect(services)
      .then((data) => {
        if (cancelled) {
          return;
        }
        setViewModel(selectLevelSelectViewModel(data));
        setLoading(false);
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        setError(toMessage(cause));
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [services, reloadToken]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadToken((token) => token + 1);
  }, []);

  return useMemo(
    () => ({ viewModel, loading, error, reload }),
    [viewModel, loading, error, reload],
  );
}
