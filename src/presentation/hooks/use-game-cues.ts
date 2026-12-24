import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { isMoveRejection } from '@/domain/models/game-action';
import { findLockOfKey } from '@/domain/rules/locks';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import type { BoardRects } from '../components/card-rects';
import type { ActiveTravel } from '../components/card-travel-layer';
import type { CountUp } from './use-count-up';
import { DIP_MS, GLOW_MS } from '../components/foundation-motion/pulse';
import type { Win } from '../models/win';
import type { KeyFlight } from '../components/key-flight-layer';
import type { Refusal } from '../models/refusal';
import { hapticsOf, soundCuesOf, toFeedback, type OperationIntent } from '../game-feedback';
import { haptics } from '../haptics';
import { readAppOptions } from '../options/app-options';
import { CARD_LIFT } from '../layout/card-motion-pose';
import { FLIGHT_HOLD_MAX_MS } from '../layout/card-travel-timing';
import { landingMs, planCardTravel } from '../models/card-travel';
import {
  selectTravelCard,
  type ColumnPulse,
  type SlotActivation,
  type SlotCompletion,
  type SlotPulse,
} from '../selectors/game-view-model';
import { pickCue } from '../sound/sound-cues';
import { useStrings } from '../i18n/strings-context';
import { useServices } from '../services-context';
import { useResetOnChange } from './use-reset-on-change';
import { useSound } from './use-sound';

const FEEDBACK_MS = 2500;
const CELEBRATION_MS = 1200;
/** The longest a completed category stays on screen if its animation never reports back. */
const COMPLETION_HOLD_MAX_MS = 1500;
/** Longer than the longest pulse, so a rebuilt board never replays an old landing. */
const COLUMN_PULSE_MS = 900;
/**
 * Longer than the landing, the settle and the count of a placed category or a joining word, so a
 * rebuilt board shows them at rest.
 */
const SLOT_COUNT_MS = 1500;
/** Longer than a shake, rattle and flash. */
const REFUSAL_MS = 500;
/** Longer than the count of granted moves. */
const GRANT_MS = 1000;
const LOW_MOVES = 5;
/** The longest the dialog waits if the burst never reports back. */
const WIN_HOLD_MAX_MS = 2500;
/** Longer than the turn of a drawn card, so a rebuilt board never replays it. */
const DRAWN_CARD_MS = 600;
/** The longest a key flight stays if its animation never reports back. */
const KEY_FLIGHT_HOLD_MAX_MS = 1500;

export type GameCues = {
  readonly feedback: FeedbackViewModel | null;
  /** Set briefly when a category completes; cleared after 1.2 s. */
  readonly celebration: CategoryCelebrationViewModel | null;
  /** Set when a word joins a category that stays open; cleared after 1.5 s or by any later result. */
  readonly pulse: SlotPulse | null;
  /**
   * The category that just completed, still shown in its slot while its completion animation
   * plays (`docs/game-rules.md` §8.3); the next operation, a reload or a 1.5 s cap
   * ends it.
   */
  readonly completing: SlotCompletion | null;
  /** The completion animation with this id has ended; a stale id is ignored. */
  readonly onCompletionDone: (id: number) => void;
  /** Set when cards land on a tableau column; cleared after 0.9 s or by any later result. */
  readonly columnPulse: ColumnPulse | null;
  /** The keys just collected, each flying to its lock (`docs/game-rules.md` §13). */
  readonly keyFlights: readonly KeyFlight[];
  /** A key flight ended or could not start. */
  readonly onKeyFlightDone: (id: number) => void;
  /** The card just drawn, which turns over; cleared after 0.6 s or by any later result. */
  readonly drawnCardId: CardId | null;
  /** Set when a category card is placed and stays open; cleared after 1.5 s. */
  readonly activation: SlotActivation | null;
  /** What a refused move or tap points at; cleared after 0.5 s or by any later result. */
  readonly refusal: Refusal | null;
  /** Set when a move costs a move and few are left: the badge pulses on a new value. */
  readonly movesPulse: number | null;
  /** Set when moves are granted, so the badge counts up; cleared after 1 s. */
  readonly movesCountUp: CountUp | null;
  /** Set when a move wins the level; the dialog waits until it ends. */
  readonly win: Win | null;
  /** The burst of the win with this id has ended; a stale id is ignored. */
  readonly onWinDone: (id: number) => void;
  /** Ends the win effects at once, so the dialog opens. */
  readonly skipWin: () => void;
  /** The cards flying across the board (`docs/game-rules.md` §5.6). */
  readonly travels: readonly ActiveTravel[];
  /** True until the first card of a flight onto an empty draw pile has landed. */
  readonly pileWaiting: boolean;
  /** A flight ended or could not start. */
  readonly onTravelDone: (id: number) => void;
  /** Ends every flight at once, so the real cards show in their places. */
  readonly endTravels: () => void;
  /** Counts restarts; a new session leaves it, so it never goes back to an earlier value. */
  readonly dealKey: number;
};

