import fc from 'fast-check';
import {
  CHOICE_OPTIONS,
  DEFAULT_APP_OPTIONS,
  NUMERIC_OPTION_RANGES,
  readAppOptions,
  SOUND_OPTION_KEYS,
  stepAppOption,
  type AppOptions,
  type NumericOptionKey,
} from '@/application/options/app-options';

const NUMERIC_KEYS = Object.keys(NUMERIC_OPTION_RANGES) as NumericOptionKey[];

function isWithinRange(options: AppOptions): boolean {
  return (
    NUMERIC_KEYS.every((key) => {
      const { min, max } = NUMERIC_OPTION_RANGES[key];
      return options[key] >= min && options[key] <= max;
    }) &&
    CHOICE_OPTIONS.unsolvedRank.includes(options.unsolvedRank) &&
    CHOICE_OPTIONS.undoMode.includes(options.undoMode) &&
    CHOICE_OPTIONS.associationCost.includes(options.associationCost) &&
    CHOICE_OPTIONS.joinAnimation.includes(options.joinAnimation) &&
    CHOICE_OPTIONS.boardStyle.includes(options.boardStyle) &&
    CHOICE_OPTIONS.hapticStrength.includes(options.hapticStrength) &&
    SOUND_OPTION_KEYS.every((key) => CHOICE_OPTIONS[key].includes(options[key]))
  );
}

const CLASSIC_SOUNDS = {
  soundTap: 'classic',
  soundDraw: 'classic',
  soundPlace: 'classic',
  soundUndo: 'classic',
  soundThud: 'classic',
  soundRecycle: 'classic',
  soundSendBack: 'classic',
  soundRestart: 'classic',
  soundDeal: 'classic',
  soundError: 'classic',
  soundUnlock: 'classic',
  soundGrant: 'classic',
  soundCategory: 'classic',
  soundWin: 'classic',
  soundLose: 'classic',
} as const;

describe('app options', () => {
  it('defaults to the values the app shipped with', () => {
    expect(DEFAULT_APP_OPTIONS).toEqual({
      quickPlayTimeLimitMs: 3000,
      customTimeLimitMs: 5000,
      seedsPerRequest: 50,
      candidateLimit: 10,
      branchLimit: 10,
      unsolvedRank: 'last',
      associationCost: 'charge',
      undoMode: 'charge',
      undoDepth: 50,
      dragMinDistance: 7,
      dragSnapBackMs: 180,
      dragGhostScale: 1.05,
      dragThrowSpeed: 900,
      dragThrowAngle: 30,
      dragNearMiss: 1,
      dragThrowFlightMs: 260,
      dragTiltDegrees: 10,
      dragRunSpacing: 0.25,
      joinAnimation: 'dip',
      completeAnimation: 'dip',
      boardStyle: 'classic',
      hapticStrength: 'light',
      ...CLASSIC_SOUNDS,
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
        unsolvedRank: 'first',
        associationCost: 'free',
        undoMode: 'refund',
        undoDepth: 5,
        dragMinDistance: 0,
        dragSnapBackMs: 600,
        dragGhostScale: 1.3,
        dragThrowSpeed: 1500,
        dragThrowAngle: 45,
        dragNearMiss: 1.5,
        dragThrowFlightMs: 300,
        dragTiltDegrees: 5,
        dragRunSpacing: 0.5,
        joinAnimation: 'glow',
        completeAnimation: 'glow',
        boardStyle: '3d',
        hapticStrength: 'strong',
        ...CLASSIC_SOUNDS,
        soundPlace: 'marimba',
        soundLose: 'marimba',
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
          boardStyle: 'auto',
          hapticStrength: 'max',
          soundTap: 'kalimba',
          soundDraw: true,
          soundWin: 'marimba',
          unsolvedRank: 'first',
          wordBank: 'german',
          extra: true,
        }),
      ).toEqual({
        ...DEFAULT_APP_OPTIONS,
        candidateLimit: 4,
        unsolvedRank: 'first',
        soundWin: 'marimba',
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
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'unsolvedRank', 1).unsolvedRank).toBe('last');
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'unsolvedRank', -1).unsolvedRank).toBe('first');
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
      const board3d = stepAppOption(DEFAULT_APP_OPTIONS, 'boardStyle', 1);
      expect(board3d.boardStyle).toBe('3d');
      expect(stepAppOption(board3d, 'boardStyle', 1).boardStyle).toBe('3d');
      expect(stepAppOption(board3d, 'boardStyle', -1).boardStyle).toBe('classic');
      expect(stepAppOption(DEFAULT_APP_OPTIONS, 'boardStyle', -1).boardStyle).toBe('classic');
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

    it('switches one sound between Classic and Marimba and leaves the others', () => {
      for (const key of SOUND_OPTION_KEYS) {
        const marimba = stepAppOption(DEFAULT_APP_OPTIONS, key, 1);
        expect(marimba).toEqual({ ...DEFAULT_APP_OPTIONS, [key]: 'marimba' });
        expect(stepAppOption(marimba, key, 1)).toEqual(marimba);
        expect(stepAppOption(marimba, key, -1)).toEqual(DEFAULT_APP_OPTIONS);
      }
    });

    it('leaves the input unchanged', () => {
      const before = { ...DEFAULT_APP_OPTIONS };
      stepAppOption(before, 'branchLimit', 1);
      expect(before).toEqual(DEFAULT_APP_OPTIONS);
    });
  });

  it('ignores a stored wordBank, which is a player setting now', () => {
    expect(readAppOptions({ wordBank: 'german' })).toEqual(DEFAULT_APP_OPTIONS);
    expect(DEFAULT_APP_OPTIONS).not.toHaveProperty('wordBank');
  });
});
