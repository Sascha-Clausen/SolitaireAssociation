import { useEffect, useMemo } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { warmAccessibilityFlags } from '@/presentation/accessibility-store';
import { soundPlayer, configureAudio } from '@/presentation/sound/sound-player';
import { colors } from '@/presentation/theme';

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
