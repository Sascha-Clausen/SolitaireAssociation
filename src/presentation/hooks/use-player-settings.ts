import { useSyncExternalStore } from 'react';
import type { PlayerSettings } from '@/application/player-settings/player-settings';
import { useServices } from '@/infrastructure/services/services-provider';

/** The live player settings (the Sound switch); the component re-renders when one changes. */
export function usePlayerSettings(): PlayerSettings {
  const { playerSettings } = useServices();
  return useSyncExternalStore(playerSettings.subscribe, playerSettings.get, playerSettings.get);
}
