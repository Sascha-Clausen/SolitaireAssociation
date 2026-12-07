import type { GenerationClock } from '@/application/ports/generation-clock';

/**
 * The app's clock for the Custom search. The time limit reads `performance.now`, which never goes
 * back, so a wall-clock change cannot stretch or cut it. The yield is a zero-delay timeout, so
 * work queued before it (the spinner's frames) runs before the next seed.
 */
export const systemGenerationClock: GenerationClock = {
  now: () => performance.now(),
  yield: () => new Promise<void>((resolve) => setTimeout(resolve, 0)),
};
