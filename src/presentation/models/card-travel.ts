import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { FLIGHT_MS, RECYCLE_FLIGHT_MS, RECYCLE_STAGGER_MS } from '../layout/card-travel-timing';
import type { FlightLanding } from '../layout/card-motion-pose';
import { WASTE_VISIBLE_CARDS } from '../selectors/game-view-model';
import type { BoardPlace } from '../components/card-rects';

export type CardTravel = {
  readonly id: number;
  /** Bottom to top; one card, or a stack that flies as one piece. */
  readonly cardIds: readonly CardId[];
  readonly from: BoardPlace;
  readonly to: BoardPlace;
  readonly turn: 'none' | 'toFace' | 'toBack';
  readonly delayMs: number;
  readonly durationMs: number;
  /** Send back and its undo: the card slides under the draw pile, or out from under it. */
  readonly under?: boolean;
  /** The slot whose category card is on its way, or whose completion shows at the landing. */
  readonly hidesSlot?: number;
  readonly landing: FlightLanding;
};

export type PlannedTravel = Omit<CardTravel, 'id'>;

/** The pile or slot a card lies in. */
type Area =
  | { readonly kind: 'column'; readonly index: number }
  | { readonly kind: 'waste' }
  | { readonly kind: 'drawPile' }
  | { readonly kind: 'slot'; readonly index: number }
  | { readonly kind: 'saved' }
  | { readonly kind: 'removed' };

type Spot = { readonly area: Area; readonly position: number };

function locate(state: GameState): ReadonlyMap<CardId, Spot> {
  const spots = new Map<CardId, Spot>();
  const put = (ids: readonly CardId[], area: Area) =>
    ids.forEach((id, position) => spots.set(id, { area, position }));
  state.tableau.forEach((column, index) => put(column, { kind: 'column', index }));
  put(state.wastePile, { kind: 'waste' });
  put(state.drawPile, { kind: 'drawPile' });
  state.foundation.forEach((slot, index) => {
    const ids = slot.categoryCardId ? [slot.categoryCardId, ...slot.assignedWordIds] : [];
    put(ids, { kind: 'slot', index });
  });
  Object.values(state.savedWordIds).forEach((ids) => put(ids, { kind: 'saved' }));
  put(state.removedCardIds, { kind: 'removed' });
  return spots;
}

const areaKey = (area: Area) =>
  area.kind === 'column' || area.kind === 'slot' ? `${area.kind}:${area.index}` : area.kind;

/** The slot that holds the category of `cardId`. */
function slotOfCategory(state: GameState, cardId: CardId): number | null {
  const card = state.cards[cardId];
  const index = state.foundation.findIndex((slot) => {
    const category = slot.categoryCardId ? state.cards[slot.categoryCardId] : undefined;
    return category?.type === 'category' && category.categoryId === card?.categoryId;
  });
  return index === -1 ? null : index;
}

type Move = {
  readonly cardId: CardId;
  readonly from: Area;
  readonly to: Area;
  /** The order within the stack: the position in the column or pile the cards lie in. */
  readonly order: number;
};

/** The cards that changed their place and are seen on the way. */
function movesOf(before: GameState, after: GameState, actionSlotIndex: number | null): Move[] {
  const sources = locate(before);
  const targets = locate(after);
  const shownBefore = new Set(before.wastePile.slice(-WASTE_VISIBLE_CARDS));
  const shownAfter = new Set(after.wastePile.slice(-WASTE_VISIBLE_CARDS));
  const moves: Move[] = [];
  for (const [cardId, source] of sources) {
    const target = targets.get(cardId);
    if (target === undefined) {
      continue;
    }
    let from = source.area;
    let to = target.area;
    if (areaKey(from) === areaKey(to) || from.kind === 'saved' || to.kind === 'saved') {
      continue;
    }
    // A completed category leaves through its slot.
    if (to.kind === 'removed') {
      const index = slotOfCategory(before, cardId) ?? actionSlotIndex;
      if (index === null) {
        continue;
      }
      to = { kind: 'slot', index };
    }
    if (from.kind === 'removed') {
      const index = slotOfCategory(after, cardId);
      if (index === null) {
        continue;
      }
      from = { kind: 'slot', index };
    }
    if (areaKey(from) === areaKey(to)) {
      continue;
    }
    if (from.kind === 'waste' && !shownBefore.has(cardId)) {
      continue;
    }
    if (to.kind === 'waste' && !shownAfter.has(cardId)) {
      continue;
    }
    const fromStack = from.kind === 'column' || from.kind === 'waste';
    moves.push({ cardId, from, to, order: fromStack ? source.position : target.position });
  }
  return moves.sort(
    (a, b) =>
      areaKey(a.from).localeCompare(areaKey(b.from)) ||
      areaKey(a.to).localeCompare(areaKey(b.to)) ||
      a.order - b.order,
  );
}

