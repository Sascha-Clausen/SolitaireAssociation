import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { isLoaded, loadAsync } from 'expo-font';
import { DEFAULT_THEME } from './registry';
import { SYSTEM_CARD_LABEL_WIDTHS } from './system-fonts';
import type { Theme } from './theme-types';

const ThemeContext = createContext<Theme>(DEFAULT_THEME);

const fontsReady = (theme: Theme) => Object.keys(theme.fontAssets).every((name) => isLoaded(name));

/**
 * Loads the theme's fonts and hands the theme to every component below it. Until its fonts have
 * loaded (or if they fail), text uses the theme's fallback fonts, so nothing waits on a font.
 */
export function ThemeProvider({ theme, children }: { theme: Theme; children: ReactNode }) {
  const [loadedThemeId, setLoadedThemeId] = useState<string | null>(null);
  const ready = loadedThemeId === theme.id || fontsReady(theme);

  useEffect(() => {
    if (fontsReady(theme)) {
      return;
    }
    let active = true;
    loadAsync({ ...theme.fontAssets })
      .then(() => {
        if (active) setLoadedThemeId(theme.id);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [theme]);

  const value = useMemo<Theme>(
    () =>
      ready
        ? theme
        : { ...theme, fonts: theme.fallbackFonts, cardLabelWidths: SYSTEM_CARD_LABEL_WIDTHS },
    [theme, ready],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** The current theme; the default theme outside a `ThemeProvider`. */
export function useTheme(): Theme {
  return useContext(ThemeContext);
}

const styleCache = new WeakMap<Theme, WeakMap<object, unknown>>();

/**
 * Styles built from the current theme by a module-level factory, built once per theme and
 * factory: `const styles = useThemedStyles(makeStyles)`.
 */
export function useThemedStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  let byFactory = styleCache.get(theme);
  if (!byFactory) {
    byFactory = new WeakMap();
    styleCache.set(theme, byFactory);
  }
  if (!byFactory.has(factory)) {
    byFactory.set(factory, factory(theme));
  }
  return byFactory.get(factory) as T;
}
