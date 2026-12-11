import { resolveBoardStyle } from '@/presentation/board3d/board-style';

const calm = { reduceMotion: false, screenReader: false };

describe('resolveBoardStyle', () => {
  it('shows the 3D board for Auto when nothing asks for calm', () => {
    expect(resolveBoardStyle('auto', calm)).toBe('3d');
  });

  it('shows the classic board for Auto under Reduce Motion or a screen reader', () => {
    expect(resolveBoardStyle('auto', { ...calm, reduceMotion: true })).toBe('classic');
    expect(resolveBoardStyle('auto', { ...calm, screenReader: true })).toBe('classic');
  });

  it('keeps 3D and Classic whatever the phone settings are', () => {
    const busy = { reduceMotion: true, screenReader: true };
    expect(resolveBoardStyle('3d', busy)).toBe('3d');
    expect(resolveBoardStyle('classic', calm)).toBe('classic');
  });
});