/** A waste card or a card of the draw pile flies on its own. */
function fliesAlone({ from, to }: Move): boolean {
  return (
    (from.kind === 'waste' && to.kind === 'drawPile') ||
    (from.kind === 'drawPile' && to.kind === 'waste')
  );
}

function placeOf(area: Area, cardId: CardId): BoardPlace {
  if (area.kind === 'slot') {
    return { kind: 'slot', slotIndex: area.index };
  }
  return area.kind === 'drawPile' ? { kind: 'drawPile' } : { kind: 'card', cardId };
}

function travelOf(state: GameState, moves: readonly Move[], delayMs: number): PlannedTravel {
  const [first] = moves;
  const { from, to } = first;
  const cardIds = moves.map((move) => move.cardId);
  const toPile = to.kind === 'drawPile';
  const fromPile = from.kind === 'drawPile';
  const recycles = (from.kind === 'waste' && toPile) || (fromPile && to.kind === 'waste');
  const hidesSlot =
    to.kind === 'slot' && cardIds.some((id) => state.cards[id]?.type === 'category')
      ? to.index
      : undefined;
  return {
    cardIds,
    from: placeOf(from, first.cardId),
    to: placeOf(to, first.cardId),
    turn: toPile ? 'toBack' : fromPile ? 'toFace' : 'none',
    delayMs,
    landing: landingOf(state, from, to, hidesSlot),
    durationMs: recycles ? RECYCLE_FLIGHT_MS : FLIGHT_MS,
    ...((from.kind === 'slot' && toPile) || (fromPile && to.kind === 'slot')
      ? { under: true }
      : {}),
    ...(hidesSlot === undefined ? {} : { hidesSlot }),
  };
}

/** How the cards end: a category the slot shows afterwards must not be gone before that. */
function landingOf(state: GameState, from: Area, to: Area, hidesSlot?: number): FlightLanding {
  if (to.kind !== 'slot') {
    return 'stay';
  }
  if (hidesSlot === undefined) {
    return 'fade';
  }
  // A category that completes at once, or comes back from the draw pile, does not settle.
  const placed = from.kind !== 'drawPile' && state.foundation[hidesSlot]?.categoryCardId != null;
  return placed ? 'settle' : 'stay';
}

/**
 * The flights that show how `before` became `after`. `actionSlotIndex` is the slot of the action,
 * for a category that is activated and completed at once; `null` for an undo. A draw has its own
 * turn (`docs/game-rules.md` §7.1), so it plans nothing.
 */
export function planCardTravel(
  before: GameState,
  after: GameState,
  actionSlotIndex: number | null,
  draws = false,
): readonly PlannedTravel[] {
  if (draws) {
    return [];
  }
  const moves = movesOf(before, after, actionSlotIndex);
  const alone = moves.filter(fliesAlone);
  // Listed oldest first, so the newest card is drawn on top as in the fan. Into the draw pile the
  // newest leaves first; the undo goes the other way round.
  const recycles = alone[0]?.to.kind === 'drawPile';
  const travels = alone.map((move, index) =>
    travelOf(after, [move], (recycles ? alone.length - 1 - index : index) * RECYCLE_STAGGER_MS),
  );

  let group: Move[] = [];
  const close = () => {
    if (group.length > 0) {
      travels.push(travelOf(after, group, 0));
      group = [];
    }
  };
  for (const move of moves.filter((candidate) => !fliesAlone(candidate))) {
    const last = group.at(-1);
    if (
      last !== undefined &&
      (areaKey(last.from) !== areaKey(move.from) ||
        areaKey(last.to) !== areaKey(move.to) ||
        move.order !== last.order + 1)
    ) {
      close();
    }
    group.push(move);
  }
  close();
  return travels;
}

/** When the last of the flights to a place has landed; 0 without one. */
export function landingMs(
  travels: readonly PlannedTravel[],
  lands: (travel: PlannedTravel) => boolean,
): number {
  return Math.max(0, ...travels.filter(lands).map((t) => t.delayMs + t.durationMs));
}
