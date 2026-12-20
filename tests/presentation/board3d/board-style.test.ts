import { resolveBoardStyle } from '@/presentation/board3d/board-style';

describe('resolveBoardStyle', () => {
  it('shows the 3D board for Auto', () => {
    expect(resolveBoardStyle('auto')).toBe('3d');
  });

  it('keeps 3D and Classic as chosen', () => {
    expect(resolveBoardStyle('3d')).toBe('3d');
    expect(resolveBoardStyle('classic')).toBe('classic');
  });
});
