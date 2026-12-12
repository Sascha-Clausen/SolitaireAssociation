import { ImageBackground, StyleSheet } from 'react-native';
import { textures } from '../textures';

/**
 * The faint dot texture of the felt, one repeated tile laid over the felt colour behind the board.
 * It ignores touches and is hidden from VoiceOver.
 */
export function FeltTexture() {
  return (
    <ImageBackground
      testID="felt-texture"
      source={textures.feltDots}
      resizeMode="repeat"
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    />
  );
}
