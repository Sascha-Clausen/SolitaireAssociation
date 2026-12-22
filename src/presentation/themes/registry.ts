import { classicFeltTheme } from './classic-felt';
import { neonHorizonTheme } from './neon-horizon';
import { sunnyMeadowTheme } from './sunny-meadow';
import type { Theme } from './theme-types';

/** Every shipped theme, in the order the theme picker lists them. Adding a theme is one entry. */
export const THEMES: readonly Theme[] = [sunnyMeadowTheme, classicFeltTheme, neonHorizonTheme];

export const DEFAULT_THEME: Theme = sunnyMeadowTheme;

/** The theme with this id, or the default theme for an unknown or missing id. */
export function resolveTheme(id: string | null | undefined): Theme {
  return THEMES.find((theme) => theme.id === id) ?? DEFAULT_THEME;
}
