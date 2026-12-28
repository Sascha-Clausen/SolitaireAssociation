import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_PRESENTATION_OPTIONS,
  FOUNDATION_SOUNDS,
  SOUND_BANK_OPTION_KEYS,
  type SoundBank,
  type SoundBankOptionKey,
} from '@/presentation/options/presentation-options';
import { FOUNDATION_FILES, SOUND_BANKS, soundBanksOf } from '@/presentation/sound/sound-banks';
import { BANK_CUES, SOUND_CUES, type SoundCue } from '@/presentation/sound/sound-cues';

const BANKS: readonly SoundBank[] = ['classic', 'marimba', 'mix'];
/** Every cue of the banks with a sound; Select is silent. */
const AUDIBLE_CUES = BANK_CUES.filter((cue) => cue !== 'select');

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
  it('has an entry for every cue but Foundation in every bank', () => {
    for (const bank of BANKS) {
      for (const cue of BANK_CUES) {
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
  it('gives every cue with a sound the Mix by default, except Draw, which is Classic', () => {
    const banks = soundBanksOf(DEFAULT_PRESENTATION_OPTIONS);

    expect(AUDIBLE_CUES.filter((cue) => banks[cue] !== 'mix')).toEqual(['draw']);
    expect(banks.draw).toBe('classic');
  });

  it('gives Place its Kalimba version when chosen', () => {
    expect(soundBanksOf({ ...DEFAULT_PRESENTATION_OPTIONS, placeSound: 'kalimba' }).place).toBe(
      'kalimba',
    );
  });

  it('gives Foundation its own versions, Hop by default', () => {
    expect(soundBanksOf(DEFAULT_PRESENTATION_OPTIONS).foundation).toBe('hop');
    expect(
      soundBanksOf({ ...DEFAULT_PRESENTATION_OPTIONS, foundationSound: 'chord' }).foundation,
    ).toBe('chord');
  });

  it('takes each cue from its own option', () => {
    const allClassic = Object.fromEntries(
      SOUND_BANK_OPTION_KEYS.map((key) => [key, 'classic']),
    ) as Record<SoundBankOptionKey, SoundBank>;
    const switched = SOUND_BANK_OPTION_KEYS.map((key) => {
      const banks = soundBanksOf({
        ...DEFAULT_PRESENTATION_OPTIONS,
        ...allClassic,
        [key]: 'marimba',
      });
      return [key, SOUND_CUES.filter((cue) => banks[cue] === 'marimba')];
    });

    expect(switched).toEqual(
      SOUND_BANK_OPTION_KEYS.map((key) => {
        return [key, [key.slice(0, -'Sound'.length)]];
      }),
    );
  });
});

describe('FOUNDATION_FILES', () => {
  const source = readFileSync(root('src/presentation/sound/sound-banks.ts'), 'utf8');

  it.each(FOUNDATION_SOUNDS)('%s is required, has its MIDI source and lasts at least 1 s', (id) => {
    const constant = `FOUNDATION_${id.toUpperCase()}`;

    expect(FOUNDATION_FILES[id]).toBeDefined();
    expect(source).toContain(
      `const ${constant}: AudioSource = require('../../../assets/sounds/mix/foundation-${id}.m4a');`,
    );
    expect(source).toContain(`  ${id}: ${constant},`);
    expect(existsSync(root('sound-sources/mix', `foundation-${id}.mid`))).toBe(true);
    expect(secondsOf(root('assets/sounds/mix', `foundation-${id}.m4a`))).toBeGreaterThanOrEqual(1);
  });
});

describe('the Classic version of Draw', () => {
  it('is the recording with the finish of the Mix, and lasts at least 1 s', () => {
    const source = readFileSync(root('src/presentation/sound/sound-banks.ts'), 'utf8');

    expect(source).toContain(
      "const DRAW_CLASSIC: AudioSource = require('../../../assets/sounds/mix/draw-classic.m4a');",
    );
    expect(source).toContain('    draw: DRAW_CLASSIC,');
    expect(secondsOf(root('assets/sounds/mix/draw-classic.m4a'))).toBeGreaterThanOrEqual(1);
  });
});

describe('the Kalimba version of Place', () => {
  it('is required, has its MIDI source and lasts at least 1 s', () => {
    expect(readFileSync(root('src/presentation/sound/sound-banks.ts'), 'utf8')).toContain(
      "export const PLACE_KALIMBA_FILE: AudioSource = require('../../../assets/sounds/mix/place-kalimba.m4a');",
    );
    expect(existsSync(root('sound-sources/mix/place-kalimba.mid'))).toBe(true);
    expect(secondsOf(root('assets/sounds/mix/place-kalimba.m4a'))).toBeGreaterThanOrEqual(1);
  });
});

// Jest gives every `.m4a` import the same value, so the files are checked on disk.
describe.each(['marimba', 'mix'] as const)('the %s files', (bank) => {
  const source = readFileSync(root('src/presentation/sound/sound-banks.ts'), 'utf8');

  it.each(AUDIBLE_CUES)('%s is required, has its MIDI source and lasts at least 1 s', (cue) => {
    const name = fileName(cue);
    const constant = `${bank.toUpperCase()}_${name.toUpperCase().replace(/-/g, '_')}`;
    const sound = root('assets/sounds', bank, `${name}.m4a`);

    expect(source).toContain(
      `const ${constant}: AudioSource = require('../../../assets/sounds/${bank}/${name}.m4a');`,
    );
    expect(source).toContain(`  ${cue}: ${constant},`);
    expect(existsSync(root('sound-sources', bank, `${name}.mid`))).toBe(true);
    expect(secondsOf(sound)).toBeGreaterThanOrEqual(1);
  });
});
