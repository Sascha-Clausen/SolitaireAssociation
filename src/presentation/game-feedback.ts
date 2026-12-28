import type { AssociationCost } from '@/application/association-cost';
import type { GameSessionActionResult } from '@/application/game-session-types';
import { isMoveRejection, type GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { missingKeyCount } from '@/domain/rules/locks';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import type { FeedbackViewModel } from './components/feedback-banner';
import type { SoundCue } from './sound/sound-cues';
import type { Strings } from './i18n/types';

/** The haptic an applied action gets. */
export type AppliedCue = 'select' | 'move';

/** Every haptic a result can trigger. */
export type HapticCue = 'warning' | AppliedCue | 'success';

/** The hint a result shows, or `null` when it needs none (a status rejection, an applied move). */
export function toFeedback(
  result: GameSessionActionResult,
  strings: Strings,
): FeedbackViewModel | null {
  if (result.rejection !== null) {
    if (result.rejection.code === 'DESTINATION_TOP_IS_CATEGORY') {
      return { message: strings.feedback.categoryCapped };
    }
    const { code, lockedCardId } = result.rejection;
    if ((code === 'CARD_LOCKED' || code === 'DESTINATION_LOCKED') && lockedCardId !== undefined) {
      return {
        message: strings.feedback.lockNeedsKeys(missingKeyCount(result.state, lockedCardId)),
      };
    }
    return isMoveRejection(result.rejection.code)
      ? { message: strings.feedback.invalidMove }
      : null;
  }

  const outcome = result.outcome;
  if (outcome === null) {
    return null;
  }

  if (outcome.kind === 'INCORRECT_ASSOCIATION') {
    const word = result.state.cards[outcome.cardId];
    const category = result.state.categories.find(
      (candidate) => candidate.id === outcome.slotCategoryId,
    );

    return {
      message: strings.feedback.incorrectAssociation(
        word?.type === 'word' ? word.text : strings.feedback.thatWord,
        category?.name ?? strings.feedback.thatCategory,
      ),
    };
  }

  if (outcome.kind === 'MOVES_GRANTED') {
    return { message: strings.feedback.movesGranted(outcome.amount) };
  }

  return null;
}

/**
 * Every applied player action gets a cue: a draw or recycle the light selection tick, a card move
 * the move impact. A grant or restart gets none.
 */
export function appliedCueOf(action: GameAction): AppliedCue | null {
  switch (action.type) {
    case 'DRAW_CARD':
    case 'RECYCLE_WASTE':
      return 'select';
    case 'GRANT_MOVES':
      return null;
    default:
      return 'move';
  }
}

/** The sound an applied player action plays when nothing louder happens (`docs/game-rules.md` §12.5). */
export function soundCueOf(action: GameAction): SoundCue {
  switch (action.type) {
    case 'DRAW_CARD':
      return 'draw';
    case 'RECYCLE_WASTE':
      return 'recycle';
    case 'SEND_BACK_CATEGORY':
      return 'sendBack';
    case 'GRANT_MOVES':
      return 'grant';
    case 'ACTIVATE_CATEGORY':
    case 'ASSIGN_WORD':
      return 'foundation';
    default:
      return 'place';
  }
}

/** True when a lock lost its last missing key in this operation. */
function openedALock(before: GameState, after: GameState): boolean {
  return after.locks.some(
    (lock) => missingKeyCount(before, lock.cardId) > 0 && missingKeyCount(after, lock.cardId) === 0,
  );
}

/**
 * The sound candidates of one operation; `pickCue` keeps the single one that plays. A rejected
 * move thuds, a status rejection (game over) stays silent, and the lose transition is a candidate
 * alongside the success cue.
 */
export function soundCuesOf(
  result: GameSessionActionResult,
  before: GameState,
  successCue: SoundCue | null,
  associationCost: AssociationCost,
): SoundCue[] {
  if (result.rejection !== null) {
    return isMoveRejection(result.rejection.code) ? ['thud'] : [];
  }

  const outcome = result.outcome;
  if (outcome?.kind === 'INCORRECT_ASSOCIATION') {
    return [associationCost === 'free' ? 'thud' : 'error'];
  }
  if (outcome?.kind === 'CATEGORY_COMPLETED') {
    return [outcome.levelCompleted ? 'win' : 'category'];
  }

  const cues: SoundCue[] = successCue === null ? [] : [successCue];
  if (openedALock(before, result.state)) {
    cues.push('unlock');
  }
  if (
    before.status !== GAME_STATUS.OUT_OF_MOVES &&
    result.state.status === GAME_STATUS.OUT_OF_MOVES
  ) {
    cues.push('lose');
  }
  return cues;
}

/** The foundation slot a word action targets; only a correct assignment there pulses it. */
export function pulseSlotOf(action: GameAction): number | null {
  return action.type === 'ASSIGN_WORD' ? action.slotIndex : null;
}

/** The foundation slot whose category the action can complete: an assignment or an activation. */
export function completionSlotOf(action: GameAction): number | null {
  return action.type === 'ASSIGN_WORD' || action.type === 'ACTIVATE_CATEGORY'
    ? action.slotIndex
    : null;
}

/** The tableau column a card placement targets; an applied placement pulses the cards that landed. */
export function pulseColumnOf(action: GameAction): number | null {
  return action.type === 'MOVE_TABLEAU_STACK' || action.type === 'MOVE_WASTE_TO_TABLEAU'
    ? action.toColumnIndex
    : null;
}

/**
 * The haptics a result triggers, in order. A move rejection or a wrong association warns (a status
 * rejection stays silent; the overlay explains it). Only an applied player action gets its cue, and
 * a completed category keeps only the success cue.
 */
export function hapticsOf(
  result: GameSessionActionResult,
  appliedCue: AppliedCue | null,
): HapticCue[] {
  const cues: HapticCue[] = [];
  if (
    (result.rejection !== null && isMoveRejection(result.rejection.code)) ||
    result.outcome?.kind === 'INCORRECT_ASSOCIATION'
  ) {
    cues.push('warning');
  }
  if (appliedCue !== null && result.rejection === null && result.outcome?.kind === 'APPLIED') {
    cues.push(appliedCue);
  }
  if (result.outcome?.kind === 'CATEGORY_COMPLETED') {
    cues.push('success');
  }
  return cues;
}

/** What one session operation needs to report its result: haptic, sound, pulses, completion. */
export type OperationIntent = {
  readonly appliedCue: AppliedCue | null;
  readonly successSound: SoundCue | null;
  readonly pulseSlot: number | null;
  readonly completionSlot: number | null;
  /** The card the action moves, and whether it moves the top waste card. */
  readonly movedCardId: CardId | null;
  readonly movesWaste: boolean;
  /** The slot an activation places a category card in. */
  readonly activationSlot: number | null;
  readonly pulseColumn: number | null;
  /** Set for a restart, so the board shows the fresh deal at rest. */
  readonly newDeal?: boolean;
  /** A dragged card was already carried there, so it does not fly. */
  readonly origin: 'tap' | 'drag';
  /** Cards that change their place fly there (`docs/game-rules.md` §5.6). */
  readonly travels: boolean;
  /** Set for a draw, so the drawn card turns over from the draw pile. */
  readonly draws?: boolean;
};

/** The intent of an operation that is not a player action (undo, restart, a move grant). */
export function silentIntent(successSound: SoundCue | null): OperationIntent {
  return {
    appliedCue: null,
    successSound,
    origin: 'tap',
    travels: false,
    pulseSlot: null,
    completionSlot: null,
    activationSlot: null,
    movedCardId: null,
    movesWaste: false,
    pulseColumn: null,
  };
}

/** The intent of dispatching one player action. */
export function intentOf(action: GameAction, origin: 'tap' | 'drag' = 'tap'): OperationIntent {
  return {
    origin,
    travels: true,
    appliedCue: appliedCueOf(action),
    successSound: soundCueOf(action),
    pulseSlot: pulseSlotOf(action),
    completionSlot: completionSlotOf(action),
    movedCardId: 'cardId' in action ? action.cardId : null,
    movesWaste: action.type === 'MOVE_WASTE_TO_TABLEAU',
    activationSlot: action.type === 'ACTIVATE_CATEGORY' ? action.slotIndex : null,
    pulseColumn: pulseColumnOf(action),
    draws: action.type === 'DRAW_CARD',
  };
}
