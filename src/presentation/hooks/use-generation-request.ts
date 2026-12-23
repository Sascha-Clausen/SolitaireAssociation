import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

type GenerationCallbacks = {
  readonly onFound: (levelId: string) => void;
  readonly onFailed: (cause: unknown) => void;
};

export type GenerationRequest = {
  /** True while a level is being searched for. */
  readonly generating: boolean;
  /** As `generating`, but up to date within the same frame. */
  readonly isGenerating: () => boolean;
  /** Starts a search, unless one is running. A cancelled search calls neither callback. */
  readonly run: (
    search: (signal: AbortSignal) => Promise<{ readonly levelId: string }>,
    callbacks: GenerationCallbacks,
  ) => void;
  /** Cancels the running search, if any. */
  readonly cancel: () => void;
};

/** The one level search a screen may have running. It is cancelled when the screen unmounts. */
export function useGenerationRequest(): GenerationRequest {
  const [generating, setGenerating] = useState(false);
  // State updates too late to stop a second press in the same frame.
  const currentRef = useRef<AbortController | null>(null);

  const isGenerating = useCallback(() => currentRef.current !== null, []);

  const cancel = useCallback(() => {
    if (currentRef.current === null) {
      return;
    }
    currentRef.current.abort();
    currentRef.current = null;
    setGenerating(false);
  }, []);

  const run = useCallback<GenerationRequest['run']>((search, { onFound, onFailed }) => {
    if (currentRef.current !== null) {
      return;
    }
    const controller = new AbortController();
    // A cancelled search that ends late must not touch a newer one.
    const isCurrent = () => currentRef.current === controller;
    currentRef.current = controller;
    setGenerating(true);

    search(controller.signal)
      .then(({ levelId }) => {
        if (isCurrent()) {
          onFound(levelId);
        }
      })
      .catch((cause: unknown) => {
        if (isCurrent()) {
          onFailed(cause);
        }
      })
      .finally(() => {
        if (isCurrent()) {
          currentRef.current = null;
          setGenerating(false);
        }
      });
  }, []);

  useEffect(() => cancel, [cancel]);

  return useMemo(
    () => ({ generating, isGenerating, run, cancel }),
    [generating, isGenerating, run, cancel],
  );
}
