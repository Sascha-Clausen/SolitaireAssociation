import { useMemo, useSyncExternalStore } from 'react';
import { readAppOptions, type AppOptions } from '@/presentation/options/app-options';
import { useServices } from '@/presentation/services-context';

/** The live advanced settings; the component re-renders when one changes. */
export function useAppOptions(): AppOptions {
  const { options } = useServices();
  const stored = useSyncExternalStore(options.subscribe, options.get, options.get);
  return useMemo(() => readAppOptions(stored), [stored]);
}
