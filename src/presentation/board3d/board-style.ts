import type { BoardStyleSetting } from '@/application/player-settings/player-settings';

/** The board the game screen shows (`docs/game-rules.md` §12.6). */
export type BoardStyle = '3d' | 'classic';

/** Phone settings that ask for a calm board. */
export type CalmSignals = {
  readonly reduceMotion: boolean;
  readonly screenReader: boolean;
};

/** Auto shows the 3D board unless Reduce Motion or a screen reader is on; 3D and Classic are fixed. */
export function resolveBoardStyle(setting: BoardStyleSetting, calm: CalmSignals): BoardStyle {
  if (setting !== 'auto') {
    return setting;
  }
  return calm.reduceMotion || calm.screenReader ? 'classic' : '3d';
}
