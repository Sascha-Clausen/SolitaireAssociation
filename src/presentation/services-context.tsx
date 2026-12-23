import { createContext, useContext, type ReactNode } from 'react';
import type { AppServices } from '@/application/app-services';

const ServicesContext = createContext<AppServices | null>(null);

export type ServicesProviderProps = {
  readonly children: ReactNode;
  /** The services built by the composition shell (`src/app/_layout.tsx`) or by a test. */
  readonly services: AppServices;
};

/** Makes the application services available to the presentation layer. */
export function ServicesProvider({ children, services }: ServicesProviderProps) {
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (services === null) {
    throw new Error('useServices must be used inside a ServicesProvider.');
  }

  return services;
}

/** Like useServices, but returns null outside a ServicesProvider instead of throwing. */
export function useOptionalServices(): AppServices | null {
  return useContext(ServicesContext);
}
