import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { GREETING_FONT, GREETING_FONT_ASSETS } from './greeting-font';
import { NUNITO_BOLD_WIDTHS, NUNITO_EXTRA_BOLD_WIDTHS } from './nunito-widths';
import type { CardLabelWidths, ThemeFonts } from './theme-types';

/** The Nunito setup that the themes drawn in Nunito share. */
export const NUNITO_FONTS: ThemeFonts = {
  regular: { fontFamily: 'Nunito_600SemiBold' },
  medium: { fontFamily: 'Nunito_700Bold' },
  bold: { fontFamily: 'Nunito_800ExtraBold' },
  heavy: { fontFamily: 'Nunito_900Black' },
  ...GREETING_FONT,
};

export const NUNITO_FONT_ASSETS: Readonly<Record<string, number>> = {
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
  Nunito_900Black,
  ...GREETING_FONT_ASSETS,
};

export const NUNITO_CARD_LABEL_WIDTHS: CardLabelWidths = {
  word: NUNITO_BOLD_WIDTHS,
  category: NUNITO_EXTRA_BOLD_WIDTHS,
};
