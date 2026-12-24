import { useEffect, useMemo } from 'react';
import {
  DarkTheme,
  router,
  ThemeProvider as NavigationThemeProvider,
  useIsFocused,
  usePathname,
  type ErrorBoundaryProps,
} from 'expo-router';
import { Stack } from 'expo-router/js-stack';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { consoleLogger, createAppServices } from '@/infrastructure/services/composition-root';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { AppOpening } from '@/presentation/components/app-opening';
import { useHardwareBackSound } from '@/presentation/hooks/use-hardware-back-sound';
import { useSoundBanks } from '@/presentation/hooks/use-sound-banks';
import {
  STRINGS,
  StringsProvider,
  StringsTableProvider,
} from '@/presentation/i18n/strings-context';
import { ServicesProvider } from '@/presentation/services-context';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { NewGameProvider } from '@/presentation/new-game/new-game-context';
import {
  backgroundDepth,
  slideInterpolator,
  slideTransitionSpec,
} from '@/presentation/navigation/screen-transition';
import { RecoveryScreen } from '@/presentation/screens/recovery-screen';
import {
  AppThemeProvider,
  BackgroundBoundary,
  PanningBackground,
  useTheme,
} from '@/presentation/themes';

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

function logRenderError(error: unknown) {
  consoleLogger.warn('Failed to draw a screen.', error);
}

/** Replaces one screen that failed; the stack, the theme and the language around it still work. */
function ScreenRecovery({ error, retry }: ErrorBoundaryProps) {
  const pathname = usePathname();
  useEffect(() => logRenderError(error), [error]);
  // The failed route took its own hook with it.
  useHardwareBackSound(useIsFocused());

  const backToStart = () => {
    // The start screen itself failed: there is nowhere to go back to, so draw it again.
    if (pathname === '/') {
      void retry();
      return;
    }
    // No retry here: it would draw the broken screen again while it slides out.
    router.dismissTo('/');
  };

  return <RecoveryScreen onBackToStart={backToStart} />;
}

/**
 * Replaces the whole app when something around the screens failed. No provider is left, so it uses
 * the default theme and the default language. Expo Router finds it by its name.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  useEffect(() => {
    // The failure may have come before the layout could hide the splash screen.
    SplashScreen.hide();
    logRenderError(error);
  }, [error]);

  const backToStart = () => {
    router.dismissTo('/');
    void retry();
  };

  return (
    <StringsTableProvider strings={STRINGS[DEFAULT_PLAYER_SETTINGS.language]}>
      <View style={{ flex: 1, backgroundColor: theme.colors.screen }}>
        <StatusBar style={theme.statusBar} />
        <RecoveryScreen onBackToStart={backToStart} />
      </View>
    </StringsTableProvider>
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
      {/* The key gives another theme's art a new chance after one failed. */}
      <BackgroundBoundary key={theme.id} onError={logRenderError}>
        <PanningBackground depth={depth} />
      </BackgroundBoundary>
      <AppOpening>
        <NavigationThemeProvider value={NAVIGATION_THEME}>
          <Stack
            unstable_screenErrorBoundary={ScreenRecovery}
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
      </AppOpening>
    </View>
  );
}
