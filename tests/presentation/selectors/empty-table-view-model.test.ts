import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { DIFFICULTIES, DIFFICULTY_CONFIG } from '@/domain/generation/difficulty-config';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';
import { selectEmptyTable } from '@/presentation/selectors/empty-table-view-model';

describe('selectEmptyTable', () => {
  it.each(DIFFICULTIES)('lays out the columns and slots of %s', (mode) => {
    const table = selectEmptyTable({ mode }, en);

    expect(table.tableauColumns).toHaveLength(DIFFICULTY_CONFIG[mode].columns);
    expect(table.foundationSlots).toHaveLength(DIFFICULTY_CONFIG[mode].foundationSlots);
    expect(table.tableauColumns.every((column) => column.isEmpty)).toBe(true);
    expect(table.foundationSlots.every((slot) => slot.isEmpty)).toBe(true);
  });

  it('follows the Custom values', () => {
    const table = selectEmptyTable(
      { mode: 'custom', settings: { ...DEFAULT_CUSTOM_SETTINGS, columns: 7, foundationSlots: 4 } },
      en,
    );

    expect(table.tableauColumns).toHaveLength(7);
    expect(table.foundationSlots).toHaveLength(4);
  });

  it('names the difficulty in the language', () => {
    expect(selectEmptyTable({ mode: 'hard' }, en).levelName).toBe(en.difficulty.hard);
    expect(selectEmptyTable({ mode: 'hard' }, de).levelName).toBe(de.difficulty.hard);
  });

  it('has nothing to draw, win or lose', () => {
    const table = selectEmptyTable({ mode: 'easy' }, en);

    expect(table.drawPile).toEqual({ remainingCount: 0, canDraw: false, canRecycle: false });
    expect(table.wastePile.isEmpty).toBe(true);
    expect(table.isLevelCompleted).toBe(false);
    expect(table.isOutOfMoves).toBe(false);
  });
});
