import type { GameSaveV2 } from '@/application/ports/game-repository';
import {
  DIFFICULTIES,
  DIFFICULTY_CONFIG,
  type Difficulty,
} from '@/domain/generation/difficulty-config';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { levelDisplayName } from '../i18n/level-name';
import type { Strings } from '../i18n/types';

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
 * Only a game that is still in progress can be continued: a completed game offers nothing. Its
 * name is the difficulty in the player's language, whatever name the save holds.
 */
export function selectContinueItem(
  saved: GameSaveV2 | null,
  strings: Strings,
): DifficultyPickerViewModel['continueItem'] {
  const inProgress =
    saved !== null &&
    (saved.state.status === GAME_STATUS.PLAYING || saved.state.status === GAME_STATUS.OUT_OF_MOVES);

  return inProgress
    ? { levelId: saved.level.id, name: levelDisplayName(saved.level.id, saved.level.name, strings) }
    : null;
}

export function selectDifficultyPickerViewModel(
  saved: GameSaveV2 | null,
  strings: Strings,
): DifficultyPickerViewModel {
  return {
    continueItem: selectContinueItem(saved, strings),
    options: DIFFICULTIES.map((difficulty) => ({
      difficulty,
      name: strings.difficulty[difficulty],
      columnCount: DIFFICULTY_CONFIG[difficulty].columns,
    })),
  };
}
