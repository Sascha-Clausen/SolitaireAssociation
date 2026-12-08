import {
  DEFAULT_CUSTOM_SETTINGS,
  type CustomSettings,
} from '../../domain/generation/custom-settings';
import type { PersistenceFailure, SessionLogger } from '../game-session-types';
import { reportPersistenceFailure } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';

export type LoadCustomSettingsDependencies = {
  readonly customSettings: CustomSettingsRepository;
  readonly logger?: SessionLogger;
};

export type LoadCustomSettingsResult = {
  readonly settings: CustomSettings;
  readonly failures: readonly PersistenceFailure[];
};

/**
 * The saved Custom settings, or the starting values when none are saved. A failed read gives the
 * starting values too, and the failure is listed.
 */
export async function loadCustomSettings(
  dependencies: LoadCustomSettingsDependencies,
): Promise<LoadCustomSettingsResult> {
  try {
    const saved = await dependencies.customSettings.load();
    return { settings: saved ?? { ...DEFAULT_CUSTOM_SETTINGS }, failures: [] };
  } catch (error) {
    return {
      settings: { ...DEFAULT_CUSTOM_SETTINGS },
      failures: [reportPersistenceFailure(dependencies.logger, 'loadCustomSettings', error)],
    };
  }
}
