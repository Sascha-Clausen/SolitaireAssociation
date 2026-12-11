import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { GameSession } from '@/application/game-session';
import type { AssociationCost } from '@/application/association-cost';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GenerationMetadata } from '@/application/ports/game-repository';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import type { ActionRejectionCode, GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { useServices } from '@/infrastructure/services/services-provider';
import { useAppOptions } from './use-app-options';
import { useReducedMotion } from './use-reduced-motion';
import { useSound } from './use-sound';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import { haptics } from '../haptics';
import { destinationAction, type Destination } from '../models/destination';
import { locateSelection, type Selection } from '../models/selection';
import {
  selectGameViewModel,
  type CardViewModel,
  type GameViewModel,
  type SlotCompletion,
  type SlotPulse,
} from '../selectors/game-view-model';
import { pickCue, type SoundCue } from '../sound/sound-cues';
import { strings } from '../strings';

export type UseGamePhase = 'loading' | 'ready' | 'error';

export type DropResult = 'moved' | 'incorrect' | 'rejected' | 'cancelled';

export type UseGameResult = {
  readonly phase: UseGamePhase;
  readonly level: LevelDefinition | null;
  readonly state: GameState | null;
  readonly viewModel: GameViewModel | null;
  readonly error: Error | null;
  readonly selectedCardId: CardId | null;
  readonly feedback: FeedbackViewModel | null;
  /** Set briefly when a category completes; cleared after 1.2 s. */
  readonly celebration: CategoryCelebrationViewModel | null;
  /** Set when a word joins a category that stays open; any later result clears it. */
  readonly pulse: SlotPulse | null;
  /**
   * The category that just completed, still shown in its slot while its completion animation
   * plays (`docs/game-rules.md` §8.3). Never set under Reduce Motion or on a level win; the next operation, a
   * reload or a 1.5 s cap ends it.
   */
  readonly completing: SlotCompletion | null;
  /** The completion animation with this id has ended; a stale id is ignored. */
  readonly onCompletionDone: (id: number) => void;
  readonly busy: boolean;
  /** The level after this one in the level index, or `null` on the last level. */
  readonly nextLevelId: string | null;
  readonly draw: () => void;
  readonly recycle: () => void;
  readonly grantMoves: () => void;
  /** True when the session has a card movement to take back (`docs/game-rules.md` §10.6). */
  readonly canUndo: boolean;
  /** Takes back the last card movement and shows "Move undone." */
  readonly undo: () => void;
  readonly pressCard: (cardId: CardId) => void;
  readonly pressColumn: (columnIndex: number) => void;
  readonly pressFoundationSlot: (slotIndex: number) => void;
  /** Starts a drag: selects the card and returns its stack, or `null` when it cannot be dragged. */
  readonly beginDrag: (cardId: CardId) => readonly CardId[] | null;
  readonly dropCard: (destination: Destination | null) => Promise<DropResult>;
  readonly cancelDrag: () => void;
  readonly reload: () => void;
  readonly restart: () => Promise<void>;
  /** True for a generated game, which can be followed by a new level at its difficulty. */
  readonly canCreateNewLevel: boolean;
  /** Stays true after success: this screen is waiting to be replaced. */
  readonly newLevelPending: boolean;
  readonly newLevelError: string | null;
  /** Generates and saves a new level. Resolves with its ID, or `null` when there is none to open. */
  readonly createNewLevel: () => Promise<string | null>;
  readonly clearNewLevelError: () => void;
};

type LoadedGame = {
  readonly levelId: string;
  readonly level: LevelDefinition;
  readonly state: GameState;
  /** `null` for a shipped level. */
  readonly difficulty: Difficulty | null;
};

/** The preset a generated game was made at. A Custom game has none, so it offers no New level. */
function presetOf(generation: GenerationMetadata | null): Difficulty | null {
  return generation === null || generation.difficulty === 'custom' ? null : generation.difficulty;
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

const MOVE_REJECTION_CODES: ReadonlySet<ActionRejectionCode> = new Set([
  'COLUMN_NOT_FOUND',
  'CARD_UNKNOWN',
  'CARD_NOT_IN_COLUMN',
  'CARD_NOT_FACE_UP',
  'STACK_HAS_FACE_DOWN_CARD',
  'STACK_MIXED_CATEGORIES',
  'SAME_COLUMN',
  'DESTINATION_TOP_FACE_DOWN',
  'DESTINATION_CATEGORY_MISMATCH',
  'DESTINATION_TOP_IS_CATEGORY',
  'DRAW_PILE_EMPTY',
  'DRAW_PILE_NOT_EMPTY',
  'WASTE_PILE_EMPTY',
  'CARD_NOT_ACCESSIBLE',
  'CARD_NOT_CATEGORY',
  'CARD_NOT_WORD',
  'SLOT_NOT_FOUND',
  'SLOT_OCCUPIED',
  'SLOT_EMPTY',
  'CATEGORY_ALREADY_COMPLETED',
  'CATEGORY_ALREADY_FULL',
]);

function toFeedback(result: GameSessionActionResult): FeedbackViewModel | null {
  if (result.rejection !== null) {
    if (result.rejection.code === 'DESTINATION_TOP_IS_CATEGORY') {
      return { message: strings.feedback.categoryCapped };
    }
    return MOVE_REJECTION_CODES.has(result.rejection.code)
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
        word?.type === 'word' ? word.text : 'That word',
        category?.name ?? 'that category',
      ),
    };
  }

  if (outcome.kind === 'MOVES_GRANTED') {
    return { message: strings.feedback.movesGranted(outcome.amount) };
  }

  return null;
}

