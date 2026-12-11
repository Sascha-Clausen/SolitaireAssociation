import {
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettings,
} from '../../domain/generation/custom-settings';
import type { SessionLogger } from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';

export type LoadCustomSettingsDependencies = {
  readonly customSettings: CustomSettingsRepository;
  readonly logger?: SessionLogger;
};

/**
 * The saved Custom settings, or the starting values when none are saved. A failed read gives the
 * starting values too, and the failure is logged.
 */
export async function loadCustomSettings(
  dependencies: LoadCustomSettingsDependencies,
): Promise<CustomSettings> {
  try {
    const saved = await dependencies.customSettings.load();
    return saved ?? { ...DEFAULT_CUSTOM_SETTINGS };
  } catch (error) {
    reportPersistenceFailure(dependencies.logger, 'loadCustomSettings', error);
    return { ...DEFAULT_CUSTOM_SETTINGS };
  }
}
