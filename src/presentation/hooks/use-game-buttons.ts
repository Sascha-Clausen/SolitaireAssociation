import { useCallback } from 'react';
import { canSendBack } from '@/domain/rules/stuck';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { silentIntent } from '../game-feedback';
import { useStrings } from '../i18n/strings-context';
import type { BoardPickHandle } from './use-board-pick';
import type { GameSessionHandle } from './use-game-session';

/** The moves the out-of-moves overlay grants. */
const GRANTED_MOVES = 5;

export type GameButtons = {
  readonly draw: () => void;
  readonly recycle: () => void;
  readonly grantMoves: () => void;
  /** Takes back the last card movement and shows "Move undone." */
  readonly undo: () => void;
  /** False when the level could not be reinitialized. */
  readonly restart: () => boolean;
  /** Starts the Send back pick, or ends it. */
  readonly toggleSendBack: () => void;
};

/** The commands that are not a tap or a drag on a card. */
export function useGameButtons(
  { getSession, runOperation, runAction }: GameSessionHandle,
  { startSendBack, endSendBack }: BoardPickHandle,
  {
    showFeedback,
    clearCelebration,
  }: {
    readonly showFeedback: (message: string) => void;
    readonly clearCelebration: () => void;
  },
): GameButtons {
  const strings = useStrings();

  // While Send back is picking, a tap on the draw pile only ends the pick.
  const draw = useCallback(() => {
    if (!endSendBack()) {
      runAction({ type: 'DRAW_CARD' });
    }
  }, [runAction, endSendBack]);
  const recycle = useCallback(() => {
    if (!endSendBack()) {
      runAction({ type: 'RECYCLE_WASTE' });
    }
  }, [runAction, endSendBack]);
  const toggleSendBack = useCallback(() => {
    const session = getSession();
    if (session === null || endSendBack()) {
      return;
    }
    if (canSendBack(session.getState())) {
      startSendBack();
    }
  }, [getSession, endSendBack, startSendBack]);
  const grantMoves = useCallback(() => {
    // The overlay still takes taps while it fades out; a second one must not grant again.
    if (getSession()?.getState().status !== GAME_STATUS.OUT_OF_MOVES) {
      return;
    }
    endSendBack();
    runOperation((session) => session.grantAdditionalMoves(GRANTED_MOVES), silentIntent('grant'));
  }, [getSession, runOperation, endSendBack]);

  const undo = useCallback(() => {
    if (!getSession()?.canUndo()) {
      return;
    }
    endSendBack();
    clearCelebration();
    const intent = { ...silentIntent('undo'), travels: true };
    if (runOperation((session) => session.undo(), intent) !== null) {
      showFeedback(strings.feedback.moveUndone);
    }
  }, [getSession, runOperation, clearCelebration, showFeedback, strings, endSendBack]);

  const restart = useCallback(() => {
    endSendBack();
    clearCelebration();
    return (
      runOperation((session) => session.restart(), {
        ...silentIntent('restart'),
        newDeal: true,
      }) !== null
    );
  }, [runOperation, clearCelebration, endSendBack]);

  return { draw, recycle, grantMoves, undo, restart, toggleSendBack };
}
