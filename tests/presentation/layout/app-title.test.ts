import { appTitleHeight, appTitleSizes } from '@/presentation/layout/app-title';
import { spacing } from '@/presentation/theme';

/** "Associations" is about 6.25 em wide in the widest of the title fonts. */
const WORD_WIDTH_IN_EM = 6.25;

describe('appTitleSizes', () => {
  it('fits the nine letter cards and the word on every phone width', () => {
    for (let windowWidth = 320; windowWidth <= 480; windowWidth += 1) {
      const inner = windowWidth - 2 * spacing.lg;
      const { cardWidth, gap, wordSize } = appTitleSizes(windowWidth);

      expect(9 * cardWidth + 8 * gap).toBeLessThanOrEqual(inner);
      expect(wordSize * WORD_WIDTH_IN_EM).toBeLessThanOrEqual(inner);
    }
  });

  it.each([
    { windowWidth: 360, cardWidth: 33, cardHeight: 43, letterSize: 26, wordSize: 46 },
    { windowWidth: 412, cardWidth: 39, cardHeight: 51, letterSize: 31, wordSize: 54 },
  ])('sizes the title on a $windowWidth point wide phone', ({ windowWidth, ...sizes }) => {
    expect(appTitleSizes(windowWidth)).toEqual({ gap: 3, ...sizes });
  });

  it('adds up the height of the title', () => {
    expect(appTitleHeight(360)).toBeCloseTo(132.2);
  });

  it('stops growing on a very wide window', () => {
    expect(appTitleSizes(1200)).toMatchObject({ cardWidth: 44, wordSize: 60 });
  });
});
