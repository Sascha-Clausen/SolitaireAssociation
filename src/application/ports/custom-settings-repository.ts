import type { CustomSettings } from '../../domain/generation/custom-settings';

/**
 * Keeps the Custom generator's settings apart from the game save, so a new game never overwrites
 * them. `load` returns only valid settings: a missing or invalid entry reads as `null`.
 */
export interface CustomSettingsRepository {
  load(): Promise<CustomSettings | null>;
  save(settings: CustomSettings): Promise<void>;
}
