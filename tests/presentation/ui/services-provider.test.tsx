import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider, useServices } from '@/presentation/services-context';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

function ServicesProbe() {
  const services = useServices();

  return <Text>{typeof services.createSession}</Text>;
}

describe('ServicesProvider', () => {
  it('provides supplied services to its children', async () => {
    const services = createAppServices({ storage: new MemoryStorage() });

    await render(
      <ServicesProvider services={services}>
        <ServicesProbe />
      </ServicesProvider>,
    );

    expect(screen.getByText('function')).toBeTruthy();
  });

  it('throws when useServices is called outside a provider', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(render(<ServicesProbe />)).rejects.toThrow(
      'useServices must be used inside a ServicesProvider.',
    );

    consoleError.mockRestore();
  });
});
