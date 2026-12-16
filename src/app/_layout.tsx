import { useEffect, useMemo } from 'react';
import { DarkTheme, Stack, ThemeProvider as NavigationThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { warmAccessibilityFlags } from '@/presentation/accessibility-store';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { AppThemeProvider, ThemedScreen, useTheme } from '@/presentation/themes';

// The splash stays up until the player's theme is known (`ThemedStack` hides it).
void SplashScreen.preventAutoHideAsync();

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

/** Each screen paints the theme's background itself (`ThemedScreen`), so none is see-through. */
function ThemedStack() {
  const theme = useTheme();
  const navigationTheme = useMemo(
    () => ({
      ...DarkTheme,
      colors: { ...DarkTheme.colors, background: theme.colors.screen, card: theme.colors.screen },
    }),
    [theme],
  );

  // This mounts only once the saved theme has been read, so the first frame is the right look.
  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.screen }}>
      <StatusBar style={theme.statusBar} />
      <NavigationThemeProvider value={navigationTheme}>
        <Stack
          screenLayout={({ children }) => <ThemedScreen>{children}</ThemedScreen>}
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: theme.colors.screen },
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
