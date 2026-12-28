import fc from 'fast-check';
import { isChoice } from '@/application/options/option-group';
import { CORE_OPTIONS } from '@/application/options/stored-options';
import {
  APP_OPTIONS,
  DEFAULT_APP_OPTIONS,
  readAppOptions,
  setAppOption,
  stepAppOption,
  type AppOptionKey,
  type AppOptions,
} from '@/presentation/options/app-options';
import {
  PRESENTATION_OPTIONS,
  SOUND_BANK_OPTION_KEYS,
} from '@/presentation/options/presentation-options';

function isWithinRange(options: AppOptions): boolean {
  return (Object.keys(APP_OPTIONS) as AppOptionKey[]).every((key) => {
    const option = APP_OPTIONS[key];
    const value = options[key];
    return isChoice(option)
      ? (option.choices as readonly unknown[]).includes(value)
      : typeof value === 'number' && value >= option.min && value <= option.max;
  });
}

const DEFAULT_SOUNDS = {
  tapSound: 'mix',
  drawSound: 'classic',
  placeSound: 'mix',
  foundationSound: 'hop',
  undoSound: 'mix',
  thudSound: 'mix',
  recycleSound: 'mix',
  sendBackSound: 'mix',
  restartSound: 'mix',
  dealSound: 'mix',
  errorSound: 'mix',
  unlockSound: 'mix',
  grantSound: 'mix',
  categorySound: 'mix',
  winSound: 'mix',
  loseSound: 'mix',
} as const;

