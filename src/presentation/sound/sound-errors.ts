import type { SoundCue } from './sound-cues';

let last: string | null = null;

/** Keeps the latest playback failure, so the Advanced settings can show it without a computer. */
export function reportSoundError(cue: SoundCue, cause: unknown): void {
  const message = cause instanceof Error ? cause.message : String(cause);
  last = `${cue}: ${message}`;
  if (__DEV__) {
    console.warn(`Sound playback failed (${cue})`, message);
  }
}

/** The latest playback failure since the app started, or `null`. */
export function lastSoundError(): string | null {
  return last;
}
