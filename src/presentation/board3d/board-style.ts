import type { BoardStyleSetting } from '@/application/player-settings/player-settings';

/** The board the game screen shows (`docs/game-rules.md` §12.6). */
export type BoardStyle = '3d' | 'classic';

/** 3D and Classic are fixed. Auto shows the 3D board. */
export function resolveBoardStyle(setting: BoardStyleSetting): BoardStyle {
  return setting === 'auto' ? '3d' : setting;
}
