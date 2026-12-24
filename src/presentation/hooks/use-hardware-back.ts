import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';
import { useSound } from './use-sound';

/**
 * While `active`, the Android back button and gesture play the `tap` cue and run `onBack` instead of
 * the navigator.
 */
export function useHardwareBack(active: boolean, onBack: () => void): void {
  const playSound = useSound();
  const onBackRef = useRef(onBack);
  const playSoundRef = useRef(playSound);
  useEffect(() => {
    onBackRef.current = onBack;
    playSoundRef.current = playSound;
  }, [onBack, playSound]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      playSoundRef.current('tap');
      onBackRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [active]);
}
