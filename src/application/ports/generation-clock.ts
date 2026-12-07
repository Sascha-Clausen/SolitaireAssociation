/**
 * Time and yielding for the Custom search. The app reads the real clock; tests fake it, so the
 * time limit does not depend on the machine.
 */
export interface GenerationClock {
  /** Milliseconds from an arbitrary origin. It never goes back. */
  now(): number;
  /** Lets the UI run before the next seed. */
  yield(): Promise<void>;
}
