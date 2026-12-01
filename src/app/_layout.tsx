import { Stack } from 'expo-router';
import { ServicesProvider } from '@/infrastructure/services/services-provider';

export default function RootLayout() {
  return (
    <ServicesProvider>
      <Stack />
    </ServicesProvider>
  );
}
