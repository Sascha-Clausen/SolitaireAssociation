import { Fredoka_600SemiBold } from '@expo-google-fonts/fredoka/600SemiBold';
import { Fredoka_700Bold } from '@expo-google-fonts/fredoka/700Bold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { fonts } from './theme';

/**
 * The font files behind `fonts` in the theme, keyed by family name, for `useFonts` in the root
 * layout. Each weight is imported on its own, so the bundle carries only these five faces.
 */
export const appFonts = {
  [fonts.display]: Fredoka_600SemiBold,
  [fonts.displayBold]: Fredoka_700Bold,
  [fonts.word]: Nunito_800ExtraBold,
  [fonts.label]: Nunito_900Black,
  [fonts.body]: Nunito_700Bold,
} as const;
