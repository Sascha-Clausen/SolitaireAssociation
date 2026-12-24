import { useCallback, useMemo } from 'react';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import type { BoardRects } from '../components/card-rects';
import type { FeedbackViewModel } from '../components/feedback-banner';
import { selectGameViewModel, type GameViewModel } from '../selectors/game-view-model';
import { useStrings } from '../i18n/strings-context';
import { useBoardPick } from './use-board-pick';
import { useGameButtons, type GameButtons } from './use-game-buttons';
import { useGameCues, type GameCues } from './use-game-cues';
import { useGameInteraction, type GameInteraction } from './use-game-interaction';
import { useGameSession, useSessionKey } from './use-game-session';
import { useNewLevel, type NewLevel } from './use-new-level';

export type { DropResult } from './use-game-interaction';

export type UseGamePhase = 'loading' | 'ready' | 'error';

/** What the game shows. */
export type GameBoard = {
  readonly phase: UseGamePhase;
  readonly error: Error | null;
  readonly level: LevelDefinition | null;
  readonly state: GameState | null;
  readonly viewModel: GameViewModel | null;
  readonly selectedCardId: CardId | null;
  /** True while a tap on a slot sends its category back (`docs/game-rules.md` §12.2). */
  readonly sendBackPicking: boolean;
  /** True when the session has a card movement to take back (`docs/game-rules.md` §10.6). */
  readonly canUndo: boolean;
};

/** What the player can do: taps, drags and buttons. */
export type GameCommands = GameInteraction &
  GameButtons & {
    /** Loads the level again after an error. */
    readonly reload: () => void;
  };

/** The transient cues. */
export type GameCuesView = GameCues & {
  /** The hint to show: the Send back pick hint, else `feedback`, else the stuck hint. */
  readonly hint: FeedbackViewModel | null;
};

export type UseGameResult = {
  readonly board: GameBoard;
  readonly commands: GameCommands;
  readonly cues: GameCuesView;
  readonly newLevel: NewLevel;
};

/**
 * Loads one level through `GameSession` and projects it into a view model. It composes the
 * session (`useGameSession`), the pick (`useBoardPick`), taps and drags (`useGameInteraction`),
 * the other commands (`useGameButtons`), New level (`useNewLevel`) and the transient cues
 * (`useGameCues`).
 */
export function useGame(levelId: string | null, boardRects?: BoardRects): UseGameResult {
  const strings = useStrings();
  const { sessionKey, reload } = useSessionKey(levelId);
  const { begin, applyResult, showFeedback, refuseLock, clearCelebration, ...cues } = useGameCues(
    sessionKey,
    boardRects,
  );
  const boardPick = useBoardPick(sessionKey);
  const { pick, clearPick, endSendBack } = boardPick;
  const session = useGameSession(levelId, sessionKey, {
    onBegin: begin,
    onResult: applyResult,
    onSettled: clearPick,
  });
  const interaction = useGameInteraction(session, boardPick, {
    showFeedback,
    refuseLock,
    endTravels: cues.endTravels,
  });
  const buttons = useGameButtons(session, boardPick, { showFeedback, clearCelebration });
  const newLevel = useNewLevel(sessionKey, session, endSendBack);

  const { clearError: clearNewLevelError } = newLevel;
  const { restart: restartLevel } = buttons;
  const restart = useCallback(() => {
    clearNewLevelError();
    return restartLevel();
  }, [clearNewLevelError, restartLevel]);

  const level = session.loaded?.level ?? null;
  const state = session.loaded?.state ?? null;
  const selection = pick?.kind === 'card' ? pick.selection : null;
  const picking = pick?.kind === 'send-back';
  const { pulse, completing, columnPulse, activation } = cues;

  const viewModel = useMemo(
    () =>
      level !== null && state !== null
        ? selectGameViewModel(state, level, {
            selection,
            pulse,
            completing,
            columnPulse,
            activation,
            sendBackPicking: picking,
            strings,
          })
        : null,
    [level, state, selection, pulse, completing, columnPulse, activation, picking, strings],
  );

  // A pick never outlives the stuck state it was started in.
  const sendBackPicking = picking && (viewModel?.canSendBack ?? false);
  // Stable objects: the banner fades a hint in again whenever it gets a new one.
  const offersSendBack = viewModel?.canSendBack ?? false;
  const stuckHint = useMemo(
    () => ({ message: offersSendBack ? strings.feedback.stuckSendBack : strings.feedback.stuck }),
    [offersSendBack, strings],
  );
  const pickHint = useMemo(() => ({ message: strings.feedback.sendBackPick }), [strings]);
  const hint = sendBackPicking
    ? pickHint
    : (cues.feedback ?? (viewModel?.isStuck ? stuckHint : null));

  return {
    board: {
      phase: session.error !== null ? 'error' : session.loaded !== null ? 'ready' : 'loading',
      error: session.error,
      level,
      state,
      viewModel,
      selectedCardId: selection?.cardId ?? null,
      sendBackPicking,
      canUndo: session.canUndo,
    },
    // `restart` comes after the buttons, whose `restart` it replaces.
    commands: { ...interaction, ...buttons, restart, reload },
    cues: { ...cues, hint },
    newLevel,
  };
}
