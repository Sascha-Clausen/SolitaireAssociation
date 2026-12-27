import { useIsFocused } from 'expo-router';
import { useHardwareBackSound } from '@/presentation/hooks/use-hardware-back-sound';
import { goBack } from '@/presentation/navigation/go-back';
import { ThrowLabScreen } from '@/presentation/screens/throw-lab-screen';

/** The Throw lab: a route in every build, opened from the Drag section of the Advanced settings. */
export default function ThrowLabRoute() {
  useHardwareBackSound(useIsFocused());

  return <ThrowLabScreen onBack={goBack} />;
}
