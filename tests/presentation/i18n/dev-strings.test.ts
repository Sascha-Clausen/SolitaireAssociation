import { devStrings } from '@/presentation/i18n/dev-strings';

describe('development strings', () => {
  it('formats the 3D board frame rate', () => {
    expect(devStrings.board.frameRate(60)).toBe('60 fps');
  });
});
