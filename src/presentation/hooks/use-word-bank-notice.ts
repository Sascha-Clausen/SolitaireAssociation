import { useState } from 'react';
import { usePlayerSettings } from './use-player-settings';

/**
 * True while the word bank differs from the one the screen opened with, so the screen says that the
 * new words start with the next new game (`docs/game-rules.md` §12.7).
 */
export function useWordBankNotice(): boolean {
  const { wordBank } = usePlayerSettings();
  const [openedWith] = useState(wordBank);
  return wordBank !== openedWith;
}
