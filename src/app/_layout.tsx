import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import { colors } from '@/presentation/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ServicesProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.felt },
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="game/[levelId]" />
        </Stack>
      </ServicesProvider>
    </SafeAreaProvider>
  );
}
