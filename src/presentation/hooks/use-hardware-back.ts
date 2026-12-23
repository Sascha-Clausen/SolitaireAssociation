import { useEffect, useRef } from 'react';
import { BackHandler } from 'react-native';

/** While `active`, the Android back button and gesture run `onBack` instead of the navigator. */
export function useHardwareBack(active: boolean, onBack: () => void): void {
  const onBackRef = useRef(onBack);
  useEffect(() => {
    onBackRef.current = onBack;
  }, [onBack]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onBackRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [active]);
}
