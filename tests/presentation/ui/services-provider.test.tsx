import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider, useServices } from '@/infrastructure/services/services-provider';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

function ServicesProbe() {
  const services = useServices();

  return <Text>{services.levels ? 'services-ready' : 'services-missing'}</Text>;
}

describe('ServicesProvider', () => {
  it('provides supplied services to its children', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    await render(
      <ServicesProvider services={services}>
        <ServicesProbe />
      </ServicesProvider>,
    );

    expect(screen.getByText('services-ready')).toBeTruthy();
  });

  it('creates default services when none are supplied', async () => {
    await render(
      <ServicesProvider>
        <ServicesProbe />
      </ServicesProvider>,
    );

    expect(screen.getByText('services-ready')).toBeTruthy();
  });

  it('throws when useServices is called outside a provider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(render(<ServicesProbe />)).rejects.toThrow(
      'useServices must be used inside a ServicesProvider.',
    );

    consoleError.mockRestore();
  });
});
