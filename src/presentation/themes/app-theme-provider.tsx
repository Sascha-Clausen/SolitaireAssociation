import type { ReactNode } from 'react';
import { usePlayerSettings, usePlayerSettingsLoaded } from '../hooks/use-player-settings';
import { resolveTheme } from './registry';
import { ThemeProvider } from './theme-context';

/**
 * The theme the player chose (`docs/game-rules.md` §12.7); a change applies at once. Nothing is
 * drawn until the saved choice has been read, so a cold start never shows the default theme first.
 */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const loaded = usePlayerSettingsLoaded();
  const { themeId } = usePlayerSettings();
  if (!loaded) {
    return null;
  }
  return <ThemeProvider theme={resolveTheme(themeId)}>{children}</ThemeProvider>;
}
