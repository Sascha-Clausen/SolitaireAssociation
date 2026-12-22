import type { ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, type Metrics } from 'react-native-safe-area-context';

const defaultMetrics: Metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

/**
 * Gives screen tests a deterministic safe-area inset instead of depending on the test host.
 */
export function TestSafeArea({
  children,
  metrics = defaultMetrics,
}: {
  readonly children: ReactNode;
  readonly metrics?: Metrics;
}) {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={metrics}>{children}</SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
