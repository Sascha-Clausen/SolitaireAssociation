import { resolveBoardStyle } from '@/presentation/board3d/board-style';

const bothOff = { reduceMotion: false, screenReader: false };

describe('resolveBoardStyle', () => {
  it('shows the 3D board for Auto when nothing asks for calm', () => {
    expect(resolveBoardStyle('auto', bothOff)).toBe('3d');
  });

  it('shows the classic board for Auto under Reduce Motion or a screen reader', () => {
    expect(resolveBoardStyle('auto', { ...bothOff, reduceMotion: true })).toBe('classic');
    expect(resolveBoardStyle('auto', { ...bothOff, screenReader: true })).toBe('classic');
  });

  it('shows the classic board while Reduce Motion is on, even before the screen reader answers', () => {
    expect(resolveBoardStyle('auto', { reduceMotion: true, screenReader: null })).toBe('classic');
  });

  it('shows the classic board while a screen reader is on, even before Reduce Motion answers', () => {
    expect(resolveBoardStyle('auto', { reduceMotion: null, screenReader: true })).toBe('classic');
  });

  it('shows nothing while the answers are still missing', () => {
    expect(resolveBoardStyle('auto', { reduceMotion: false, screenReader: null })).toBeNull();
    expect(resolveBoardStyle('auto', { reduceMotion: null, screenReader: null })).toBeNull();
  });

  it('keeps 3D and Classic whatever the phone settings are', () => {
    const busy = { reduceMotion: true, screenReader: true };
    expect(resolveBoardStyle('3d', busy)).toBe('3d');
    expect(resolveBoardStyle('classic', bothOff)).toBe('classic');
  });
});
