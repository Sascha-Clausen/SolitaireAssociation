import { resolveBoardStyle, type BoardStyle } from '../board3d/board-style';
import { usePlayerSettings } from './use-player-settings';
import { useReducedMotionAnswer } from './use-reduced-motion';
import { useScreenReaderAnswer } from './use-screen-reader';

/**
 * The board the game screen shows now: the Board setting, Reduce Motion and the screen reader.
 * `null` while Auto still waits for the phone's answers.
 */
export function useBoardStyle(): BoardStyle | null {
  const { boardStyle } = usePlayerSettings();
  const reduceMotion = useReducedMotionAnswer();
  const screenReader = useScreenReaderAnswer();
  return resolveBoardStyle(boardStyle, { reduceMotion, screenReader });
}
