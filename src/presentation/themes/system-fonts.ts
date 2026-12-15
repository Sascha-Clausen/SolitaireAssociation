import type { ThemeFonts } from './theme-types';

/** The phone's own font in four weights: the fallback of every theme. */
export const SYSTEM_FONTS: ThemeFonts = {
  regular: { fontWeight: '400' },
  medium: { fontWeight: '600' },
  bold: { fontWeight: '700' },
  heavy: { fontWeight: '800' },
};
