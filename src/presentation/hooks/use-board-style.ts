import { resolveBoardStyle, type BoardStyle } from '../board3d/board-style';
import { usePlayerSettings } from './use-player-settings';

/** The board the game screen shows now, from the Board setting. */
export function useBoardStyle(): BoardStyle {
  const { boardStyle } = usePlayerSettings();
  return resolveBoardStyle(boardStyle);
}