/** The cues, and what the game controller uses to drive them. */
export type GameCuesHandle = GameCues & {
  /** An operation starts: drops the hint and ends a held completion. */
  readonly begin: () => void;
  readonly showFeedback: (message: string) => void;
  /** A tap on a locked card rattles its lock. */
  readonly refuseLock: (lockCardId: CardId) => void;
  readonly clearCelebration: () => void;
  /** Shows, plays and vibrates what one operation's result calls for. */
  readonly applyResult: (
    result: GameSessionActionResult,
    before: GameState,
    intent: OperationIntent,
  ) => void;
};

/** The cards a placement added on top of a tableau column, bottom to top. */
function landedCardIds(before: GameState, after: GameState, columnIndex: number) {
  const column = after.tableau[columnIndex] ?? [];
  const added = column.length - (before.tableau[columnIndex]?.length ?? 0);
  return added > 0 ? column.slice(-added) : [];
}

/** `{ delayMs }` for an effect that waits for a landing; nothing to add without a flight. */
function delayed(delayMs: number): { delayMs?: number } {
  return delayMs > 0 ? { delayMs } : {};
}

/** The card an action moves with the cards on it, bottom to top. */
function movedStack(before: GameState, intent: OperationIntent): readonly CardId[] {
  const moved = intent.movesWaste ? before.wastePile.at(-1) : intent.movedCardId;
  if (moved === undefined || moved === null) {
    return [];
  }
  const column = before.tableau.find((candidate) => candidate.includes(moved));
  return column === undefined ? [moved] : column.slice(column.indexOf(moved));
}

/**
 * The flights of one operation, each with its origin measured now: the views still stand where the
 * cards were, because React has not rendered the new state yet. A flight without an origin is left
 * out, so the board then behaves as without flights.
 */
function measuredTravels(
  before: GameState,
  after: GameState,
  intent: OperationIntent,
  rects: BoardRects,
  nextId: () => number,
): readonly ActiveTravel[] {
  const planned = planCardTravel(before, after, intent.completionSlot, intent.draws);
  // A tapped card starts from where it was lifted to by the selection.
  const lifted = movedStack(before, intent);
  return planned.flatMap((travel) => {
    const rect = rects.measureNow(travel.from);
    const fromRect =
      rect !== null && lifted.includes(travel.cardIds[0])
        ? { ...rect, y: rect.y - CARD_LIFT }
        : rect;
    const cards = travel.cardIds.flatMap((cardId) => {
      const card = selectTravelCard(travel.turn === 'toFace' ? after : before, cardId);
      return card ? [card] : [];
    });
    // Without the card that leaves it, when the flight starts there.
    const pile = travel.from.kind === 'drawPile' ? after.drawPile : before.drawPile;
    return fromRect === null
      ? []
      : [{ ...travel, id: nextId(), cards, fromRect, pileWasEmpty: pile.length === 0 }];
  });
}

/** True when the card lies in a tableau column under another card. */
function isBuried(state: GameState, cardId: CardId): boolean {
  return state.tableau.some((column) => {
    const index = column.indexOf(cardId);
    return index >= 0 && index < column.length - 1;
  });
}

