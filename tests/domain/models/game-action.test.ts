import { isMoveRejection } from '@/domain/models/game-action';
import type { ActionRejectionCode } from '@/domain/models/game-action';

describe('isMoveRejection', () => {
  it.each<ActionRejectionCode>([
    'LEVEL_COMPLETED',
    'OUT_OF_MOVES',
    'NO_MOVES_REMAINING',
    'INVALID_MOVE_AMOUNT',
  ])('treats %s as a status or amount rejection', (code) => {
    expect(isMoveRejection(code)).toBe(false);
  });

  it.each<ActionRejectionCode>([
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
  ])('treats %s as a move rule rejection', (code) => {
    expect(isMoveRejection(code)).toBe(true);
  });
});
