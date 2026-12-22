import { pickerHeight, pickerSizes } from '@/presentation/layout/picker-layout';

/** A 24 point status bar and a 48 point navigation bar. */
const SYSTEM_BARS = 72;

describe('pickerSizes', () => {
  it('shrinks the buttons so that everything fits a 360 x 640 phone', () => {
    const sizes = pickerSizes(360, 640 - SYSTEM_BARS);

    expect(sizes).toMatchObject({ continueHeight: 60, gameHeight: 52 });
    expect(pickerHeight(360, sizes)).toBeLessThanOrEqual(640 - SYSTEM_BARS);
  });

  it.each([
    { width: 360, height: 800 },
    { width: 390, height: 844 },
    { width: 412, height: 915 },
  ])('keeps 64 point buttons on a $width x $height phone', ({ width, height }) => {
    expect(pickerSizes(width, height - SYSTEM_BARS)).toMatchObject({
      continueHeight: 64,
      gameHeight: 64,
    });
  });

  it('changes the sizes exactly where the regular ones stop fitting', () => {
    const regular = pickerSizes(360, 2000);
    const needed = pickerHeight(360, regular);

    expect(pickerSizes(360, needed)).toBe(regular);
    expect(pickerSizes(360, needed - 1)).not.toBe(regular);
  });
});