/** What a refused move points at: nothing shakes under a dragged card, which snaps back. */
function refusalOf(
  result: GameSessionActionResult,
  before: GameState,
  intent: OperationIntent,
): Omit<Refusal, 'id'> | null {
  const rejected = result.rejection !== null && isMoveRejection(result.rejection.code);
  const wrong = result.outcome?.kind === 'INCORRECT_ASSOCIATION';
  if (!rejected && !wrong) {
    return null;
  }
  return {
    cardIds: intent.origin === 'tap' ? movedStack(before, intent) : [],
    lockCardId: result.rejection?.lockedCardId ?? null,
    slotIndex: wrong ? intent.completionSlot : null,
  };
}

/** The keys an operation collected, each with the lock it opens. */
function collectedKeyFlights(
  before: GameState,
  after: GameState,
  nextId: () => number,
): readonly KeyFlight[] {
  const flights: KeyFlight[] = [];
  for (const keyCardId of after.collectedKeyIds) {
    if (before.collectedKeyIds.includes(keyCardId)) {
      continue;
    }
    const lock = findLockOfKey(after, keyCardId);
    if (lock !== undefined) {
      flights.push({
        id: nextId(),
        keyCardId,
        lockCardId: lock.cardId,
        color: lock.color,
        lockBuried: isBuried(after, lock.cardId),
      });
    }
  }
  return flights;
}

/**
 * The transient cues of a game: the hint pill, the category celebration, the foundation pulse and
 * the held completed category, with the sound and haptic that go with a result.
 */
