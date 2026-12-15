import { useEffect, useMemo } from 'react';
import { DarkTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { warmAccessibilityFlags } from '@/presentation/accessibility-store';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { AppThemeProvider, ThemeBackground, useTheme } from '@/presentation/themes';

export default function RootLayout() {
  const services = useMemo(() => createAppServices(), []);

  useEffect(() => {
    configureAudio();
    soundPlayer.preload();
    return warmAccessibilityFlags();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ServicesProvider services={services}>
          <AppThemeProvider>
            <ThemedStack />
          </AppThemeProvider>
        </ServicesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Screens paint nothing of their own, so the theme's background shows through every one. */
const TRANSPARENT_NAVIGATION = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent' },
};

/** The screens over the theme's background art, which stays put while screens change. */
function ThemedStack() {
  const theme = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.screen }}>
      <ThemeBackground />
      <StatusBar style={theme.statusBar} />
      <NavigationThemeProvider value={TRANSPARENT_NAVIGATION}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: 'transparent' },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="custom" />
          <Stack.Screen name="options" />
          <Stack.Screen name="game/[levelId]" />
        </Stack>
      </NavigationThemeProvider>
    </View>
  );
}
