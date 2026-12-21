import { pickCue, SOUND_CUES, SOUND_FILES, type SoundCue } from '@/presentation/sound/sound-cues';

describe('SOUND_CUES', () => {
  it('lists the fifteen cues of the cue table', () => {
    expect([...SOUND_CUES].sort()).toEqual(
      [
        'select',
        'place',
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
      ].sort(),
    );
  });
});

describe('SOUND_FILES', () => {
  it('gives every cue a defined sound file', () => {
    for (const cue of SOUND_CUES) {
      expect(SOUND_FILES[cue]).toBeDefined();
    }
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

  it('returns the highest-priority cue from a mixed list', () => {
    const cues: SoundCue[] = ['tap', 'undo', 'error', 'select', 'recycle'];
    expect(pickCue(cues)).toBe('error');
  });
});