export function useGameCues(sessionKey: string, boardRects?: BoardRects): GameCuesHandle {
  const services = useServices();
  const strings = useStrings();
  const playSound = useSound();
  const [feedback, setFeedback] = useState<FeedbackViewModel | null>(null);
  const [celebration, setCelebration] = useState<CategoryCelebrationViewModel | null>(null);
  const celebrationIdRef = useRef(0);
  const [pulse, setPulse] = useState<SlotPulse | null>(null);
  const pulseIdRef = useRef(0);
  const [completing, setCompleting] = useState<SlotCompletion | null>(null);
  const completingIdRef = useRef(0);
  const [columnPulse, setColumnPulse] = useState<ColumnPulse | null>(null);
  const [keyFlights, setKeyFlights] = useState<readonly KeyFlight[]>([]);
  const keyFlightIdRef = useRef(0);
  const [drawnCardId, setDrawnCardId] = useState<CardId | null>(null);
  const [dealKey, setDealKey] = useState(0);
  const [activation, setActivation] = useState<SlotActivation | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const refusalIdRef = useRef(0);
  const [movesPulse, setMovesPulse] = useState<number | null>(null);
  const [win, setWin] = useState<Win | null>(null);
  const [movesCountUp, setMovesCountUp] = useState<CountUp | null>(null);
  const [travels, setTravels] = useState<readonly ActiveTravel[]>([]);
  const travelIdRef = useRef(0);
  // The card without a delay is the first to land.
  const pileWaiting = travels.some(
    ({ to, pileWasEmpty, delayMs }) => to.kind === 'drawPile' && pileWasEmpty && delayMs === 0,
  );

  // A new session starts without cues.
  useResetOnChange(sessionKey, () => {
    setFeedback(null);
    setCelebration(null);
    setPulse(null);
    setCompleting(null);
    setColumnPulse(null);
    setKeyFlights([]);
    setDrawnCardId(null);
    setTravels([]);
    setActivation(null);
    setRefusal(null);
    setMovesPulse(null);
    setMovesCountUp(null);
    setWin(null);
  });

  // The dialog can never be lost.
  useEffect(() => {
    if (win === null) {
      return;
    }
    const timer = setTimeout(() => setWin(null), WIN_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [win]);

  useEffect(() => {
    if (movesCountUp === null) {
      return;
    }
    const timer = setTimeout(() => setMovesCountUp(null), GRANT_MS);
    return () => clearTimeout(timer);
  }, [movesCountUp]);

  useEffect(() => {
    if (refusal === null) {
      return;
    }
    const timer = setTimeout(() => setRefusal(null), REFUSAL_MS);
    return () => clearTimeout(timer);
  }, [refusal]);

  useEffect(() => {
    if (activation === null) {
      return;
    }
    const timer = setTimeout(() => setActivation(null), SLOT_COUNT_MS);
    return () => clearTimeout(timer);
  }, [activation]);

  useEffect(() => {
    if (pulse === null) {
      return;
    }
    const timer = setTimeout(() => setPulse(null), SLOT_COUNT_MS);
    return () => clearTimeout(timer);
  }, [pulse]);

  useEffect(() => {
    if (travels.length === 0) {
      return;
    }
    const timer = setTimeout(() => setTravels([]), FLIGHT_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [travels]);

  useEffect(() => {
    if (feedback === null) {
      return;
    }
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (celebration === null) {
      return;
    }
    const timer = setTimeout(() => setCelebration(null), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [celebration]);

  useEffect(() => {
    if (completing === null) {
      return;
    }
    const timer = setTimeout(() => setCompleting(null), COMPLETION_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [completing]);

  useEffect(() => {
    if (columnPulse === null) {
      return;
    }
    const timer = setTimeout(() => setColumnPulse(null), COLUMN_PULSE_MS);
    return () => clearTimeout(timer);
  }, [columnPulse]);

  useEffect(() => {
    if (keyFlights.length === 0) {
      return;
    }
    const timer = setTimeout(() => setKeyFlights([]), KEY_FLIGHT_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [keyFlights]);

  useEffect(() => {
    if (drawnCardId === null) {
      return;
    }
    const timer = setTimeout(() => setDrawnCardId(null), DRAWN_CARD_MS);
    return () => clearTimeout(timer);
  }, [drawnCardId]);

  const applyResult = useCallback(
    (result: GameSessionActionResult, before: GameState, intent: OperationIntent) => {
      // Here, so React renders it together with the restarted state.
      if (intent.newDeal) {
        setDealKey((key) => key + 1);
      }
      const outcome = result.outcome;
      const flights =
        boardRects !== undefined &&
        intent.travels &&
        intent.origin === 'tap' &&
        result.rejection === null &&
        outcome?.kind !== 'INCORRECT_ASSOCIATION'
          ? measuredTravels(
              before,
              result.state,
              intent,
              boardRects,
              () => (travelIdRef.current += 1),
            )
          : [];
      setTravels(flights);
      const landsOnSlot = (slotIndex: number | null) =>
        landingMs(flights, ({ to }) => to.kind === 'slot' && to.slotIndex === slotIndex);
      const cue = pickCue(
        soundCuesOf(result, before, intent.successSound, services.options.get().associationCost),
      );
      if (cue !== null) {
        playSound(cue);
      }

      const stays = result.rejection === null && outcome?.kind === 'APPLIED';
      if (intent.activationSlot !== null && stays) {
        pulseIdRef.current += 1;
        setActivation({
          id: pulseIdRef.current,
          slotIndex: intent.activationSlot,
          ...delayed(landsOnSlot(intent.activationSlot)),
        });
      } else {
        setActivation(null);
      }

      let won: Win | null = null;
      if (outcome?.kind === 'CATEGORY_COMPLETED') {
        celebrationIdRef.current += 1;
        const categoryName =
          result.state.categories.find((category) => category.id === outcome.categoryId)?.name ??
          strings.game.categoryCard;
        setCelebration({ id: celebrationIdRef.current, categoryName });
        if (intent.completionSlot !== null) {
          completingIdRef.current += 1;
          setCompleting({
            id: completingIdRef.current,
            slotIndex: intent.completionSlot,
            categoryId: outcome.categoryId,
            ...delayed(landsOnSlot(intent.completionSlot)),
            fromCount: before.foundation[intent.completionSlot]?.assignedWordIds.length ?? 0,
          });
          if (outcome.levelCompleted) {
            const style = readAppOptions(services.options.get()).completeAnimation;
            won = {
              id: completingIdRef.current,
              slotIndex: intent.completionSlot,
              delayMs: landsOnSlot(intent.completionSlot) + (style === 'glow' ? GLOW_MS : DIP_MS),
            };
          }
        }
      }
      setWin(won);
      setFeedback(toFeedback(result, strings));
      const movesLeft = result.state.movesRemaining;
      // Only a move of the player pulses: not an undo, restart or grant.
      if (
        intent.appliedCue !== null &&
        movesLeft < before.movesRemaining &&
        movesLeft <= LOW_MOVES
      ) {
        setMovesPulse((pulseIdRef.current += 1));
      }
      setMovesCountUp(
        outcome?.kind === 'MOVES_GRANTED'
          ? { key: (pulseIdRef.current += 1), from: before.movesRemaining }
          : null,
      );
      const refused = refusalOf(result, before, intent);
      setRefusal(refused === null ? null : { ...refused, id: (refusalIdRef.current += 1) });

      if (intent.pulseSlot !== null && result.rejection === null && outcome?.kind === 'APPLIED') {
        pulseIdRef.current += 1;
        setPulse({
          id: pulseIdRef.current,
          slotIndex: intent.pulseSlot,
          ...delayed(landsOnSlot(intent.pulseSlot)),
          fromCount: before.foundation[intent.pulseSlot]?.assignedWordIds.length ?? 0,
        });
      } else {
        setPulse(null);
      }

      const landed =
        intent.pulseColumn !== null && result.rejection === null && outcome?.kind === 'APPLIED'
          ? landedCardIds(before, result.state, intent.pulseColumn)
          : [];
      if (intent.pulseColumn !== null && landed.length > 0) {
        pulseIdRef.current += 1;
        setColumnPulse({
          id: pulseIdRef.current,
          columnIndex: intent.pulseColumn,
          cardIds: landed,
          ...delayed(landingMs(flights, ({ cardIds }) => cardIds.includes(landed[0]))),
        });
      } else {
        setColumnPulse(null);
      }

      setDrawnCardId(
        intent.draws && result.rejection === null ? (result.state.wastePile.at(-1) ?? null) : null,
      );

      // Only a forward move collects keys; an undo or a restart takes them back and shows nothing.
      setKeyFlights(
        result.rejection === null
          ? collectedKeyFlights(before, result.state, () => (keyFlightIdRef.current += 1))
          : [],
      );

      for (const haptic of hapticsOf(result, intent.appliedCue)) {
        haptics[haptic](readAppOptions(services.options.get()).hapticStrength);
      }
    },
    [services, playSound, strings, boardRects],
  );

  const onKeyFlightDone = useCallback((id: number) => {
    setKeyFlights((current) => current.filter((flight) => flight.id !== id));
  }, []);
  const onTravelDone = useCallback((id: number) => {
    setTravels((current) => current.filter((travel) => travel.id !== id));
  }, []);
  const endTravels = useCallback(
    () => setTravels((current) => (current.length ? [] : current)),
    [],
  );
  const onCompletionDone = useCallback((id: number) => {
    setCompleting((current) => (current?.id === id ? null : current));
  }, []);
  const begin = useCallback(() => {
    setFeedback(null);
    setCompleting(null);
    setTravels([]);
    setWin(null);
  }, []);
  const showFeedback = useCallback((message: string) => setFeedback({ message }), []);
  const onWinDone = useCallback((id: number) => {
    setWin((current) => (current?.id === id ? null : current));
  }, []);
  const skipWin = useCallback(() => {
    setWin(null);
    setCompleting(null);
    setTravels([]);
  }, []);
  const refuseLock = useCallback((lockCardId: CardId) => {
    setRefusal({ id: (refusalIdRef.current += 1), cardIds: [], lockCardId, slotIndex: null });
  }, []);
  const clearCelebration = useCallback(() => setCelebration(null), []);
  return {
    feedback,
    celebration,
    pulse,
    completing,
    onCompletionDone,
    begin,
    columnPulse,
    keyFlights,
    onKeyFlightDone,
    drawnCardId,
    dealKey,
    activation,
    movesPulse,
    movesCountUp,
    win,
    onWinDone,
    skipWin,
    refusal,
    refuseLock,
    travels,
    pileWaiting,
    onTravelDone,
    endTravels,
    showFeedback,
    clearCelebration,
    applyResult,
  };
}
