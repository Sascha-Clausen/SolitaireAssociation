import { useEffect, useState } from 'react';
import { COUNT_STEP_MS } from '../layout/card-motion-pose';

/** A count that is on its way up. */
export type CountUp = {
  /** A new key counts again. */
  readonly key: number;
  readonly from: number;
  /** When the counting starts, for the landing of a flight. */
  readonly delayMs?: number;
  /** The time of one step, when the usual one would take too long. */
  readonly stepMs?: number;
};

/** `current`, reached one step at a time from `countUp.from`, also on mount. */
export function useCountUp(current: number, countUp: CountUp | null): number {
  const key = countUp?.key ?? null;
  const from = countUp?.from ?? current;
  const delayMs = countUp?.delayMs ?? 0;
  const stepMs = countUp?.stepMs ?? COUNT_STEP_MS;
  const [count, setCount] = useState({ key, shown: from });
  // Set during render, so the first frame already shows the starting count.
  if (count.key !== key) {
    setCount({ key, shown: from });
  }

  const counting = key !== null && count.shown < current;
  useEffect(() => {
    if (!counting) {
      return;
    }
    const timer = setTimeout(
      () => setCount((now) => ({ ...now, shown: now.shown + 1 })),
      count.shown === from ? delayMs : stepMs,
    );
    return () => clearTimeout(timer);
  }, [counting, count.shown, from, delayMs, stepMs]);

  return counting ? count.shown : current;
}