describe('app options', () => {
  it('names each option in one group only, because the saved entry is flat', () => {
    const core = new Set(Object.keys(CORE_OPTIONS));

    expect(Object.keys(PRESENTATION_OPTIONS).filter((key) => core.has(key))).toEqual([]);
  });

  it('defaults to the values the app shipped with', () => {
    expect(DEFAULT_APP_OPTIONS).toEqual({
      quickPlayTimeLimitMs: 3000,
      customTimeLimitMs: 5000,
      seedsPerRequest: 50,
      candidateLimit: 10,
      branchLimit: 10,
      unsolvedRanking: 'preset',
      associationCost: 'charge',
      undoMode: 'charge',
      undoDepth: 50,
      cardSplitScale: 0.8,
      dragMinDistance: 7,
      dragSnapBackMs: 180,
      dragGhostScale: 1.05,
      dragThrowSpeed: 900,
      dragThrowAngle: 30,
      dragNearMiss: 1,
      dragThrowFlightMs: 260,
      dragTiltDegrees: 10,
      dragThrowSpin: 15,
      dragLandingBounce: 0.08,
      dragRunSpacing: 0.25,
      joinAnimation: 'dip',
      completeAnimation: 'dip',
      hapticStrength: 'light',
      ...DEFAULT_SOUNDS,
    });
    expect(isWithinRange(DEFAULT_APP_OPTIONS)).toBe(true);
  });

  describe('readAppOptions', () => {
    it.each([null, undefined, 'options', 42, []])('reads %p as all defaults', (raw) => {
      expect(readAppOptions(raw)).toEqual(DEFAULT_APP_OPTIONS);
    });

    it('keeps every valid field', () => {
      const stored: AppOptions = {
        quickPlayTimeLimitMs: 1500,
        customTimeLimitMs: 12000,
        seedsPerRequest: 100,
        candidateLimit: 3,
        branchLimit: 25,
        unsolvedRanking: 'first',
        associationCost: 'free',
        undoMode: 'refund',
        undoDepth: 5,
        cardSplitScale: 0.95,
        dragMinDistance: 0,
        dragSnapBackMs: 600,
        dragGhostScale: 1.3,
        dragThrowSpeed: 1500,
        dragThrowAngle: 45,
        dragNearMiss: 1.5,
        dragThrowFlightMs: 300,
        dragTiltDegrees: 5,
        dragThrowSpin: 30,
        dragLandingBounce: 0.2,
        dragRunSpacing: 0.5,
        joinAnimation: 'glow',
        completeAnimation: 'glow',
        hapticStrength: 'strong',
        ...DEFAULT_SOUNDS,
        placeSound: 'marimba',
        foundationSound: 'chord',
        loseSound: 'classic',
      };
      expect(readAppOptions(stored)).toEqual(stored);
    });

    it('gives an invalid field its default and keeps the others', () => {
      expect(
        readAppOptions({
          candidateLimit: 4,
          branchLimit: 0,
          seedsPerRequest: '50',
          dragGhostScale: Number.NaN,
          undoMode: 'free',
          associationCost: 'refund',
          joinAnimation: 'bounce',
          completeAnimation: 'burst',
          hapticStrength: 'max',
          tapSound: 'kalimba',
          foundationSound: 'mix',
          drawSound: true,
          winSound: 'classic',
          unsolvedRanking: 'first',
          wordBank: 'german',
          extra: true,
        }),
      ).toEqual({
        ...DEFAULT_APP_OPTIONS,
        candidateLimit: 4,
        unsolvedRanking: 'first',
        winSound: 'classic',
      });
    });

    it('always returns options within range', () => {
      fc.assert(
        fc.property(fc.anything(), fc.dictionary(fc.string(), fc.anything()), (raw, record) => {
          return isWithinRange(readAppOptions(raw)) && isWithinRange(readAppOptions(record));
        }),
      );
    });
  });

  describe('setAppOption', () => {
    it.each([
      ['dragThrowSpeed', 1234, 1200],
      ['dragThrowSpeed', 5000, 3000],
      ['dragThrowSpeed', 1, 200],
      ['dragGhostScale', 1.12345, 1.12],
      ['dragLandingBounce', 0.1000000001, 0.1],
      ['dragThrowFlightMs', 275, 280],
    ] as const)('snaps %s set to %d to %d', (key, value, expected) => {
      expect(setAppOption(DEFAULT_APP_OPTIONS, key, value)[key]).toBe(expected);
    });

    it('keeps every other option', () => {
      const changed = setAppOption(DEFAULT_APP_OPTIONS, 'dragThrowSpin', 30);

      expect(changed).toEqual({ ...DEFAULT_APP_OPTIONS, dragThrowSpin: 30 });
    });
  });

  describe('stepAppOption', () => {
    it('moves a number by its step', () => {
      expect(
        stepAppOption(DEFAULT_APP_OPTIONS, 'quickPlayTimeLimitMs', 1).quickPlayTimeLimitMs,
      ).toBe(3500);
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'dragSnapBackMs', -1).dragSnapBackMs).toBe(160);
    });

    it('keeps decimal steps exact', () => {
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'dragGhostScale', 1).dragGhostScale).toBe(1.06);
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'dragGhostScale', -1).dragGhostScale).toBe(1.04);
    });

    it('steps the word-break limit by 5% between 70% and 100%', () => {
      const walk: number[] = [];
      let options: AppOptions = { ...DEFAULT_APP_OPTIONS, cardSplitScale: 0.7 };
      for (let step = 0; step < 8; step += 1) {
        walk.push(options.cardSplitScale);
        options = stepAppOption(options, 'cardSplitScale', 1);
      }
      expect(walk).toEqual([0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1, 1]);
    });

    it('stops at the ends of a range', () => {
      const atMin = { ...DEFAULT_APP_OPTIONS, candidateLimit: 1 };
      const atMax = { ...DEFAULT_APP_OPTIONS, candidateLimit: 30 };
      expect(stepAppOption(atMin, 'candidateLimit', -1).candidateLimit).toBe(1);
      expect(stepAppOption(atMax, 'candidateLimit', 1).candidateLimit).toBe(30);
    });

    it('walks a choice through its list and stops at the ends', () => {
      const refund = stepAppOption(DEFAULT_APP_OPTIONS, 'undoMode', 1);
      expect(refund.undoMode).toBe('refund');
      expect(stepAppOption(refund, 'undoMode', 1).undoMode).toBe('refund');
      expect(stepAppOption(refund, 'undoMode', -1).undoMode).toBe('charge');
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'unsolvedRanking', 1).unsolvedRanking).toBe(
        'first',
      );
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'unsolvedRanking', -1).unsolvedRanking).toBe(
        'preset',
      );
      const free = stepAppOption(DEFAULT_APP_OPTIONS, 'associationCost', 1);
      expect(free.associationCost).toBe('free');
      expect(stepAppOption(free, 'associationCost', -1).associationCost).toBe('charge');
      const glow = stepAppOption(DEFAULT_APP_OPTIONS, 'joinAnimation', 1);
      expect(glow.joinAnimation).toBe('glow');
      expect(stepAppOption(glow, 'joinAnimation', 1).joinAnimation).toBe('glow');
      expect(stepAppOption(glow, 'joinAnimation', -1).joinAnimation).toBe('dip');
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'joinAnimation', -1).joinAnimation).toBe('dip');
      const completeGlow = stepAppOption(DEFAULT_APP_OPTIONS, 'completeAnimation', 1);
      expect(completeGlow.completeAnimation).toBe('glow');
      expect(completeGlow.joinAnimation).toBe('dip');
      expect(stepAppOption(completeGlow, 'completeAnimation', -1).completeAnimation).toBe('dip');
    });

    it('walks the vibration strength from off to strong and stops at both ends', () => {
      const walk: string[] = [];
      let options = stepAppOption(DEFAULT_APP_OPTIONS, 'hapticStrength', -1);
      for (let step = 0; step < 4; step += 1) {
        walk.push(options.hapticStrength);
        options = stepAppOption(options, 'hapticStrength', 1);
      }
      expect(walk).toEqual(['off', 'light', 'medium', 'strong']);
      expect(options.hapticStrength).toBe('strong');
      const off: AppOptions = { ...DEFAULT_APP_OPTIONS, hapticStrength: 'off' };
      expect(stepAppOption(off, 'hapticStrength', -1).hapticStrength).toBe('off');
    });

    it('walks one sound through Mix, Marimba and Classic, and leaves the others', () => {
      for (const key of SOUND_BANK_OPTION_KEYS) {
        const mix: AppOptions = { ...DEFAULT_APP_OPTIONS, [key]: 'mix' };
        const marimba = stepAppOption(mix, key, -1);
        expect(marimba).toEqual({ ...DEFAULT_APP_OPTIONS, [key]: 'marimba' });
        const classic = stepAppOption(marimba, key, -1);
        expect(classic).toEqual({ ...DEFAULT_APP_OPTIONS, [key]: 'classic' });
        expect(stepAppOption(classic, key, -1)).toEqual(classic);
        // Only Place has a version after the Mix.
        const last = key === 'placeSound' ? { ...mix, [key]: 'kalimba' } : mix;
        expect(stepAppOption(mix, key, 1)).toEqual(last);
      }
    });

    it('leaves the input unchanged', () => {
      const before = { ...DEFAULT_APP_OPTIONS };
      stepAppOption(before, 'branchLimit', 1);
      expect(before).toEqual(DEFAULT_APP_OPTIONS);
    });
  });

  it('starts every sound on its default when the saved choices are from before the Mix', () => {
    expect(readAppOptions({ soundTap: 'classic', soundWin: 'marimba' })).toEqual(
      DEFAULT_APP_OPTIONS,
    );
  });

  it('drops a stored boardStyle and keeps the other fields', () => {
    const stored = { ...DEFAULT_APP_OPTIONS, undoMode: 'refund', dragMinDistance: 15 };

    expect(readAppOptions({ ...stored, boardStyle: '3d' })).toEqual(stored);
  });

  it('ignores a stored wordBank, which is a player setting now', () => {
    expect(readAppOptions({ wordBank: 'german' })).toEqual(DEFAULT_APP_OPTIONS);
    expect(DEFAULT_APP_OPTIONS).not.toHaveProperty('wordBank');
  });
});
