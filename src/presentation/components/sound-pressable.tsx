import { Pressable, type PressableProps } from 'react-native';
import { useOptionalServices } from '@/infrastructure/services/services-provider';
import { useSound } from '../hooks/use-sound';

/**
 * A Pressable for buttons (not cards or board slots) that plays the `tap` cue before its onPress.
 * A disabled button does not press, so it plays nothing. Outside a ServicesProvider there are no
 * player settings, so it plays nothing and behaves as a plain Pressable.
 */
export function SoundPressable(props: PressableProps) {
  const services = useOptionalServices();
  return services === null ? <Pressable {...props} /> : <TappingPressable {...props} />;
}

function TappingPressable({ onPress, ...rest }: PressableProps) {
  const playSound = useSound();
  return (
    <Pressable
      {...rest}
      onPress={(event) => {
        playSound('tap');
        onPress?.(event);
      }}
    />
  );
}
