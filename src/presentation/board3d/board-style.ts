import type { BoardStyleSetting } from '@/application/player-settings/player-settings';

/** The board the game screen shows (`docs/game-rules.md` §12.6). */
export type BoardStyle = '3d' | 'classic';

/** The phone's Reduce Motion and screen reader answers. `null` until the platform has answered. */
export type AccessibilityAnswers = {
  readonly reduceMotion: boolean | null;
  readonly screenReader: boolean | null;
};

/**
 * 3D and Classic are fixed. Auto shows the classic board while Reduce Motion or a screen reader is
 * on, the 3D board once both are known to be off, and nothing while either answer is still missing.
 */
export function resolveBoardStyle(
  setting: BoardStyleSetting,
  answers: AccessibilityAnswers,
): BoardStyle | null {
  if (setting !== 'auto') {
    return setting;
  }
  if (answers.reduceMotion === true || answers.screenReader === true) {
    return 'classic';
  }
  if (answers.reduceMotion === false && answers.screenReader === false) {
    return '3d';
  }
  return null;
}
