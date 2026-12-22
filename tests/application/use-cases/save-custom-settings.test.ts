import { saveCustomSettings } from '@/application/use-cases/save-custom-settings';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { InMemoryCustomSettingsRepository } from '@tests/support/fakes/in-memory-repositories';

describe('saveCustomSettings', () => {
  const settings = { ...DEFAULT_CUSTOM_SETTINGS, columns: 7 };

  it('saves the settings', async () => {
    const customSettings = new InMemoryCustomSettingsRepository();

    await saveCustomSettings({ customSettings }, settings);

    expect(customSettings.saved).toEqual(settings);
  });

  it('logs a failed write and does not throw', async () => {
    const customSettings = new InMemoryCustomSettingsRepository();
    const failure = new Error('disk full');
    jest.spyOn(customSettings, 'save').mockRejectedValue(failure);
    const logger = { warn: jest.fn() };

    await expect(saveCustomSettings({ customSettings, logger }, settings)).resolves.toBeUndefined();

    expect(logger.warn).toHaveBeenCalledWith('Failed to saveCustomSettings.', failure);
  });
});
