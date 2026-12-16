import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { ThemeBackground } from './theme-background';
import { useThemedStyles } from './theme-context';
import type { Theme } from './theme-types';

/**
 * One screen of the stack over its own copy of the theme's background. Every screen is opaque, so
 * while one screen slides over another the screen below never shows through.
 */
export function ThemedScreen({ children }: { children: ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View testID="themed-screen" style={styles.screen}>
      <ThemeBackground />
      {children}
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({ screen: { flex: 1, backgroundColor: theme.colors.screen } });
