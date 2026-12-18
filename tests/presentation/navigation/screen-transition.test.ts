import {
  backgroundDepth,
  gameAnimation,
  PAN_DURATION_MS,
  PAN_FRACTION,
  panOffset,
  REPLACED_PARAM,
} from '@/presentation/navigation/screen-transition';

describe('backgroundDepth', () => {
  it('puts the start screen at depth 0', () => {
    expect(backgroundDepth('/')).toBe(0);
    expect(backgroundDepth('')).toBe(0);
  });

  it.each(['/custom', '/options', '/settings', '/game/gen-easy-12'])(
    'puts %s at depth 1',
    (pathname) => {
      expect(backgroundDepth(pathname)).toBe(1);
    },
  );

  it('keeps Generate and Next level at depth 1, so the background stays still', () => {
    expect(backgroundDepth('/custom')).toBe(backgroundDepth('/game/gen-hard-7'));
    expect(backgroundDepth('/game/gen-easy-1')).toBe(backgroundDepth('/game/gen-easy-2'));
  });
});

describe('panOffset', () => {
  it('is 0 at the start screen and a third of a screen to the left at depth 1', () => {
    expect(panOffset(0, 390)).toBeCloseTo(0);
    expect(panOffset(1, 390)).toBeCloseTo(-130);
    expect(PAN_FRACTION).toBeCloseTo(1 / 3);
  });

  it('takes the stack slide time of 400 ms', () => {
    expect(PAN_DURATION_MS).toBe(400);
  });
});

describe('gameAnimation', () => {
  it('slides a game in from the right and back out again', () => {
    expect(gameAnimation(undefined)).toBe('slide_from_right');
    expect(gameAnimation({ levelId: 'gen-easy-1' })).toBe('slide_from_right');
  });

  it('keeps the default animation for a game that replaced another game', () => {
    expect(gameAnimation({ levelId: 'gen-easy-2', [REPLACED_PARAM]: '1' })).toBe('default');
  });
});
