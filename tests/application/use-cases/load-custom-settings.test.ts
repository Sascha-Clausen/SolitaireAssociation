import { loadCustomSettings } from '@/application/use-cases/load-custom-settings';
import { DEFAULT_CUSTOM_SETTINGS, type CustomSettings } from '@/domain/generation/custom-settings';
import {
  InMemoryCustomSettingsRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

const SAVED: CustomSettings = {
  ...DEFAULT_CUSTOM_SETTINGS,
  columns: 8,
  drawPileMin: 120,
  recycles: 4,
};

describe('loadCustomSettings', () => {
  it('returns the saved settings', async () => {
    const customSettings = new InMemoryCustomSettingsRepository(SAVED);

    const result = await loadCustomSettings({ customSettings });

    expect(result).toEqual(SAVED);
  });

  it('returns the starting values when no settings are saved', async () => {
    const customSettings = new InMemoryCustomSettingsRepository(null);

    const result = await loadCustomSettings({ customSettings });

    expect(result).toEqual(DEFAULT_CUSTOM_SETTINGS);
    expect(customSettings.loadCount).toBe(1);
  });

  it('returns the starting values and logs a failed read', async () => {
    const customSettings = new InMemoryCustomSettingsRepository(SAVED);
    const error = new Error('storage read failed');
    customSettings.failLoad = error;
    const logger = new RecordingLogger();

    const result = await loadCustomSettings({ customSettings, logger });

    expect(result).toEqual(DEFAULT_CUSTOM_SETTINGS);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });
});
