import { useSyncExternalStore } from 'react';
import type { AppOptions } from '@/application/options/app-options';
import { useServices } from '@/infrastructure/services/services-provider';

/** The live development options; the component re-renders when one changes. */
export function useAppOptions(): AppOptions {
  const { options } = useServices();
  return useSyncExternalStore(options.subscribe, options.get, options.get);
}