function columnOfCard(state: GameState, cardId: CardId): number | null {
  const index = state.tableau.findIndex((column) => column.includes(cardId));
  return index === -1 ? null : index;
}

/** The haptic an applied action gets. */
type AppliedCue = 'select' | 'move';

/**
 * Every applied player action gets a cue: a draw or recycle the light selection tick, a card move
 * the move impact. A grant or restart gets none.
 */
function appliedCueOf(action: GameAction): AppliedCue | null {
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
function soundCueOf(action: GameAction): SoundCue {
  switch (action.type) {
    case 'DRAW_CARD':
      return 'draw';
    case 'RECYCLE_WASTE':
      return 'recycle';
    case 'GRANT_MOVES':
      return 'grant';
    default:
      return 'place';
  }
}

/**
 * The sound candidates of one operation; `pickCue` keeps the single one that plays. A rejected
 * move thuds, a status rejection (game over) stays silent, and the lose transition is a candidate
 * alongside the success cue.
 */
function soundCuesOf(
  result: GameSessionActionResult,
  before: GameState,
  successCue: SoundCue | null,
  associationCost: AssociationCost,
): SoundCue[] {
  if (result.rejection !== null) {
    return MOVE_REJECTION_CODES.has(result.rejection.code) ? ['thud'] : [];
  }

  const outcome = result.outcome;
  if (outcome?.kind === 'INCORRECT_ASSOCIATION') {
    return [associationCost === 'free' ? 'thud' : 'error'];
  }
  if (outcome?.kind === 'CATEGORY_COMPLETED') {
    return [outcome.levelCompleted ? 'win' : 'category'];
  }

  const cues: SoundCue[] = successCue === null ? [] : [successCue];
  if (
    before.status !== GAME_STATUS.OUT_OF_MOVES &&
    result.state.status === GAME_STATUS.OUT_OF_MOVES
  ) {
    cues.push('lose');
  }
  return cues;
}

/** The longest a completed category stays on screen if its animation never reports back. */
const COMPLETION_HOLD_MAX_MS = 1500;

/** The foundation slot a word action targets; only a correct assignment there pulses it. */
function pulseSlotOf(action: GameAction): number | null {
  return action.type === 'ASSIGN_WORD' ? action.slotIndex : null;
}

/**
 * Loads one level through `GameSession` and projects it into a view model.
 *
 * It also owns presentation-only state: card selection, the busy guard, and transient feedback.
 * Taps on cards, empty columns, and foundation slots become engine actions; the engine decides
 * whether they are legal. When the app leaves the foreground, the current state is flushed to
 * storage through the session.
 */
export function useGame(levelId: string): UseGameResult {
  const services = useServices();
  const sessionRef = useRef<GameSession | null>(null);
  const [loaded, setLoaded] = useState<LoadedGame | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const selectionRef = useRef<Selection | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [feedback, setFeedback] = useState<FeedbackViewModel | null>(null);
  const [celebration, setCelebration] = useState<CategoryCelebrationViewModel | null>(null);
  const celebrationIdRef = useRef(0);
  const [pulse, setPulse] = useState<SlotPulse | null>(null);
  const pulseIdRef = useRef(0);
  const [completing, setCompleting] = useState<SlotCompletion | null>(null);
  const completingIdRef = useRef(0);
  const reduceMotion = useReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);
  const [busy, setBusy] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const { undoMode } = useAppOptions();
  const playSound = useSound();
  const busyRef = useRef(false);
  const [nextLevelId, setNextLevelId] = useState<string | null>(null);
  const [newLevelPending, setNewLevelPending] = useState(false);
  const [newLevelError, setNewLevelError] = useState<string | null>(null);
  const loadedLevel = loaded?.level ?? null;
  const difficulty = loaded?.difficulty ?? null;

  const setSelectionBoth = useCallback((next: Selection | null) => {
    selectionRef.current = next;
    setSelection(next);
  }, []);

  // The Undo option is read at each undo, so a change can make undo (un)available mid-game.
  useEffect(() => {
    const session = sessionRef.current;
    if (session !== null && loadedLevel !== null) {
      setCanUndo(session.canUndo());
    }
  }, [undoMode, loadedLevel]);

  const setBusyBoth = useCallback((next: boolean) => {
    busyRef.current = next;
    setBusy(next);
  }, []);

  // Each level load or reload creates a new session, which starts with no selection, no
  // feedback, and nothing in flight. The state is reset here during render; the refs are
  // reset in the load effect.
  const sessionKey = `${levelId}:${reloadToken}`;
  const [stateSessionKey, setStateSessionKey] = useState(sessionKey);
  if (stateSessionKey !== sessionKey) {
    setStateSessionKey(sessionKey);
    setSelection(null);
    setBusy(false);
    setCanUndo(false);
    setFeedback(null);
    setCelebration(null);
    setPulse(null);
    setCompleting(null);
    setNextLevelId(null);
    setNewLevelPending(false);
    setNewLevelError(null);
  }

  useEffect(() => {
    if (feedback === null) {
      return;
    }

    const timer = setTimeout(() => setFeedback(null), 2500);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (celebration === null) {
      return;
    }

    const timer = setTimeout(() => setCelebration(null), 1200);
    return () => clearTimeout(timer);
  }, [celebration]);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);

  useEffect(() => {
    if (completing === null) {
      return;
    }

    const timer = setTimeout(() => setCompleting(null), COMPLETION_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [completing]);

  const onCompletionDone = useCallback((id: number) => {
    setCompleting((current) => (current?.id === id ? null : current));
  }, []);

  useEffect(() => {
    let cancelled = false;
    const session = services.createSession();
    sessionRef.current = session;

    // Any operation still running against the previous session is dropped by the session
    // check in `runOperation`, so the new session must not inherit its busy flag.
    selectionRef.current = null;
    busyRef.current = false;

    // A failing level index only hides the next-level button; it never fails the game.
    const findNextLevelId = async () => {
      try {
        const summaries = await services.levels.list();
        if (!cancelled) {
          const index = summaries.findIndex((summary) => summary.id === levelId);
          setNextLevelId(index >= 0 ? (summaries[index + 1]?.id ?? null) : null);
        }
      } catch {
        if (!cancelled) {
          setNextLevelId(null);
        }
      }
    };

    session
      .load(levelId)
      .then((result) => {
        if (cancelled) {
          return;
        }
        setLoaded({
          levelId,
          level: result.level,
          state: result.state,
          difficulty: presetOf(result.generation),
        });
        setCanUndo(session.canUndo());
        setError(null);
        return findNextLevelId();
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        setError(toError(cause));
      });

    return () => {
      cancelled = true;
      // Also after unmount, so a late result is dropped.
      if (sessionRef.current === session) {
        sessionRef.current = null;
      }
    };
  }, [services, levelId, reloadToken]);

  // Autosave already runs after every applied action; this flush covers the app being
  // backgrounded or killed. The flush counts as a busy operation, so it never races a dispatch
  // and a dispatch never starts during it. Skipping a flush while busy loses nothing, because
  // the in-flight operation saves when it completes.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        return;
      }

      const session = sessionRef.current;
      if (!session || busyRef.current) {
        return;
      }

      const isCurrent = () => sessionRef.current === session;
      setBusyBoth(true);
      session
        .flush()
        .catch(() => undefined)
        .finally(() => {
          if (isCurrent()) {
            setBusyBoth(false);
          }
        });
    });

    return () => subscription.remove();
  }, [setBusyBoth]);

  const reload = useCallback(() => {
    setLoaded(null);
    setError(null);
    setCelebration(null);
    setNextLevelId(null);
    setReloadToken((token) => token + 1);
  }, []);

  /**
   * The single path for every session call. It ignores calls while another operation is in
   * flight, and drops a result whose session was replaced by a reload or a level change.
   */
  const runOperation = useCallback(
    async (
      operation: (session: GameSession) => Promise<GameSessionActionResult>,
      appliedCue: AppliedCue | null,
      successSound: SoundCue | null,
      pulseSlot: number | null = null,
    ): Promise<GameSessionActionResult | null> => {
      const session = sessionRef.current;
      if (!session || busyRef.current) {
        return null;
      }

      const isCurrent = () => sessionRef.current === session;
      const before = session.getState();

      setBusyBoth(true);
      setFeedback(null);
      setCompleting(null);

      try {
        const result = await operation(session);
        if (!isCurrent()) {
          return null;
        }
        setLoaded((current) => (current === null ? null : { ...current, state: result.state }));
        setCanUndo(session.canUndo());
        setError(null);
        const outcome = result.outcome;

        const cue = pickCue(
          soundCuesOf(result, before, successSound, services.options.get().associationCost),
        );
        if (cue !== null) {
          playSound(cue);
        }

        if (outcome?.kind === 'CATEGORY_COMPLETED') {
          celebrationIdRef.current += 1;
          const categoryName =
            result.state.categories.find((category) => category.id === outcome.categoryId)?.name ??
            strings.game.categoryCard;
          setCelebration({ id: celebrationIdRef.current, categoryName });
          if (pulseSlot !== null && !outcome.levelCompleted && !reduceMotionRef.current) {
            completingIdRef.current += 1;
            setCompleting({
              id: completingIdRef.current,
              slotIndex: pulseSlot,
              categoryId: outcome.categoryId,
            });
          }
        }
        setFeedback(toFeedback(result));
        if (pulseSlot !== null && result.rejection === null && outcome?.kind === 'APPLIED') {
          pulseIdRef.current += 1;
          setPulse({ id: pulseIdRef.current, slotIndex: pulseSlot });
        } else {
          setPulse(null);
        }

        // Status rejections (out of moves, level complete) stay silent; the overlay explains them.
        if (
          (result.rejection !== null && MOVE_REJECTION_CODES.has(result.rejection.code)) ||
          result.outcome?.kind === 'INCORRECT_ASSOCIATION'
        ) {
          haptics.warning();
        }

        // Only an applied player action gets its cue. Category completion keeps only the success cue.
        if (
          appliedCue !== null &&
          result.rejection === null &&
          result.outcome?.kind === 'APPLIED'
        ) {
          haptics[appliedCue]();
        }

        if (result.outcome?.kind === 'CATEGORY_COMPLETED') {
          haptics.success();
        }
        return result;
      } catch (cause: unknown) {
        if (isCurrent()) {
          setError(toError(cause));
        }
        return null;
      } finally {
        if (isCurrent()) {
          setBusyBoth(false);
          setSelectionBoth(null);
        }
      }
    },
    [services, playSound, setBusyBoth, setSelectionBoth],
  );

  const runAction = useCallback(
    (action: GameAction) => {
      void runOperation(
        (session) => session.dispatch(action),
        appliedCueOf(action),
        soundCueOf(action),
        pulseSlotOf(action),
      );
    },
    [runOperation],
  );

  const pressCard = useCallback(
    (cardId: CardId) => {
      const session = sessionRef.current;
      if (!session || busyRef.current) {
        return;
      }

      const state = session.getState();
      // Out of moves or completed: the board is behind an overlay and nothing can be selected.
      if (state.status !== GAME_STATUS.PLAYING) {
        setSelectionBoth(null);
        return;
      }

      const card = state.cards[cardId];
      if (!card || !card.faceUp) {
        return;
      }

      const current = selectionRef.current;
      if (current === null) {
        const located = locateSelection(state, cardId);
        if (located !== null) {
          setSelectionBoth(located);
          haptics.select();
          playSound('select');
        }
        return;
      }

      if (current.cardId === cardId) {
        setSelectionBoth(null);
        return;
      }

      if (current.kind === 'tableau') {
        const targetColumn = columnOfCard(state, cardId);
        if (targetColumn === null) {
          return;
        }

        if (targetColumn === current.columnIndex) {
          setSelectionBoth({ kind: 'tableau', cardId, columnIndex: targetColumn });
          return;
        }

        runAction({
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: current.columnIndex,
          cardId: current.cardId,
          toColumnIndex: targetColumn,
        });
        return;
      }

      const targetColumn = columnOfCard(state, cardId);
      if (targetColumn === null) {
        return;
      }

      runAction({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: targetColumn });
    },
    [playSound, runAction, setSelectionBoth],
  );

  const pressColumn = useCallback(
    (columnIndex: number) => {
      const current = selectionRef.current;
      if (current === null || busyRef.current) {
        return;
      }

      if (current.kind === 'tableau' && current.columnIndex === columnIndex) {
        setSelectionBoth(null);
        return;
      }

      const session = sessionRef.current;
      if (!session) {
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'tableau',
        columnIndex,
      });
      if (action !== null) {
        runAction(action);
      }
    },
    [runAction, setSelectionBoth],
  );

  const pressFoundationSlot = useCallback(
    (slotIndex: number) => {
      const session = sessionRef.current;
      const current = selectionRef.current;
      if (!session || current === null || busyRef.current) {
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'foundation',
        slotIndex,
      });
      if (action === null) {
        setSelectionBoth(null);
        return;
      }

      runAction(action);
    },
    [runAction, setSelectionBoth],
  );

  const beginDrag = useCallback(
    (cardId: CardId): readonly CardId[] | null => {
      const session = sessionRef.current;
      if (!session || busyRef.current) {
        return null;
      }

      const state = session.getState();
      const card = state.cards[cardId];
      if (!loadedLevel || state.status !== GAME_STATUS.PLAYING || !card || !card.faceUp) {
        return null;
      }
      const model = selectGameViewModel(state, loadedLevel, { selection: null });
      const cards: readonly CardViewModel[] = [
        ...model.tableauColumns.flatMap((column) => column.cards),
        ...model.wastePile.cards,
      ];
      const draggable = cards.find((candidate) => candidate.id === cardId);
      const located = draggable?.draggable ? locateSelection(state, cardId) : null;
      if (!draggable || located === null) {
        return null;
      }
      setSelectionBoth(located);
      haptics.select();
      playSound('select');
      return draggable.dragStackCardIds;
    },
    [loadedLevel, playSound, setSelectionBoth],
  );

  const dropCard = useCallback(
    async (destination: Destination | null): Promise<DropResult> => {
      const session = sessionRef.current;
      const current = selectionRef.current;
      const action =
        session && current !== null && destination !== null
          ? destinationAction(session.getState(), current, destination)
          : null;
      if (action === null) {
        if (session && current !== null && !busyRef.current) {
          haptics.warning();
          playSound('thud');
        }
        setSelectionBoth(null);
        return 'cancelled';
      }

      const result = await runOperation(
        (s) => s.dispatch(action),
        appliedCueOf(action),
        soundCueOf(action),
        pulseSlotOf(action),
      );
      if (result === null) {
        setSelectionBoth(null);
        return 'cancelled';
      }
      if (result.rejection !== null) {
        return 'rejected';
      }
      return result.outcome?.kind === 'INCORRECT_ASSOCIATION' ? 'incorrect' : 'moved';
    },
    [runOperation, playSound, setSelectionBoth],
  );

  const cancelDrag = useCallback(() => setSelectionBoth(null), [setSelectionBoth]);

  const draw = useCallback(() => runAction({ type: 'DRAW_CARD' }), [runAction]);
  const recycle = useCallback(() => runAction({ type: 'RECYCLE_WASTE' }), [runAction]);
  const grantMoves = useCallback(() => {
    void runOperation((session) => session.grantAdditionalMoves(5), null, 'grant');
  }, [runOperation]);
  const undo = useCallback(() => {
    const session = sessionRef.current;
    if (!session || busyRef.current || !session.canUndo()) {
      return;
    }
    setCelebration(null);
    void runOperation((current) => current.undo(), null, 'undo').then((result) => {
      if (result !== null && sessionRef.current === session) {
        setFeedback({ message: strings.feedback.moveUndone });
      }
    });
  }, [runOperation]);
  const restart = useCallback(async () => {
    setCelebration(null);
    setNewLevelError(null);
    await runOperation((session) => session.restart(), null, 'restart');
  }, [runOperation]);

  // Shares the busy guard, so the old game accepts no action and saves nothing meanwhile.
  const createNewLevel = useCallback(async (): Promise<string | null> => {
    const session = sessionRef.current;
    if (!session || difficulty === null || busyRef.current) {
      return null;
    }

    const isCurrent = () => sessionRef.current === session;
    setBusyBoth(true);
    setNewLevelPending(true);
    setNewLevelError(null);

    try {
      const created = await services.createGeneratedGame(difficulty);
      // The guard is not released: the save now holds the new level, and the old game must
      // never overwrite it.
      if (!isCurrent()) {
        return null;
      }
      playSound('deal');
      return created.levelId;
    } catch (cause: unknown) {
      if (isCurrent()) {
        setNewLevelError(toError(cause).message);
        setNewLevelPending(false);
        setBusyBoth(false);
      }
      return null;
    }
  }, [services, difficulty, playSound, setBusyBoth]);

  const clearNewLevelError = useCallback(() => setNewLevelError(null), []);

  const isCurrentLevel = loaded !== null && loaded.levelId === levelId;
  const phase: UseGamePhase = error !== null ? 'error' : isCurrentLevel ? 'ready' : 'loading';
  const level = loaded !== null && loaded.levelId === levelId ? loaded.level : null;
  const state = loaded !== null && loaded.levelId === levelId ? loaded.state : null;
  const canCreateNewLevel = isCurrentLevel && difficulty !== null;

  const viewModel = useMemo(
    () =>
      level !== null && state !== null
        ? selectGameViewModel(state, level, { selection, pulse, completing })
        : null,
    [level, state, selection, pulse, completing],
  );

  return useMemo(
    () => ({
      phase,
      level,
      state,
      viewModel,
      error,
      selectedCardId: selection?.cardId ?? null,
      feedback,
      celebration,
      pulse,
      completing,
      onCompletionDone,
      busy,
      nextLevelId,
      draw,
      recycle,
      grantMoves,
      canUndo,
      undo,
      pressCard,
      pressColumn,
      pressFoundationSlot,
      beginDrag,
      dropCard,
      cancelDrag,
      reload,
      restart,
      canCreateNewLevel,
      newLevelPending,
      newLevelError,
      createNewLevel,
      clearNewLevelError,
    }),
    [
      phase,
      level,
      state,
      viewModel,
      error,
      selection,
      feedback,
      celebration,
      pulse,
      completing,
      onCompletionDone,
      busy,
      nextLevelId,
      draw,
      recycle,
      grantMoves,
      canUndo,
      undo,
      pressCard,
      pressColumn,
      pressFoundationSlot,
      beginDrag,
      dropCard,
      cancelDrag,
      reload,
      restart,
      canCreateNewLevel,
      newLevelPending,
      newLevelError,
      createNewLevel,
      clearNewLevelError,
    ],
  );
}
