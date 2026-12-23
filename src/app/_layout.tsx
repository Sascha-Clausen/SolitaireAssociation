import { useEffect, useMemo } from 'react';
import { DarkTheme, ThemeProvider as NavigationThemeProvider, usePathname } from 'expo-router';
import { Stack } from 'expo-router/js-stack';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { useSoundBanks } from '@/presentation/hooks/use-sound-banks';
import { StringsProvider } from '@/presentation/i18n/strings-context';
import { ServicesProvider } from '@/presentation/services-context';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { NewGameProvider } from '@/presentation/new-game/new-game-context';
import {
  backgroundDepth,
  slideInterpolator,
  slideTransitionSpec,
} from '@/presentation/navigation/screen-transition';
import { AppThemeProvider, PanningBackground, useTheme } from '@/presentation/themes';

// The splash stays up until the player's theme is known (`ThemedStack` hides it).
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const services = useMemo(() => createAppServices(), []);

  useEffect(() => {
    configureAudio();
    soundPlayer.preload();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ServicesProvider services={services}>
          <AppThemeProvider>
            <StringsProvider>
              <NewGameProvider>
                <ThemedStack />
              </NewGameProvider>
            </StringsProvider>
          </AppThemeProvider>
        </ServicesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/** Transparent, so the shared background behind the stack shows through every screen. */
const NAVIGATION_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: 'transparent', card: 'transparent' },
};

/**
 * The theme's background is drawn once, behind a transparent stack, and pans as screens slide
 * (`docs/adr/0028-one-meadow-pans-behind-the-screens.md`). No screen paints a background of its own.
 * It is the JavaScript stack, which keeps the leaving screen mounted until its slide has ended; the
 * native stack drops a leaving screen's content on Android first (`docs/adr/0033-js-stack-keeps-the-leaving-screen-mounted.md`).
 */
function ThemedStack() {
  const theme = useTheme();
  const depth = backgroundDepth(usePathname());
  useSoundBanks();

  // This mounts only once the saved theme has been read, so the first frame is the right look.
  useEffect(() => {
    SplashScreen.hide();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.screen }}>
      <StatusBar style={theme.statusBar} />
      <PanningBackground depth={depth} />
      <NavigationThemeProvider value={NAVIGATION_THEME}>
        <Stack
          screenOptions={{
            headerShown: false,
            // A card draws no fill, overlay or shadow, and the one below stays rendered, so the
            // shared background shows through and the screens slide full width over it.
            cardStyle: { backgroundColor: 'transparent' },
            cardOverlayEnabled: false,
            cardShadowEnabled: false,
            detachPreviousScreen: false,
            animation: 'default',
            transitionSpec: slideTransitionSpec,
            cardStyleInterpolator: slideInterpolator,
          }}
        >
          {/* Back with no history replaces a screen with the start screen: it slides like Back. */}
          <Stack.Screen name="index" options={{ animationTypeForReplace: 'pop' }} />
          <Stack.Screen name="custom" options={{ animationTypeForReplace: 'pop' }} />
          <Stack.Screen name="options" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="game/[levelId]" />
        </Stack>
      </NavigationThemeProvider>
    </View>
  );
}
