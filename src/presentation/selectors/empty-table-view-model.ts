import { customConfig } from '@/domain/generation/custom-settings';
import { DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import type { Strings } from '../i18n/types';
import type { NewGameRequest } from '../new-game/new-game-context';
import type { GameViewModel } from './game-view-model';

/**
 * The table before its level exists: empty slots and columns, as many as the coming level has, so
 * the cards keep their size.
 */
export function selectEmptyTable(request: NewGameRequest, strings: Strings): GameViewModel {
  const config =
    request.mode === 'custom' ? customConfig(request.settings) : DIFFICULTY_CONFIG[request.mode];

  return {
    levelId: '',
    levelName: strings.difficulty[request.mode],
    status: GAME_STATUS.PLAYING,
    movesRemaining: 0,
    isPlaying: false,
    isLevelCompleted: false,
    isOutOfMoves: false,
    completedCategories: 0,
    totalCategories: 0,
    completedCategoryNames: [],
    remainingCategoryNames: [],
    tableauColumns: Array.from({ length: config.columns }, (_, columnIndex) => ({
      columnIndex,
      cards: [],
      isEmpty: true,
      topCardId: null,
      validDestination: false,
      pulseKey: null,
      pulseCardIds: [],
    })),
    foundationSlots: Array.from({ length: config.foundationSlots }, (_, slotIndex) => ({
      slotIndex,
      isEmpty: true,
      categoryCardId: null,
      categoryId: null,
      categoryName: null,
      assignedCount: 0,
      requiredCount: 0,
      progressLabel: strings.game.emptySlot,
      validDestination: false,
      pulseKey: null,
    })),
    drawPile: { remainingCount: 0, canDraw: false, canRecycle: false },
    wastePile: { cards: [], isEmpty: true, topCardId: null },
    isStuck: false,
    canSendBack: false,
  };
}
