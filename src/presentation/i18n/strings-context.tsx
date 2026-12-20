import { createContext, useContext, type ReactNode } from 'react';
import type { Language } from '@/domain/generation/word-bank';
import { usePlayerSettings } from '../hooks/use-player-settings';
import { de } from './strings-de';
import { en } from './strings-en';
import type { Strings } from './types';

/** The player-screen text of a language. */
export const STRINGS: Readonly<Record<Language, Strings>> = { de, en };

/** English outside a provider, so a bare component renders without any setup. */
const StringsContext = createContext<Strings>(en);

/** Provides the text of a given language, whatever the player settings say. */
export function StringsTableProvider({
  strings,
  children,
}: {
  readonly strings: Strings;
  readonly children: ReactNode;
}) {
  return <StringsContext.Provider value={strings}>{children}</StringsContext.Provider>;
}

/**
 * The text of the language the player chose (`docs/game-rules.md` §12.7). A change of the
 * Language setting re-renders every screen that reads it, so the text changes at once.
 */
export function StringsProvider({ children }: { readonly children: ReactNode }) {
  const { language } = usePlayerSettings();
  return <StringsTableProvider strings={STRINGS[language]}>{children}</StringsTableProvider>;
}

/** The current language's player-screen text. */
export function useStrings(): Strings {
  return useContext(StringsContext);
}
