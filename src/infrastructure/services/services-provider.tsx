import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { createAppServices, type AppServices } from './composition-root';

const ServicesContext = createContext<AppServices | null>(null);

export type ServicesProviderProps = {
  readonly children: ReactNode;
  /** Optional pre-built services, useful for tests and storybook-style previews. */
  readonly services?: AppServices;
};

/**
 * Makes the application services available to the presentation layer.
 *
 * The default services are created once per provider, so every screen shares the same level,
 * game, and progress repositories.
 */
export function ServicesProvider({ children, services }: ServicesProviderProps) {
  const value = useMemo(() => services ?? createAppServices(), [services]);

  return <ServicesContext.Provider value={value}>{children}</ServicesContext.Provider>;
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
