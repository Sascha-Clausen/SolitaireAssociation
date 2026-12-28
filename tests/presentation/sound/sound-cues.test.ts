import { pickCue, SOUND_CUES, type SoundCue } from '@/presentation/sound/sound-cues';

describe('SOUND_CUES', () => {
  it('lists the seventeen cues of the cue table', () => {
    expect([...SOUND_CUES].sort()).toEqual(
      [
        'select',
        'place',
        'foundation',
        'draw',
        'recycle',
        'undo',
        'restart',
        'grant',
        'thud',
        'error',
        'category',
        'win',
        'lose',
        'deal',
        'unlock',
        'tap',
        'sendBack',
      ].sort(),
    );
  });
});

describe('pickCue', () => {
  it('returns null for an empty list', () => {
    expect(pickCue([])).toBeNull();
  });

  it('returns the only cue of a one-cue list', () => {
    expect(pickCue(['draw'])).toBe('draw');
  });

  it('prefers category over place', () => {
    expect(pickCue(['place', 'category'])).toBe('category');
  });

  it('prefers lose over select', () => {
    expect(pickCue(['select', 'lose'])).toBe('lose');
  });

  it('prefers win over category', () => {
    expect(pickCue(['category', 'win'])).toBe('win');
  });

  it('prefers unlock over place', () => {
    expect(pickCue(['place', 'unlock'])).toBe('unlock');
  });

  it('ranks Foundation with Place: below a completed category or an opened lock', () => {
    expect(pickCue(['foundation', 'category'])).toBe('category');
    expect(pickCue(['foundation', 'unlock'])).toBe('unlock');
    expect(pickCue(['draw', 'foundation'])).toBe('foundation');
  });

  it('prefers place over draw', () => {
    expect(pickCue(['draw', 'place'])).toBe('place');
  });

  it('prefers thud over tap', () => {
    expect(pickCue(['tap', 'thud'])).toBe('thud');
  });

  it('prefers grant over select', () => {
    expect(pickCue(['select', 'grant'])).toBe('grant');
  });

  it('returns the first cue of the list when two cues share a rank', () => {
    expect(pickCue(['place', 'thud'])).toBe('place');
    expect(pickCue(['thud', 'place'])).toBe('thud');
  });

  it('gives Send back the rank of Recycle', () => {
    expect(pickCue(['sendBack', 'recycle'])).toBe('sendBack');
    expect(pickCue(['recycle', 'sendBack'])).toBe('recycle');
    expect(pickCue(['sendBack', 'lose'])).toBe('lose');
  });

  it('returns the highest-priority cue from a mixed list', () => {
    const cues: SoundCue[] = ['tap', 'undo', 'error', 'select', 'recycle'];
    expect(pickCue(cues)).toBe('error');
  });
});
