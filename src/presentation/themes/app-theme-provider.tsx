import type { ReactNode } from 'react';
import { usePlayerSettings } from '../hooks/use-player-settings';
import { resolveTheme } from './registry';
import { ThemeProvider } from './theme-context';

/** The theme the player chose (`docs/game-rules.md` §12.7); a change applies at once. */
export function AppThemeProvider({ children }: { children: ReactNode }) {
  const { themeId } = usePlayerSettings();
  return <ThemeProvider theme={resolveTheme(themeId)}>{children}</ThemeProvider>;
}
