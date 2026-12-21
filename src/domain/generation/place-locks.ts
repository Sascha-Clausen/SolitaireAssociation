import { LOCK_COLORS, type Lock } from '../entities/lock';
import type { GameAction, ValidatedGameAction } from '../models/game-action';
import type { LevelDefinition } from '../models/level-definition';
import { initializeGameState } from '../services/game-initializer';
import { gameReducer } from '../services/game-reducer';
import { validateGameAction } from '../services/move-validator';
import type { CardId } from '../value-objects/card-id';
import type { DifficultyConfig } from './difficulty-config';
import type { Random } from './random';

/**
 * Chooses the level's locks and their keys from the witness solution's timing
 * (`docs/generation.md` §3.4).
 *
 * The witness plays the level as if it had no locks. A key must turn face-up before the witness
 * first touches its lock, so the witness itself opens every lock in time: that is the proof, and
 * the replay under the lock rules confirms it. Chains arise on their own, and cycles cannot,
 * because the witness order is one key order that works.
 */

/** When each card turns face-up and when the witness first touches each card. */
export type WitnessTimeline = {
  /** Index of the first action after which the card is face-up; -1 when it is dealt face-up. */
  readonly faceUpAt: ReadonlyMap<CardId, number>;
  /** Index of the first action that moves, activates or assigns the card, or lands on it. */
  readonly touchedAt: ReadonlyMap<CardId, number>;
};

/** The cards an applied action moves, or puts a card on. */
function touchedCards(
  action: ValidatedGameAction,
  before: ReturnType<typeof initializeGameState>,
): readonly CardId[] {
  const destinationTop = (columnIndex: number): CardId[] => {
    const column = before.tableau[columnIndex];
    return column.length > 0 ? [column[column.length - 1]] : [];
  };

  switch (action.type) {
    case 'MOVE_TABLEAU_STACK':
      return [...action.stack, ...destinationTop(action.toColumnIndex)];
    case 'MOVE_WASTE_TO_TABLEAU':
      return [action.cardId, ...destinationTop(action.toColumnIndex)];
    case 'ACTIVATE_CATEGORY':
    case 'ASSIGN_WORD':
      return [action.cardId, ...(action.stackWordIds ?? [])];
    case 'DRAW_CARD':
    case 'RECYCLE_WASTE':
    case 'GRANT_MOVES':
    case 'SEND_BACK_CATEGORY': // the witness never sends back
      return [];
  }
}

/**
 * Replays a solution through the engine and records its timeline. Returns null when an action
 * is rejected: the caller treats that as a generator fault.
 */
export function recordWitnessTimeline(
  level: LevelDefinition,
  solution: readonly GameAction[],
): WitnessTimeline | null {
  let state = initializeGameState(level);
  const faceUpAt = new Map<CardId, number>();
  const touchedAt = new Map<CardId, number>();
  for (const card of Object.values(state.cards)) {
    if (card.faceUp) {
      faceUpAt.set(card.id, -1);
    }
  }

  for (const [index, action] of solution.entries()) {
    const validated = validateGameAction(state, action);
    if (!validated.ok) {
      return null;
    }

    for (const cardId of touchedCards(validated.action, state)) {
      if (!touchedAt.has(cardId)) {
        touchedAt.set(cardId, index);
      }
    }

    state = gameReducer(state, validated.action).state;
    for (const card of Object.values(state.cards)) {
      if (card.faceUp && !faceUpAt.has(card.id)) {
        faceUpAt.set(card.id, index);
      }
    }
  }

  return { faceUpAt, touchedAt };
}

/**
 * Picks the locks of a level. Returns an empty list without any random draw when the config
 * allows no locks, and null when the config's lock band cannot be filled (the attempt then
 * fails and the next one tries again: never fewer locks).
 */
export function placeLocks(
  level: LevelDefinition,
  solution: readonly GameAction[],
  config: DifficultyConfig,
  random: Random,
): readonly Lock[] | null {
  if (config.locks.max === 0) {
    return [];
  }

  const timeline = recordWitnessTimeline(level, solution);
  /* istanbul ignore if -- the lock-free witness always replays; guards a generator bug */
  if (timeline === null) {
    return null;
  }

  const lockCount = random.nextInt(config.locks.min, config.locks.max);
  const colors = random.shuffle(LOCK_COLORS);
  const used = new Set<CardId>();
  const locks: Lock[] = [];

  const tableauCards = level.tableau.flat();
  for (const lockCardId of random.shuffle(tableauCards)) {
    if (locks.length >= lockCount) {
      break;
    }

    const keyCardIds = pickKeys(level, lockCardId, used, timeline, config, random);
    if (keyCardIds === null) {
      continue;
    }

    used.add(lockCardId);
    keyCardIds.forEach((keyId) => used.add(keyId));
    locks.push({ cardId: lockCardId, color: colors[locks.length], keyCardIds });
  }

  return locks.length === lockCount ? locks : null;
}

/** The keys of one lock, or null when too few cards turn face-up before the lock is touched. */
function pickKeys(
  level: LevelDefinition,
  lockCardId: CardId,
  used: ReadonlySet<CardId>,
  timeline: WitnessTimeline,
  config: DifficultyConfig,
  random: Random,
): CardId[] | null {
  const touched = timeline.touchedAt.get(lockCardId);
  if (touched === undefined || used.has(lockCardId)) {
    return null;
  }

  // Keys come from other columns than the lock's own (`docs/game-rules.md` §13).
  const otherColumns = level.tableau.filter((column) => !column.includes(lockCardId));
  const candidates = otherColumns.flat().filter((cardId) => {
    const turnedUp = timeline.faceUpAt.get(cardId);
    return !used.has(cardId) && turnedUp !== undefined && turnedUp > -1 && turnedUp < touched;
  });

  const wanted = random.nextInt(config.keysPerLock.min, config.keysPerLock.max);
  const count = Math.min(wanted, candidates.length);
  if (count < Math.max(1, config.keysPerLock.min)) {
    return null;
  }

  return random.shuffle(candidates).slice(0, count);
}
