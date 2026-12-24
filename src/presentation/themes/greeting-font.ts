import { DancingScript_700Bold } from '@expo-google-fonts/dancing-script/700Bold';
import type { ThemeFonts } from './theme-types';

/** The script font of the Settings screen's greeting, the same in every theme. */
export const GREETING_FONT: Pick<ThemeFonts, 'greeting'> = {
  greeting: { fontFamily: 'DancingScript_700Bold' },
};

export const GREETING_FONT_ASSETS: Readonly<Record<string, number>> = {
  DancingScript_700Bold,
};
