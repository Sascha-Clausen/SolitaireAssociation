import type { BoxShadowValue } from 'react-native';
import { CARD_SHADOW_ROOM } from '@/presentation/layout/card-layout';
import { classicFeltTheme } from '@/presentation/themes/classic-felt';
import { neonHorizonTheme } from '@/presentation/themes/neon-horizon';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';
import { cardRadius, DEFAULT_THEME, resolveTheme, THEMES } from '@/presentation/themes';

describe('theme registry', () => {
  it('ships Sunny Meadow first, as the default, then Classic Felt and Neon Horizon', () => {
    expect(THEMES.map((theme) => theme.id)).toEqual([
      'sunny-meadow',
      'classic-felt',
      'neon-horizon',
    ]);
    expect(DEFAULT_THEME).toBe(sunnyMeadowTheme);
  });

  it('resolves a known id to its theme', () => {
    expect(resolveTheme('classic-felt')).toBe(classicFeltTheme);
    expect(resolveTheme('sunny-meadow')).toBe(sunnyMeadowTheme);
    expect(resolveTheme('neon-horizon')).toBe(neonHorizonTheme);
  });

  it('falls back to the default theme for no id or an id the app does not ship', () => {
    expect(resolveTheme(null)).toBe(DEFAULT_THEME);
    expect(resolveTheme(undefined)).toBe(DEFAULT_THEME);
    expect(resolveTheme('retired-theme')).toBe(DEFAULT_THEME);
  });

  it('gives every theme a unique id', () => {
    expect(new Set(THEMES.map((theme) => theme.id)).size).toBe(THEMES.length);
  });
});

describe.each(THEMES.map((theme) => [theme.id, theme] as const))('%s theme', (_name, theme) => {
  it('fills every color role with a color', () => {
    expect(Object.keys(theme.colors).sort()).toEqual(Object.keys(DEFAULT_THEME.colors).sort());
    for (const [role, color] of Object.entries(theme.colors)) {
      const each = typeof color === 'string' ? [color] : color;
      expect({ role, ok: each.length > 0 && each.every((value) => value.length > 0) }).toEqual({
        role,
        ok: true,
      });
    }
  });

  it('gives each lock color its own color, and the four colors differ', () => {
    expect(Object.keys(theme.locks).sort()).toEqual(['orange', 'red', 'violet', 'white']);
    expect(new Set(Object.values(theme.locks)).size).toBe(4);
  });

  it('fills every font role, with system-font fallbacks that need no file', () => {
    for (const role of ['regular', 'medium', 'bold', 'heavy', 'greeting'] as const) {
      expect(theme.fonts[role]).toBeDefined();
      expect(theme.fallbackFonts[role].fontFamily).toBeUndefined();
    }
  });

  it('loads every font family its fonts name', () => {
    for (const style of Object.values(theme.fonts)) {
      if (style.fontFamily) expect(theme.fontAssets[style.fontFamily]).toBeDefined();
    }
  });

  it('writes the greeting in Dancing Script', () => {
    expect(theme.fonts.greeting.fontFamily).toBe('DancingScript_700Bold');
  });

  it('rounds card corners in proportion to the card, never below its small radius', () => {
    expect(cardRadius(100, theme)).toBe(Math.round(100 * theme.radii.cardRatio));
    expect(cardRadius(10, theme)).toBe(theme.radii.sm);
  });
});

/** The red, green, blue and alpha of a `#RRGGBB`, `rgba(r, g, b, a)` or `transparent` color. */
function parseColor(color: string): readonly [number, number, number, number] {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (hex) return [parseInt(hex[1], 16), parseInt(hex[2], 16), parseInt(hex[3], 16), 1];
  const rgba = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(color);
  if (rgba) return [Number(rgba[1]), Number(rgba[2]), Number(rgba[3]), Number(rgba[4])];
  if (color === 'transparent') return [0, 0, 0, 0];
  throw new Error(`Unreadable color ${color}`);
}

/** `color` laid over the opaque `below`. */
function over(color: string, below: string): readonly [number, number, number] {
  const [r, g, b, a] = parseColor(color);
  const [br, bg, bb] = parseColor(below);
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a)];
}

/** WCAG relative luminance. */
function luminance([r, g, b]: readonly [number, number, number]): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(a: readonly [number, number, number], b: readonly [number, number, number]) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

