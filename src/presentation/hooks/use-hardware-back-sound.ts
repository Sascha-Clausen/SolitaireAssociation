import { useEffect } from 'react';
import { router } from 'expo-router';
import { BackHandler } from 'react-native';
import { useSound } from './use-sound';

/**
 * While `active`, the Android back button and gesture play the `tap` cue of the on-screen Back
 * button. The press goes on to the navigator, which leaves the screen. Pass whether the screen is
 * focused: the screens below stay mounted. With no history the press leaves the app: no sound.
 */
export function useHardwareBackSound(active: boolean): void {
  const playSound = useSound();

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (router.canGoBack()) {
        playSound('tap');
      }
      return false;
    });
    return () => subscription.remove();
  }, [active, playSound]);
}
