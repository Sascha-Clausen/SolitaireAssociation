import { useCallback, useSyncExternalStore } from 'react';
import { useServices } from '@/infrastructure/services/services-provider';
import { soundPlayer } from '@/presentation/sound/sound-player';
import type { SoundCue } from '@/presentation/sound/sound-cues';

/** Returns a function that plays a cue while Sound is on; it does nothing while Sound is off. */
export function useSound(): (cue: SoundCue) => void {
  const { playerSettings } = useServices();
  const { soundEnabled } = useSyncExternalStore(
    playerSettings.subscribe,
    playerSettings.get,
    playerSettings.get,
  );
  return useCallback(
    (cue: SoundCue) => {
      if (soundEnabled) {
        soundPlayer.play(cue);
      }
    },
    [soundEnabled],
  );
}
