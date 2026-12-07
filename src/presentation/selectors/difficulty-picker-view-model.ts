import type { GameSaveV2 } from '@/application/ports/game-repository';
import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  type Difficulty,
} from '@/domain/generation/difficulty-config';
import { GAME_STATUS } from '@/domain/value-objects/game-status';

export type DifficultyPickerViewModel = {
  readonly continueItem: { readonly levelId: string; readonly name: string } | null;
  readonly options: readonly {
    readonly difficulty: Difficulty;
    readonly name: string;
    /** Tableau columns: the one count a difficulty fixes, since categories vary per level. */
    readonly columnCount: number;
  }[];
};

/**
 * Only a generated game that is still in progress can be continued: a save of a dormant shipped
 * level, or a completed game, offers nothing.
 */
export function selectContinueItem(
  saved: GameSaveV2 | null,
): DifficultyPickerViewModel['continueItem'] {
  const inProgress =
    saved !== null &&
    saved.generation !== null &&
    (saved.state.status === GAME_STATUS.PLAYING || saved.state.status === GAME_STATUS.OUT_OF_MOVES);

  return inProgress ? { levelId: saved.level.id, name: saved.level.name } : null;
}

export function selectDifficultyPickerViewModel(
  saved: GameSaveV2 | null,
): DifficultyPickerViewModel {
  return {
    continueItem: selectContinueItem(saved),
    options: DIFFICULTIES.map((difficulty) => ({
      difficulty,
      name: DIFFICULTY_CONFIG[difficulty].name,
      columnCount: DIFFICULTY_CONFIG[difficulty].columns,
    })),
  };
}
