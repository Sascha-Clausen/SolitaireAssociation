import { resolveBoardStyle, type BoardStyle } from '../board3d/board-style';
import { usePlayerSettings } from './use-player-settings';
import { useReducedMotion } from './use-reduced-motion';
import { useScreenReader } from './use-screen-reader';

/** The board the game screen shows now: the Board setting, Reduce Motion and the screen reader. */
export function useBoardStyle(): BoardStyle {
  const { boardStyle } = usePlayerSettings();
  const reduceMotion = useReducedMotion();
  const screenReader = useScreenReader();
  return resolveBoardStyle(boardStyle, { reduceMotion, screenReader });
}
