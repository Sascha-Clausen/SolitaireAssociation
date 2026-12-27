import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_PRESENTATION_OPTIONS,
  SOUND_OPTION_KEYS,
  type SoundBank,
  type SoundOptionKey,
} from '@/presentation/options/presentation-options';
import { SOUND_BANKS, soundBanksOf } from '@/presentation/sound/sound-banks';
import { SOUND_CUES, type SoundCue } from '@/presentation/sound/sound-cues';

const BANKS: readonly SoundBank[] = ['classic', 'marimba'];
/** Every cue with a sound; Select is silent. */
const AUDIBLE_CUES = SOUND_CUES.filter((cue) => cue !== 'select');

const fileName = (cue: SoundCue) => cue.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
const root = (...path: string[]) => join(process.cwd(), ...path);

/** The length the `mvhd` box of an `.m4a` file states, in seconds. */
function secondsOf(path: string): number {
  const bytes = readFileSync(path);
  const box = bytes.indexOf('mvhd');
  expect(box).toBeGreaterThan(0);
  // After the type: version and flags, creation and modification time, timescale, duration.
  expect(bytes.readUInt8(box + 4)).toBe(0);
  return bytes.readUInt32BE(box + 20) / bytes.readUInt32BE(box + 16);
}

describe('SOUND_BANKS', () => {
  it('has an entry for every cue in every bank', () => {
    for (const bank of BANKS) {
      for (const cue of SOUND_CUES) {
        expect([bank, cue, SOUND_BANKS[bank][cue]]).not.toContain(undefined);
      }
    }
  });

  it('keeps Select silent in every bank, and gives every other cue a sound', () => {
    for (const bank of BANKS) {
      expect(SOUND_BANKS[bank].select).toBeNull();
      for (const cue of AUDIBLE_CUES) {
        expect([bank, cue, SOUND_BANKS[bank][cue]]).not.toContain(null);
      }
    }
  });
});

describe('soundBanksOf', () => {
  it('gives the cues of the default Marimba sounds that bank, and Classic to the others', () => {
    const banks = soundBanksOf(DEFAULT_PRESENTATION_OPTIONS);

    expect(SOUND_CUES.filter((cue) => banks[cue] === 'marimba').sort()).toEqual([
      'category',
      'error',
      'grant',
      'lose',
      'tap',
      'thud',
      'unlock',
      'win',
    ]);
  });

  it('takes each cue from its own option', () => {
    const allClassic = Object.fromEntries(
      SOUND_OPTION_KEYS.map((key) => [key, 'classic']),
    ) as Record<SoundOptionKey, SoundBank>;
    const switched = SOUND_OPTION_KEYS.map((key) => {
      const banks = soundBanksOf({
        ...DEFAULT_PRESENTATION_OPTIONS,
        ...allClassic,
        [key]: 'marimba',
      });
      return [key, SOUND_CUES.filter((cue) => banks[cue] === 'marimba')];
    });

    expect(switched).toEqual(
      SOUND_OPTION_KEYS.map((key) => {
        const name = key.slice('sound'.length);
        return [key, [name.charAt(0).toLowerCase() + name.slice(1)]];
      }),
    );
  });
});

// Jest gives every `.m4a` import the same value, so the files are checked on disk.
describe('the Marimba files', () => {
  const source = readFileSync(root('src/presentation/sound/sound-banks.ts'), 'utf8');

  it.each(AUDIBLE_CUES)('%s is required, has its MIDI source and lasts at least 1 s', (cue) => {
    const name = fileName(cue);
    const constant = `MARIMBA_${name.toUpperCase().replace(/-/g, '_')}`;
    const sound = root('assets/sounds/marimba', `${name}.m4a`);

    expect(source).toContain(
      `const ${constant}: AudioSource = require('../../../assets/sounds/marimba/${name}.m4a');`,
    );
    expect(source).toContain(`  ${cue}: ${constant},`);
    expect(existsSync(root('sound-sources/marimba', `${name}.mid`))).toBe(true);
    expect(secondsOf(sound)).toBeGreaterThanOrEqual(1);
  });
});
