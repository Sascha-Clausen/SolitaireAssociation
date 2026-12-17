import { MaterialSymbols_400Regular_Filled } from '@expo-google-fonts/material-symbols/400Regular_Filled';
import { SymbolView } from 'expo-symbols';
import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import type { AndroidSymbolName } from './symbol-names';

/** Material Symbols, filled, regular weight: the look of every icon in the app. */
const FILLED = {
  name: 'MaterialSymbols_400Regular_Filled',
  font: MaterialSymbols_400Regular_Filled,
};

export type SymbolIconProps = {
  /** The Material Symbol drawn on Android (and the web). */
  readonly android: AndroidSymbolName;
  /** The SF Symbol drawn on iOS; without one, iOS shows `fallback`. */
  readonly ios?: string;
  readonly size: number;
  readonly color: string;
  readonly fallback?: ReactNode;
  readonly style?: StyleProp<ViewStyle>;
  readonly testID?: string;
};

/** One icon, hidden from screen readers: the control or card around it carries the label. */
export function SymbolIcon({
  android,
  ios,
  size,
  color,
  fallback = null,
  style,
  testID,
}: SymbolIconProps) {
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}
    >
      <SymbolView
        // An SF Symbol name type is a long string union; ours are checked against iOS by hand.
        name={{ android, web: android, ...(ios ? { ios: ios as never } : {}) }}
        size={size}
        tintColor={color}
        weight={{ ios: 'regular', android: FILLED }}
        fallback={fallback}
      />
    </View>
  );
}
