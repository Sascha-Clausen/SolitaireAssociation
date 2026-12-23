import { SYSTEM_BOLD_WIDTHS } from '../layout/card-label';
import type { CardLabelWidths, ThemeFonts } from './theme-types';

/** The phone's own font in four weights: the fallback of every theme. */
export const SYSTEM_FONTS: ThemeFonts = {
  regular: { fontWeight: '400' },
  medium: { fontWeight: '600' },
  bold: { fontWeight: '700' },
  heavy: { fontWeight: '800' },
  greeting: { fontStyle: 'italic' },
};

/** The card label widths of the phone's own font. */
export const SYSTEM_CARD_LABEL_WIDTHS: CardLabelWidths = {
  word: SYSTEM_BOLD_WIDTHS,
  category: SYSTEM_BOLD_WIDTHS,
};
