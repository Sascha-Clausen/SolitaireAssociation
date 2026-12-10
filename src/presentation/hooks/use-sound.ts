import { useCallback } from 'react';
import { soundPlayer } from '@/presentation/sound/sound-player';
import type { SoundCue } from '@/presentation/sound/sound-cues';
import { usePlayerSettings } from './use-player-settings';

/** Returns a function that plays a cue while Sound is on; it does nothing while Sound is off. */
export function useSound(): (cue: SoundCue) => void {
  const { soundEnabled } = usePlayerSettings();
  return useCallback(
    (cue: SoundCue) => {
      if (soundEnabled) {
        soundPlayer.play(cue);
      }
    },
    [soundEnabled],
  );
}