describe('Sunny Meadow text on the meadow art', () => {
  // The lightest colors of the meadow art: the pale sky at the horizon and the light grass.
  const LIGHTEST_ART = ['#CDEBFF', '#7CCB52'];
  const { colors, backgroundTextShadow } = sunnyMeadowTheme;

  it.each(LIGHTEST_ART)('has a halo that sets its text apart at 4.5:1 over %s', (art) => {
    const halo = over(String(backgroundTextShadow.textShadowColor), art);
    for (const text of [colors.textOnBackground, colors.accentOnBackground]) {
      expect(contrast(over(text, art), halo)).toBeGreaterThanOrEqual(4.5);
    }
  });

  // The top of the sky, its middle, and a cloud: all of them pass behind the title.
  it.each(['#2F8EE6', '#7CC3F7', '#FFFFFF'])(
    'has a title color that reads at 4.5:1 over %s without a halo',
    (art) => {
      expect(contrast(over(colors.titleOnBackground, art), over(art, art))).toBeGreaterThanOrEqual(
        4.5,
      );
    },
  );

  it('writes the greeting in black, without a halo', () => {
    expect(colors.greetingOnBackground).toBe('#000000');
    expect(sunnyMeadowTheme.greetingTextShadow).toEqual({});
  });

  it.each(['#2F8EE6', '#7CC3F7', '#FFFFFF'])(
    'has a greeting that reads at 4.5:1 over %s',
    (art) => {
      expect(ratio(colors.greetingOnBackground, art)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(LIGHTEST_ART)(
    'fills its outlined buttons so their text reads at 4.5:1 over %s',
    (art) => {
      const fill = over(colors.backgroundButton, art);
      expect(contrast(over(colors.textOnBackground, art), fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(over(colors.accent, art), fill)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

/** `color` laid over the opaque `below`, as a color that `over` reads again. */
function mix(color: string, below: string): string {
  return `rgba(${over(color, below).map(Math.round).join(', ')}, 1)`;
}

/** The contrast of `foreground` laid over the opaque `background`. */
function ratio(foreground: string, background: string): number {
  return contrast(over(foreground, background), over(background, background));
}

/**
 * The neon art: top of the sky, planet, planet rim, low sky, horizon line, floor and light strips.
 */
const NEON_ART = ['#060A45', '#4A86FF', '#8FC2FF', '#FF7AE6', '#FFB0F2', '#2238D6', '#FF8CF5'];

/**
 * What a slot or a panel can lie on: the meadow's sky, a cloud and grass, the felt and its dark
 * band, or the neon art.
 */
const BACKGROUNDS: Readonly<Record<string, readonly string[]>> = {
  'sunny-meadow': ['#2F8EE6', '#7CC3F7', '#CDEBFF', '#FFFFFF', '#7CCB52', '#3A9137'],
  'classic-felt': [classicFeltTheme.colors.screen, classicFeltTheme.colors.headerBar],
  'neon-horizon': NEON_ART,
};

describe.each(THEMES.map((theme) => [theme.id, theme] as const))('%s contrast', (id, theme) => {
  const { colors, locks } = theme;
  const backgrounds = BACKGROUNDS[id];

  it.each(Object.entries(locks))('draws the %s lock at 3:1 on a locked card', (_name, color) => {
    expect(ratio(color, colors.lockedCard)).toBeGreaterThanOrEqual(3);
    expect(ratio(color, mix(colors.lockMarkBackdrop, colors.cardBack))).toBeGreaterThanOrEqual(3);
  });

  it('draws the selection ring at 3:1 on both card faces', () => {
    expect(ratio(colors.selection, colors.cardFace)).toBeGreaterThanOrEqual(3);
    expect(ratio(colors.categorySelection, colors.categoryCard)).toBeGreaterThanOrEqual(3);
  });

  it('draws an empty slot at 3:1 over everything it can lie on', () => {
    for (const background of backgrounds) {
      const fill = mix(colors.emptySlotFill, background);
      expect(ratio(colors.emptySlotBorder, fill)).toBeGreaterThanOrEqual(3);
      expect(ratio(colors.emptySlotMark, fill)).toBeGreaterThanOrEqual(3);
    }
  });

  it('writes card labels and the moves badge at 4.5:1', () => {
    const pairs = [
      [colors.cardText, colors.cardFace],
      [colors.categoryText, colors.categoryCard],
      [colors.categoryKicker, colors.categoryCard],
      [colors.wordCountText, mix(colors.wordCountPill, colors.categoryCard)],
      [colors.lockPillText, colors.lockPill],
      [colors.movesBadgeText, colors.movesBadge],
      [colors.movesBadgeLabel, colors.movesBadge],
      [colors.movesBadgeLowText, colors.movesBadgeLow],
      [colors.movesBadgeLowLabel, colors.movesBadgeLow],
    ] as const;
    for (const [text, fill] of pairs) {
      expect({ text, fill, ok: ratio(text, fill) >= 4.5 }).toEqual({ text, fill, ok: true });
    }
  });

  it('writes setting values and outlined buttons at 4.5:1 over the background', () => {
    for (const background of backgrounds) {
      const panel = mix(colors.panel, background);
      expect(ratio(colors.textOnBackgroundMuted, panel)).toBeGreaterThanOrEqual(4.5);
      const button = mix(colors.backgroundButton, background);
      expect(ratio(colors.textOnBackground, button)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('Neon Horizon text on the neon art', () => {
  const { colors, backgroundTextShadow, titleTextShadow } = neonHorizonTheme;

  it.each(NEON_ART)('has a halo that sets its text apart at 4.5:1 over %s', (art) => {
    const halo = over(String(backgroundTextShadow.textShadowColor), art);
    for (const text of [colors.textOnBackground, colors.accentOnBackground]) {
      expect(contrast(over(text, art), halo)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(NEON_ART)('has a title halo that sets the title apart at 4.5:1 over %s', (art) => {
    const halo = over(String(titleTextShadow.textShadowColor), art);
    expect(contrast(over(colors.titleOnBackground, art), halo)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(NEON_ART)('fills its outlined buttons so their text reads at 4.5:1 over %s', (art) => {
    const fill = over(colors.backgroundButton, art);
    expect(contrast(over(colors.textOnBackground, art), fill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(over(colors.accent, art), fill)).toBeGreaterThanOrEqual(4.5);
  });

  // The middle and the bottom of the floor, behind the tableau's front cards.
  it.each(['#080C52', '#210B70'])(
    'draws both selection rings at 3:1 over the dark floor %s, so they do not vanish there',
    (floor) => {
      expect(ratio(colors.selection, floor)).toBeGreaterThanOrEqual(3);
      expect(ratio(colors.categorySelection, floor)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('Neon Horizon palette', () => {
  const { colors } = neonHorizonTheme;

  it('puts the Synthwave Dream surfaces on the cards', () => {
    expect(colors).toMatchObject({
      cardFace: '#E2E8FF',
      cardText: '#191747',
      cardFaceBorder: '#B8B8EC',
      categoryCard: '#D957E8',
      categoryText: '#27103F',
      categoryCardBorder: '#F3B8FA',
      wordCountPill: '#F3B8FA',
      cardBack: '#30266F',
      cardBackPattern: '#21D9FF',
    });
  });

  it('edges the card back at 3:1, so stacked backs stay apart', () => {
    expect(ratio(colors.cardBackPattern, colors.cardBack)).toBeGreaterThanOrEqual(3);
  });

  it('writes header, control and dialog text at 4.5:1', () => {
    const pairs = [
      [colors.headerText, colors.headerPill],
      [colors.headerSubtext, colors.headerPill],
      [colors.iconButtonText, colors.iconButton],
      [colors.countBadgeText, colors.countBadge],
      [colors.actionPillText, colors.actionPill],
      [colors.actionPillText, colors.actionPillPressed],
      [colors.buttonPrimaryText, colors.buttonPrimary],
      [colors.dangerText, colors.danger],
      [colors.dialogText, colors.dialog],
      [colors.dialogTextMuted, colors.dialog],
      [colors.accent, colors.dialog],
    ] as const;
    for (const [text, fill] of pairs) {
      expect({ text, fill, ok: ratio(text, fill) >= 4.5 }).toEqual({ text, fill, ok: true });
    }
  });
});

describe('theme shadows', () => {
  it.each(THEMES.map((theme) => [theme.id, theme] as const))(
    '%s has exactly the eight shadow roles',
    (_name, theme) => {
      expect(Object.keys(theme.shadows).sort()).toEqual([
        'button',
        'card',
        'cardBack',
        'categoryCard',
        'floating',
        'headerPill',
        'movesBadge',
        'movesBadgeLow',
      ]);
    },
  );

  it.each([sunnyMeadowTheme, classicFeltTheme])(
    'keeps the look of $id: every card casts the same shadow, no shadow on the header pills',
    ({ shadows }) => {
      expect(shadows.cardBack).toEqual(shadows.card);
      expect(shadows.categoryCard).toEqual(shadows.card);
      expect(shadows.headerPill).toEqual({});
      expect(shadows.movesBadge).toEqual({});
      expect(shadows.movesBadgeLow).toEqual({});
    },
  );

  it('sets the Neon Horizon low-moves badge apart: a sign edged at 4.5:1 with a glow of its own', () => {
    const { colors, shadows } = neonHorizonTheme;
    expect(ratio(colors.movesBadgeLowBorder, colors.movesBadgeLow)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(colors.movesBadgeLowBorder, colors.headerPill)).toBeGreaterThanOrEqual(4.5);
    expect(shadows.movesBadgeLow.boxShadow).not.toEqual(shadows.movesBadge.boxShadow);
  });

  it('never combines a Neon Horizon glow with elevation', () => {
    for (const shadow of Object.values(neonHorizonTheme.shadows)) {
      if (shadow.boxShadow) expect(shadow.elevation).toBeUndefined();
    }
  });

  it('adds an inward glow to the soft shadow of Neon Horizon card backs', () => {
    const { card, cardBack } = neonHorizonTheme.shadows;
    expect(cardBack.boxShadow).toEqual([
      ...(card.boxShadow as readonly object[]),
      expect.objectContaining({ inset: true }),
    ]);
  });

  it.each(THEMES)('$id casts a soft card shadow that fits the room around the cards', (theme) => {
    for (const role of ['card', 'cardBack', 'categoryCard'] as const) {
      const shadow = theme.shadows[role];
      expect(shadow.elevation).toBeUndefined();
      const [soft] = shadow.boxShadow as readonly BoxShadowValue[];
      expect(soft).toMatchObject({ offsetX: 0, offsetY: 3, blurRadius: 12 });
      expect(Number(soft.blurRadius)).toBeLessThanOrEqual(CARD_SHADOW_ROOM);
    }
  });
});
