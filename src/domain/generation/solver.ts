import type { GameAction, ValidatedGameAction } from '../models/game-action';
import type { GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import { initializeGameState } from '../services/game-initializer';
import { gameReducer } from '../services/game-reducer';
import { validateGameAction } from '../services/move-validator';
import type { CardId } from '../value-objects/card-id';
import { GAME_STATUS } from '../value-objects/game-status';
import { createRandom, type Random } from './random';
import { BRANCH_LIMIT } from './selection-config';

/**
 * A simple random solver for scoring generated levels (`docs/generation.md` §4). It plays only
 * progress moves through the real engine: a matching assignment whenever one exists, otherwise a
 * random activation, draw or recycle.
 */

export type SolverOutcome = 'SOLVED' | 'DEAD_END' | 'OUT_OF_MOVES';

export type SolverBranch = {
  readonly outcome: SolverOutcome;
  readonly movesUsed: number;
  /** Cards removed or assigned to a slot when the branch ended. */
  readonly progress: number;
  /** The actions the branch applied, in order. */
  readonly actions: readonly GameAction[];
};

export type SolverOptions = {
  readonly seed: number;
  readonly maxBranches?: number;
  /** Replaces `level.moves` as the move budget. */
  readonly maxMoves?: number;
  readonly shouldStop?: () => boolean;
};

export type SolverResult = {
  readonly branches: readonly SolverBranch[];
  readonly solvedCount: number;
  /** The fewest moves among solved branches, or null when none solved the level. */
  readonly minSolvedMoves: number | null;
  readonly deadEndCount: number;
  readonly outOfMovesCount: number;
  /** The most progress any branch made. */
  readonly bestProgress: number;
  /** The shortest solved branch's actions, or null when none solved the level. */
  readonly solution: readonly GameAction[] | null;
};

export function solveLevel(level: LevelDefinition, options: SolverOptions): SolverResult {
  const random = createRandom(options.seed);
  const maxBranches = options.maxBranches ?? BRANCH_LIMIT;
  const start: GameState = {
    ...initializeGameState(level),
    movesRemaining: options.maxMoves ?? level.moves,
  };
  const choicePoints: ChoicePoint[] = [];
  const branches: SolverBranch[] = [
    playBranch(
      { state: start, actions: [], passBudget: cyclingBudget(start), cyclingMoves: 0 },
      random,
      choicePoints,
    ),
  ];

  while (branches.length < maxBranches && !options.shouldStop?.()) {
    const open = choicePoints.filter((point) => point.untried.length > 0);
    if (open.length === 0) {
      break;
    }
    const point = random.pick(open);
    const option = point.untried.splice(random.nextInt(0, point.untried.length - 1), 1)[0];
    branches.push(playBranch(applyOption(point.position, option), random, choicePoints));
  }

  return summarize(branches);
}

/** Where a branch stands: its state, its actions so far and its dead-end counter. */
type Position = {
  readonly state: GameState;
  readonly actions: readonly GameAction[];
  /** Draws and recycles allowed without progress before the branch is a dead end. */
  readonly passBudget: number;
  readonly cyclingMoves: number;
};

/** A position with several options, and the options no branch has taken from it yet. */
type ChoicePoint = {
  readonly position: Position;
  readonly untried: Option[];
};

function applyOption(position: Position, option: Option): Position {
  const state = gameReducer(position.state, option.validated).state;
  const cycling = isCycling(option.action);
  return {
    state,
    actions: [...position.actions, option.action],
    passBudget: cycling ? position.passBudget : cyclingBudget(state),
    cyclingMoves: cycling ? position.cyclingMoves + 1 : 0,
  };
}

function summarize(branches: readonly SolverBranch[]): SolverResult {
  const solved = branches.filter((branch) => branch.outcome === 'SOLVED');
  const shortest = solved.reduce<SolverBranch | null>(
    (best, branch) => (best === null || branch.movesUsed < best.movesUsed ? branch : best),
    null,
  );

  return {
    branches,
    solvedCount: solved.length,
    minSolvedMoves: shortest?.movesUsed ?? null,
    deadEndCount: branches.filter((branch) => branch.outcome === 'DEAD_END').length,
    outOfMovesCount: branches.filter((branch) => branch.outcome === 'OUT_OF_MOVES').length,
    bestProgress: Math.max(0, ...branches.map((branch) => branch.progress)),
    solution: shortest?.actions ?? null,
  };
}

/**
 * Plays one branch until it solves the level, runs out of moves or reaches a dead end. Each
 * random choice among several options is recorded, so a later branch can take another option.
 */
function playBranch(from: Position, random: Random, choicePoints: ChoicePoint[]): SolverBranch {
  let position = from;
  const end = (outcome: SolverOutcome): SolverBranch => ({
    outcome,
    movesUsed: position.actions.length,
    progress: progressOf(position.state),
    actions: position.actions,
  });

  for (;;) {
    const { state } = position;
    if (state.status === GAME_STATUS.LEVEL_COMPLETED) {
      return end('SOLVED');
    }
    if (state.status !== GAME_STATUS.PLAYING || state.movesRemaining <= 0) {
      return end('OUT_OF_MOVES');
    }
    if (position.cyclingMoves >= position.passBudget) {
      return end('DEAD_END');
    }

    const options = progressOptions(state);
    if (options.length === 0) {
      return end('DEAD_END');
    }
    const assignment = options.find((option) => option.validated.type === 'ASSIGN_WORD');
    let chosen = assignment;
    if (chosen === undefined) {
      const index = random.nextInt(0, options.length - 1);
      chosen = options[index];
      if (options.length > 1) {
        choicePoints.push({ position, untried: options.filter((_, other) => other !== index) });
      }
    }

    position = applyOption(position, chosen);
  }
}

type Option = { readonly action: GameAction; readonly validated: ValidatedGameAction };

/**
 * Draws and recycles that make one full pass through the draw pile and the waste: every card
 * drawn once, plus one recycle. Without an activation or assignment, the state then repeats.
 */
function cyclingBudget(state: GameState): number {
  return state.drawPile.length + state.wastePile.length + 1;
}

function isCycling(action: GameAction): boolean {
  return action.type === 'DRAW_CARD' || action.type === 'RECYCLE_WASTE';
}

function progressOf(state: GameState): number {
  return (
    state.removedCardIds.length +
    state.foundation.reduce((sum, slot) => sum + slot.assignedWordIds.length, 0)
  );
}

/** Every valid progress action: matching assignments, activations, a draw and a recycle. */
function progressOptions(state: GameState): Option[] {
  const tops: CardId[] = state.tableau
    .filter((column) => column.length > 0)
    .map((column) => column[column.length - 1]);
  if (state.wastePile.length > 0) {
    tops.push(state.wastePile[state.wastePile.length - 1]);
  }
  const emptySlot = state.foundation.findIndex((slot) => slot.categoryCardId === null);

  const candidates: GameAction[] = [];
  for (const cardId of tops) {
    const card = state.cards[cardId];
    if (card.type === 'category') {
      if (emptySlot >= 0) {
        candidates.push({ type: 'ACTIVATE_CATEGORY', cardId, slotIndex: emptySlot });
      }
      continue;
    }
    state.foundation.forEach((slot, slotIndex) => {
      if (
        slot.categoryCardId !== null &&
        state.cards[slot.categoryCardId].categoryId === card.categoryId
      ) {
        candidates.push({ type: 'ASSIGN_WORD', cardId, slotIndex });
      }
    });
  }
  candidates.push({ type: 'DRAW_CARD' }, { type: 'RECYCLE_WASTE' });

  const options: Option[] = [];
  for (const action of candidates) {
    const result = validateGameAction(state, action);
    if (result.ok) {
      options.push({ action, validated: result.action });
    }
  }
  return options;
}
