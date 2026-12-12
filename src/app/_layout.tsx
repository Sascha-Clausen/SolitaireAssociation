import { useEffect, useMemo } from 'react';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { warmAccessibilityFlags } from '@/presentation/accessibility-store';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { appFonts } from '@/presentation/fonts';
import { colors } from '@/presentation/theme';

// Keep the splash screen up until the Fredoka and Nunito faces are ready.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const services = useMemo(() => createAppServices(), []);
  const [fontsLoaded, fontError] = useFonts(appFonts);
  // A font that fails to load falls back to the system face; the game still starts.
  const fontsReady = fontsLoaded || fontError !== null;

  useEffect(() => {
    configureAudio();
    soundPlayer.preload();
    return warmAccessibilityFlags();
  }, []);

  useEffect(() => {
    if (fontsReady) {
      void SplashScreen.hideAsync();
    }
  }, [fontsReady]);

  if (!fontsReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ServicesProvider services={services}>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.felt },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="custom" />
            <Stack.Screen name="options" />
            <Stack.Screen name="game/[levelId]" />
          </Stack>
        </ServicesProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
