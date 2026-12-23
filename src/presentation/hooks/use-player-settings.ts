import { useEffect, useState, useSyncExternalStore } from 'react';
import type { PlayerSettings } from '@/application/player-settings/player-settings';
import { useServices } from '@/presentation/services-context';

/** The live player settings (the Sound switch); the component re-renders when one changes. */
export function usePlayerSettings(): PlayerSettings {
  const { playerSettings } = useServices();
  return useSyncExternalStore(playerSettings.subscribe, playerSettings.get, playerSettings.get);
}

/**
 * Whether the saved player settings have been read (or found missing or unreadable), so a look the
 * player chose is in place before the first screen draws.
 */
export function usePlayerSettingsLoaded(): boolean {
  const { playerSettings } = useServices();
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void playerSettings.load().finally(() => {
      if (active) setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [playerSettings]);

  return loaded;
}
