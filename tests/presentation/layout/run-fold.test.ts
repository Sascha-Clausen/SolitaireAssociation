import { stackCardStep } from '@/presentation/layout/card-layout';
import {
  closedCardOffset,
  closedCardStep,
  closedRunCenterY,
  RUN_FOLD_MS,
} from '@/presentation/layout/run-fold';

// Card 68 x 95: the strip is 25 pt and the closed step at 25% is 6 pt.
const WIDTH = 68;
const HEIGHT = 95;

describe('run fold', () => {
  it('takes 150 ms', () => {
    expect(RUN_FOLD_MS).toBe(150);
  });

  it('rounds the closed step to whole points', () => {
    expect(stackCardStep(WIDTH)).toBe(25);
    expect(closedCardStep(WIDTH, 0.25)).toBe(6);
    expect(closedCardStep(WIDTH, 1)).toBe(25);
  });

  it('moves the cards toward the anchor', () => {
    expect([0, 1, 2].map((index) => closedCardOffset(index, 1, WIDTH, 0.25))).toEqual([19, 0, -19]);
  });

  it('moves nothing at full spacing', () => {
    expect([0, 1, 2].map((index) => closedCardOffset(index, 1, WIDTH, 1))).toEqual([0, 0, 0]);
  });

  it('gives the centre of the closed run, measured from the top of the open run', () => {
    expect(closedRunCenterY(3, 1, WIDTH, HEIGHT, 0.25)).toBe(72.5);
    expect(closedRunCenterY(3, 1, WIDTH, HEIGHT, 1)).toBe((2 * 25 + HEIGHT) / 2);
  });
});
