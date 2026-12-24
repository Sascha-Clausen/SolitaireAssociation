import type { Card } from '../entities/card';
import type { GameAction } from '../models/game-action';
import type { GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import { validateLevelDefinition } from '../services/level-validator';
import type { CardId } from '../value-objects/card-id';
import {
  DIFFICULTY_CONFIG,
  tableauLayout,
  tableauSize,
  type DifficultyConfig,
} from './difficulty-config';
import { generatedLevelId, type GeneratedMode } from './generated-level-id';
import { placeLocks } from './place-locks';
import { createRandom, type Random } from './random';
import { replaySolution } from './replay-solution';
import {
  applyInverseStep,
  canTurnTopFaceDown,
  createSolvedState,
  type InverseStep,
} from './reverse-construction';
import { selectWords } from './select-words';
import type { WordBank } from './word-bank';

/**
 * Builds a level and its witness solution from a seed (`docs/generation.md` §3). Pure: the same seed, mode, word bank and generator version always
 * give the same result.
 */

export type GenerateLevelOptions = {
  /** Category IDs to leave out when enough others remain, such as the previous level's. */
  readonly avoid?: readonly string[];
  /** Replaces a preset's config, for tuning and tests. Required for `custom`: see `customConfig`. */
  readonly config?: DifficultyConfig;
  /** Called once per construction attempt, for tuning; it never changes the result. */
  readonly onAttempt?: (report: AttemptReport) => void;
};

/** One construction attempt, as `onAttempt` receives it. */
export type AttemptReport = {
  /** Counts from 1 within one seed. */
  readonly attempt: number;
  readonly measurements: LevelMeasurements;
  /** The knobs this attempt missed; empty when it was accepted. */
  readonly missed: readonly Knob[];
};

export type GenerationFailureReason =
  'NO_COMPATIBLE_CATEGORIES' | 'KNOBS_OUT_OF_BAND' | 'LEVEL_INVALID' | 'REPLAY_FAILED';

export type GenerationResult =
  | { readonly ok: true; readonly level: LevelDefinition; readonly solution: readonly GameAction[] }
  | { readonly ok: false; readonly reason: 'KNOBS_OUT_OF_BAND'; readonly knobs: readonly Knob[] }
  | { readonly ok: false; readonly reason: Exclude<GenerationFailureReason, 'KNOBS_OUT_OF_BAND'> };

/** What the knob table and the move budget measure on a level and its solution. */
export type LevelMeasurements = {
  readonly columns: number;
  /** Face-down cards in each column, left to right. */
  readonly faceDownPerColumn: readonly number[];
  /** Face-up cards in each column, left to right. */
  readonly faceUpPerColumn: readonly number[];
  readonly drawPile: number;
  readonly recycles: number;
  readonly draws: number;
  /** How many locks the level has. */
  readonly locks: number;
  /** Share of vertically adjacent tableau pairs whose cards have different categories. */
  readonly mixing: number;
  readonly solutionLength: number;
  /** Every category's activation and assignments, plus the solution's draws and recycles. */
  readonly lowerBound: number;
  readonly extraMoves: number;
};

export type Knob =
  | 'columns'
  | 'layout'
  | 'drawPile'
  | 'recycles'
  | 'mixing'
  | 'extraMoves'
  | 'solutionLength'
  | 'locks';

/** Floating-point noise allowed when comparing shares and budgets. */
const EPSILON = 1e-9;

/** The chance that a card for the tableau starts an empty column while it can wait. */
const EMPTY_COLUMN_CHANCE = 0.5;

/**
 * Constructions tried for one seed before it fails. Each continues the seed's random sequence,
 * so the result stays deterministic.
 */
export const ATTEMPTS_PER_SEED = 5;

export function generateLevel(
  seed: number,
  mode: GeneratedMode,
  wordBank: WordBank,
  options: GenerateLevelOptions = {},
): GenerationResult {
  const config = options.config ?? presetConfig(mode);
  const levelSeed = seed >>> 0;
  const random = createRandom(levelSeed);

  const selection = selectWords(
    wordBank,
    {
      minCards: tableauSize(config) + config.drawPile.min,
      wordsPerCategory: config.wordsPerCategory,
      maxWordRating: config.maxWordRating,
      avoid: options.avoid ?? [],
    },
    random,
  );
  if (selection === null) {
    return { ok: false, reason: 'NO_COMPATIBLE_CATEGORIES' };
  }

  const solved = createSolvedState({
    levelId: generatedLevelId(mode, levelSeed),
    categories: selection.categories,
    cards: selection.cards,
    columns: config.columns,
    foundationSlots: config.foundationSlots,
  });

  let result: GenerationResult = { ok: false, reason: 'KNOBS_OUT_OF_BAND', knobs: [] };
  for (let attempt = 1; attempt <= ATTEMPTS_PER_SEED && !result.ok; attempt += 1) {
    result = attemptLevel(solved, selection.cards, config, random, (measurements, missed) =>
      options.onAttempt?.({ attempt, measurements, missed }),
    );
  }

  return result;
}

/** The config of a preset. A custom level has none, so it must come with `options.config`. */
function presetConfig(mode: GeneratedMode): DifficultyConfig {
  if (mode === 'custom') {
    throw new Error('Custom levels need options.config (see customConfig).');
  }

  return DIFFICULTY_CONFIG[mode];
}

/** One reverse construction from the solved state, checked against the difficulty's bands. */
function attemptLevel(
  solved: GameState,
  cards: readonly Card[],
  config: DifficultyConfig,
  random: Random,
  onMeasured: (measurements: LevelMeasurements, missed: readonly Knob[]) => void,
): GenerationResult {
  const { state, inverseActions } = construct(solved, config, random);
  const solution = [...inverseActions].reverse();

  const level: LevelDefinition = {
    id: solved.levelId,
    name: config.name,
    moves: Math.ceil(solution.length * (1 + config.slack) - EPSILON),
    foundationSlots: config.foundationSlots,
    categories: solved.categories,
    cards: cards.map((card) => ({ ...card, faceUp: state.cards[card.id].faceUp })),
    tableau: state.tableau,
    drawPile: state.drawPile,
  };

  // The locks come last: they need a level that passes every other band, and they are checked
  // on the level they were placed on.
  let finalLevel = level;
  let measurements = measureLevel(level, solution);
  let outOfBand: Knob[] = findOutOfBand(measurements, config).filter((knob) => knob !== 'locks');
  if (outOfBand.length === 0) {
    const locks = placeLocks(level, solution, config, random);
    finalLevel = locks !== null && locks.length > 0 ? { ...level, locks } : level;
    measurements = measureLevel(finalLevel, solution);
    outOfBand = findOutOfBand(measurements, config);
  }
  onMeasured(measurements, outOfBand);
  if (outOfBand.length > 0) {
    return { ok: false, reason: 'KNOBS_OUT_OF_BAND', knobs: outOfBand };
  }

  // The inverse steps make both checks pass by construction; they guard against a generator bug.
  const validated = validateLevelDefinition(finalLevel);
  /* istanbul ignore if */
  if (!validated.ok) {
    return { ok: false, reason: 'LEVEL_INVALID' };
  }
  /* istanbul ignore if */
  if (!replaySolution(validated.level, solution).ok) {
    return { ok: false, reason: 'REPLAY_FAILED' };
  }

  return { ok: true, level: validated.level, solution };
}

export function measureLevel(
  level: LevelDefinition,
  solution: readonly GameAction[],
): LevelMeasurements {
  const categoryOf = new Map<string, string>(level.cards.map((card) => [card.id, card.categoryId]));
  const faceUp = new Map<string, boolean>(level.cards.map((card) => [card.id, card.faceUp]));
  const pairs = countPairs(level.tableau, (cardId) => categoryOf.get(cardId));

  const draws = solution.filter((action) => action.type === 'DRAW_CARD').length;
  const recycles = solution.filter((action) => action.type === 'RECYCLE_WASTE').length;
  const lowerBound =
    level.categories.reduce((sum, category) => sum + 1 + category.requiredCount, 0) +
    draws +
    recycles;

  return {
    columns: level.tableau.length,
    faceDownPerColumn: level.tableau.map(
      (column) => column.filter((cardId) => !faceUp.get(cardId)).length,
    ),
    faceUpPerColumn: level.tableau.map(
      (column) => column.filter((cardId) => faceUp.get(cardId)).length,
    ),
    drawPile: level.drawPile.length,
    recycles,
    draws,
    locks: level.locks?.length ?? 0,
    mixing: pairs.total === 0 ? 0 : pairs.mixed / pairs.total,
    solutionLength: solution.length,
    lowerBound,
    extraMoves: solution.length - lowerBound,
  };
}

/**
 * The knobs that miss the difficulty's exact value or band, in knob-table order. Columns and the
 * layout are exact; the rest are bands or caps.
 */
export function findOutOfBand(measured: LevelMeasurements, config: DifficultyConfig): Knob[] {
  const within = (value: number, min: number, max: number) =>
    value >= min - EPSILON && value <= max + EPSILON;
  const layout = tableauLayout(config);
  const layoutMatches =
    measured.faceDownPerColumn.length === layout.length &&
    measured.faceUpPerColumn.length === layout.length &&
    layout.every(
      (faceDown, index) =>
        measured.faceDownPerColumn[index] === faceDown && measured.faceUpPerColumn[index] === 1,
    );

  const checks: readonly [Knob, boolean][] = [
    ['columns', measured.columns === config.columns],
    ['layout', layoutMatches],
    ['drawPile', within(measured.drawPile, config.drawPile.min, config.drawPile.max)],
    ['recycles', within(measured.recycles, config.recycles.min, config.recycles.max)],
    [
      'mixing',
      within(
        measured.mixing,
        config.mixing - config.mixingTolerance,
        config.mixing + config.mixingTolerance,
      ),
    ],
    ['extraMoves', measured.extraMoves <= config.maxExtraMoves],
    ['solutionLength', measured.solutionLength >= config.minSolutionLength],
    ['locks', within(measured.locks, config.locks.min, config.locks.max)],
  ];

  return checks.filter(([, passes]) => !passes).map(([knob]) => knob);
}

function countPairs(
  tableau: readonly (readonly CardId[])[],
  categoryOf: (cardId: CardId) => string | undefined,
): { readonly mixed: number; readonly total: number } {
  let mixed = 0;
  let total = 0;
  for (const column of tableau) {
    for (let index = 1; index < column.length; index += 1) {
      total += 1;
      if (categoryOf(column[index]) !== categoryOf(column[index - 1])) {
        mixed += 1;
      }
    }
  }

  return { mixed, total };
}

type Construction = {
  readonly state: GameState;
  /** In the order they were undone: the reverse of the forward solution. */
  readonly inverseActions: readonly GameAction[];
};

/**
 * Applies inverse steps from the solved state until every card is back in the tableau or the
 * draw pile. Every card leaving the foundation is one placement; the placements beyond the
 * tableau size go to the waste, so they all end in the draw pile. The rest go to the tableau, and
 * the columns have room for exactly that many, so every column ends full.
 */
function construct(solved: GameState, config: DifficultyConfig, random: Random): Construction {
  let state = solved;
  const inverseActions: GameAction[] = [];
  const apply = (step: InverseStep) => {
    const result = applyInverseStep(state, step);
    /* istanbul ignore if */
    if (!result.ok) {
      throw new Error(`Generator chose an illegal inverse step: ${result.reason}`);
    }
    state = result.state;
    inverseActions.push(result.action);
  };

  const wasteTarget = solved.removedCardIds.length - tableauSize(config);
  const recycleTarget = random.nextInt(
    config.recycles.min,
    Math.min(config.recycles.max, config.recycles.min + 1),
  );
  // Un-recycle once this many cards have gone to the waste. Each pass of the draw pile then
  // holds at least one card the solution uses.
  const recycleAfter = random
    .shuffle(Array.from({ length: wasteTarget - 1 }, (_, index) => index + 1))
    .slice(0, recycleTarget)
    .sort((a, b) => a - b);

  let placementsLeft = solved.removedCardIds.length;
  let wasteLeft = wasteTarget;
  let wastePlaced = 0;

  for (;;) {
    if (recycleAfter.length > 0 && wastePlaced >= recycleAfter[0]) {
      if (state.wastePile.length > 0) {
        apply({ type: 'UNDRAW' });
      } else {
        apply({ type: 'UNRECYCLE' });
        recycleAfter.shift();
      }
      continue;
    }

    const sources = foundationSources(state, random);
    if (sources.length === 0) {
      break;
    }

    if (state.wastePile.length > 0 && random.chance(config.steering.draw)) {
      apply({ type: 'UNDRAW' });
      continue;
    }

    const toWaste = random.chance(wasteLeft / placementsLeft);
    apply(
      toWaste
        ? { ...random.pick(sources), target: { kind: 'waste' } }
        : placeOnTableau(state, sources, config, random),
    );

    placementsLeft -= 1;
    if (toWaste) {
      wasteLeft -= 1;
      wastePlaced += 1;
    }
  }

  while (state.wastePile.length > 0) {
    apply({ type: 'UNDRAW' });
  }

  return { state, inverseActions };
}

type FoundationSource = {
  readonly type: 'UNCOMPLETE' | 'UNASSIGN' | 'UNACTIVATE';
  readonly slotIndex: number;
};

/** Every foundation step possible now: one per occupied slot, and opening a free slot. */
function foundationSources(state: GameState, random: Random): FoundationSource[] {
  const sources: FoundationSource[] = [];
  const freeSlots: number[] = [];

  state.foundation.forEach((slot, slotIndex) => {
    if (slot.assignedWordIds.length > 0) {
      sources.push({ type: 'UNASSIGN', slotIndex });
    } else if (slot.categoryCardId !== null) {
      sources.push({ type: 'UNACTIVATE', slotIndex });
    } else {
      freeSlots.push(slotIndex);
    }
  });

  if (state.completedCategoryIds.length > 0 && freeSlots.length > 0) {
    sources.push({ type: 'UNCOMPLETE', slotIndex: random.pick(freeSlots) });
  }

  return sources;
}

/** The card a foundation step puts on the board. */
function leavingCard(state: GameState, source: FoundationSource): CardId {
  const slot = state.foundation[source.slotIndex];
  if (source.type === 'UNASSIGN') {
    return slot.assignedWordIds[slot.assignedWordIds.length - 1];
  }
  if (source.type === 'UNACTIVATE') {
    return slot.categoryCardId as CardId;
  }

  // Un-complete: the completing word is the category's last removed card.
  const categoryId = state.completedCategoryIds[state.completedCategoryIds.length - 1];
  const returning = state.removedCardIds.filter(
    (cardId) => state.cards[cardId].categoryId === categoryId,
  );
  return returning[returning.length - 1];
}

/**
 * Chooses which foundation card goes to which column, among the columns that still have room.
 * The first card on an empty column stays face-up. Any other card lands on a top, which turns
 * face-down, so each full column is the staircase step: face-down cards under one face-up card.
 * Mixing decides where a card goes: a top of the same or another category, whichever brings the
 * mixing closer to its target.
 */
function placeOnTableau(
  state: GameState,
  sources: readonly FoundationSource[],
  config: DifficultyConfig,
  random: Random,
): InverseStep {
  const layout = tableauLayout(config);
  const indexes = state.tableau.map((_, index) => index);
  const hasRoom = (index: number) => state.tableau[index].length < layout[index] + 1;
  const withRoom = indexes.filter(hasRoom);
  const empty = withRoom.filter((index) => state.tableau[index].length === 0);
  const occupied = withRoom.filter((index) => state.tableau[index].length > 0);
  const onEmptyColumn = (): InverseStep => ({
    ...random.pick(sources),
    target: { kind: 'column', columnIndex: random.pick(empty), turnFaceDown: false },
  });

  if (empty.length > 0 && (occupied.length === 0 || random.chance(EMPTY_COLUMN_CHANCE))) {
    return onEmptyColumn();
  }

  const pairs = countPairs(state.tableau, (cardId) => state.cards[cardId].categoryId);
  const distanceIfMixed = Math.abs((pairs.mixed + 1) / (pairs.total + 1) - config.mixing);
  const distanceIfSame = Math.abs(pairs.mixed / (pairs.total + 1) - config.mixing);
  const wantMixed = distanceIfMixed < distanceIfSame;

  const topCategory = (index: number) => {
    const column = state.tableau[index];
    return state.cards[column[column.length - 1]].categoryId;
  };
  const choices = (keepsCourse: boolean) =>
    sources.flatMap((source) => {
      const categoryId = state.cards[leavingCard(state, source)].categoryId;
      return occupied
        .filter((index) => !keepsCourse || (topCategory(index) !== categoryId) === wantMixed)
        .map((columnIndex) => ({ source, columnIndex }));
    });

  let options = choices(true);
  if (options.length === 0) {
    // No card can keep the mixing on course: a new column adds no pair at all.
    if (empty.length > 0) {
      return onEmptyColumn();
    }
    options = choices(false);
  }

  const { source, columnIndex } = random.pick(options);
  return {
    ...source,
    target: {
      kind: 'column',
      columnIndex,
      turnFaceDown: canTurnTopFaceDown(state, columnIndex),
    },
  };
}
