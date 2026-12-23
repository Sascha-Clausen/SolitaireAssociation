import type { CustomSettings } from '../../domain/generation/custom-settings';
import type { SessionLogger } from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';

export type SaveCustomSettingsDependencies = {
  readonly customSettings: CustomSettingsRepository;
  readonly logger?: SessionLogger;
};

/** Saves the Custom settings. A failed write is logged, not fatal. */
export async function saveCustomSettings(
  dependencies: SaveCustomSettingsDependencies,
  settings: CustomSettings,
): Promise<void> {
  try {
    await dependencies.customSettings.save(settings);
  } catch (error) {
    reportPersistenceFailure(dependencies.logger, 'saveCustomSettings', error);
  }
}
