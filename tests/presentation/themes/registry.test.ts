import { classicFeltTheme } from '@/presentation/themes/classic-felt';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';
import { cardRadius, DEFAULT_THEME, resolveTheme, THEMES } from '@/presentation/themes';

describe('theme registry', () => {
  it('ships Sunny Meadow first, as the default, and Classic Felt second', () => {
    expect(THEMES.map((theme) => theme.id)).toEqual(['sunny-meadow', 'classic-felt']);
    expect(DEFAULT_THEME).toBe(sunnyMeadowTheme);
  });

  it('resolves a known id to its theme', () => {
    expect(resolveTheme('classic-felt')).toBe(classicFeltTheme);
    expect(resolveTheme('sunny-meadow')).toBe(sunnyMeadowTheme);
  });

  it('falls back to the default theme for no id or an id the app does not ship', () => {
    expect(resolveTheme(null)).toBe(DEFAULT_THEME);
    expect(resolveTheme(undefined)).toBe(DEFAULT_THEME);
    expect(resolveTheme('retired-theme')).toBe(DEFAULT_THEME);
  });

  it('gives every theme a unique id and a name', () => {
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
    for (const theme of THEMES) expect(theme.name.length).toBeGreaterThan(0);
  });
});

describe.each(THEMES.map((theme) => [theme.name, theme] as const))('%s theme', (_name, theme) => {
  it('fills every color role with a color', () => {
    expect(Object.keys(theme.colors).sort()).toEqual(Object.keys(DEFAULT_THEME.colors).sort());
    for (const [role, color] of Object.entries(theme.colors)) {
      expect({ role, ok: typeof color === 'string' && color.length > 0 }).toEqual({
        role,
        ok: true,
      });
    }
  });

  it('fills every font role, with system-font fallbacks that need no file', () => {
    for (const role of ['regular', 'medium', 'bold', 'heavy'] as const) {
      expect(theme.fonts[role]).toBeDefined();
      expect(theme.fallbackFonts[role].fontFamily).toBeUndefined();
    }
  });

  it('loads every font family its fonts name', () => {
    for (const style of Object.values(theme.fonts)) {
      if (style.fontFamily) expect(theme.fontAssets[style.fontFamily]).toBeDefined();
    }
  });

  it('rounds card corners in proportion to the card, never below its small radius', () => {
    expect(cardRadius(100, theme)).toBe(Math.round(100 * theme.radii.cardRatio));
    expect(cardRadius(10, theme)).toBe(theme.radii.sm);
  });
});
