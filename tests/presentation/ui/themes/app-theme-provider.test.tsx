import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import type { PlayerSettings } from '@/application/player-settings/player-settings';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/presentation/services-context';
import { AppThemeProvider, useTheme } from '@/presentation/themes';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

function Probe() {
  return <Text testID="probe">{useTheme().id}</Text>;
}

/** Services whose saved player settings arrive only when `finish` is called. */
function servicesWithSlowSettings(saved: PlayerSettings | null) {
  let finish: () => void = () => undefined;
  const playerSettings = createPlayerSettingsStore({
    repository: {
      load: () => new Promise((resolve) => (finish = () => resolve(saved))),
      save: () => Promise.resolve(),
    },
  });
  const services = { ...createAppServices({ storage: new MemoryStorage() }), playerSettings };
  return { services, finish: () => finish() };
}

describe('AppThemeProvider', () => {
  it('draws nothing until the saved theme is read, then draws the chosen theme first', async () => {
    const { services, finish } = servicesWithSlowSettings({
      ...DEFAULT_PLAYER_SETTINGS,
      themeId: 'classic-felt',
    });
    await render(
      <ServicesProvider services={services}>
        <AppThemeProvider>
          <Probe />
        </AppThemeProvider>
      </ServicesProvider>,
    );
    expect(screen.queryByTestId('probe')).toBeNull();

    await act(async () => finish());
    expect(screen.getByTestId('probe')).toHaveTextContent('classic-felt');
  });

  it('draws the default theme once it is known that no theme is saved', async () => {
    const { services, finish } = servicesWithSlowSettings(null);
    await render(
      <ServicesProvider services={services}>
        <AppThemeProvider>
          <Probe />
        </AppThemeProvider>
      </ServicesProvider>,
    );
    await act(async () => finish());
    expect(screen.getByTestId('probe')).toHaveTextContent('sunny-meadow');
  });
});
