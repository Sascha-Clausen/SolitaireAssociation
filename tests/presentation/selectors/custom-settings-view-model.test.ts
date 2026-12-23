import fc from 'fast-check';
import { CustomGenerationTimedOutError } from '@/application/errors';
import {
  CUSTOM_SETTING_RANGES,
  DEFAULT_CUSTOM_SETTINGS,
  isValidCustomSettings,
  type CustomSettingKey,
  type CustomSettings,
} from '@/domain/generation/custom-settings';
import {
  describeCustomGenerationError,
  selectCustomSettingsViewModel,
  stepCustomSetting,
  type CustomSettingRow,
} from '@/presentation/selectors/custom-settings-view-model';
import { de } from '@/presentation/i18n/strings-de';
import type { Strings } from '@/presentation/i18n/types';
import { en } from '@/presentation/i18n/strings-en';

const KEYS = Object.keys(CUSTOM_SETTING_RANGES) as CustomSettingKey[];

function rowOf(settings: CustomSettings, key: CustomSettingKey): CustomSettingRow {
  const row = selectCustomSettingsViewModel(settings, { inProgressName: null }, en)
    .sections.flatMap((section) => section.rows)
    .find((candidate) => candidate.key === key);
  if (!row) {
    throw new Error(`No row for ${key}`);
  }
  return row;
}

describe('selectCustomSettingsViewModel', () => {
  const sectionsOf = (strings: Strings) =>
    selectCustomSettingsViewModel(DEFAULT_CUSTOM_SETTINGS, { inProgressName: null }, strings)
      .sections;

  const listOf = (strings: Strings) =>
    sectionsOf(strings).map((section) => ({
      id: section.id,
      title: section.title,
      rows: section.rows.map((row) => [row.key, row.label, row.valueText]),
    }));

  it('lists the settings in two titled sections', () => {
    expect(listOf(en)).toEqual([
      {
        id: 'main',
        title: 'Your level',
        rows: [
          ['foundationSlots', 'Category slots', '3 slots'],
          ['columns', 'Columns', '5 columns'],
          ['drawPileMin', 'Draw pile, at least', '50 cards'],
          ['minSolutionLength', 'Moves to solve, at least', '0 moves'],
          ['slack', 'Spare moves', '35%'],
          ['mixing', 'Mixing', '55%'],
          ['locks', 'Locks', '0 locks'],
          ['maxKeysPerLock', 'Keys per lock, at most', '2 keys'],
          ['drawChance', 'Draw and place in turn', '40%'],
        ],
      },
      {
        id: 'finishing',
        title: 'Finishing touches',
        rows: [
          ['firstColumnFaceDown', 'Face-down cards, first column', '2 cards'],
          ['recycles', 'Pile pick-ups', '1 time'],
          ['mixingTolerance', 'Mixing may differ by', '±15%'],
        ],
      },
    ]);
  });

  it('writes the titles, labels and values in the language of the strings', () => {
    expect(listOf(de)).toEqual([
      {
        id: 'main',
        title: 'Dein Level',
        rows: [
          ['foundationSlots', 'Felder für Kategorien', '3 Felder'],
          ['columns', 'Spalten', '5 Spalten'],
          ['drawPileMin', 'Nachziehstapel, mindestens', '50 Karten'],
          ['minSolutionLength', 'Züge bis zur Lösung, mindestens', '0 Züge'],
          ['slack', 'Reservezüge', '35 %'],
          ['mixing', 'Durchmischung', '55 %'],
          ['locks', 'Schlösser', '0 Schlösser'],
          ['maxKeysPerLock', 'Schlüssel pro Schloss, höchstens', '2 Schlüssel'],
          ['drawChance', 'Ziehen und Legen im Wechsel', '40 %'],
        ],
      },
      {
        id: 'finishing',
        title: 'Feinschliff',
        rows: [
          ['firstColumnFaceDown', 'Verdeckte Karten, erste Spalte', '2 Karten'],
          ['recycles', 'Stapel wieder aufnehmen', '1 Mal'],
          ['mixingTolerance', 'Durchmischung darf abweichen um', '±15 %'],
        ],
      },
    ]);
  });

  it('holds every setting exactly once', () => {
    const keys = sectionsOf(en).flatMap((section) => section.rows.map((row) => row.key));

    expect([...keys].sort()).toEqual([...KEYS].sort());
  });

  it.each([en, de])('explains every setting', (strings) => {
    const rows = sectionsOf(strings).flatMap((section) => section.rows);

    for (const row of rows) {
      expect(row.help).toBe(strings.custom.help[row.key]);
    }
    expect(new Set(rows.map((row) => row.help)).size).toBe(KEYS.length);
  });

  it('folds only the finishing touches', () => {
    expect(sectionsOf(en).map((section) => [section.id, section.foldable])).toEqual([
      ['main', false],
      ['finishing', true],
    ]);
  });

  it('says which section holds a setting that left its starting value', () => {
    const changedIn = (key: CustomSettingKey) =>
      selectCustomSettingsViewModel(
        stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, key, 1),
        { inProgressName: null },
        en,
      ).sections.map((section) => section.changed);

    expect(sectionsOf(en).map((section) => section.changed)).toEqual([false, false]);
    expect(changedIn('columns')).toEqual([true, false]);
    expect(changedIn('recycles')).toEqual([false, true]);
  });

  it('offers keys per lock only when there are locks, and keeps its value', () => {
    const withLocks = { ...DEFAULT_CUSTOM_SETTINGS, locks: 1, maxKeysPerLock: 3 };

    expect(rowOf(withLocks, 'maxKeysPerLock')).toMatchObject({ available: true, value: 3 });
    expect(rowOf({ ...withLocks, locks: 0 }, 'maxKeysPerLock')).toMatchObject({
      available: false,
      value: 3,
    });
    expect(rowOf({ ...withLocks, locks: 0 }, 'locks').available).toBe(true);
  });

  it('offers a reset only once a setting has left its starting value', () => {
    const canReset = (settings: CustomSettings) =>
      selectCustomSettingsViewModel(settings, { inProgressName: null }, en).canReset;

    expect(canReset(DEFAULT_CUSTOM_SETTINGS)).toBe(false);
    for (const key of KEYS) {
      expect(canReset(stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, key, 1))).toBe(true);
    }
  });

  it('gives each row its value and its range', () => {
    expect(rowOf(DEFAULT_CUSTOM_SETTINGS, 'drawPileMin')).toMatchObject({
      value: 50,
      min: 5,
      max: 120,
    });
  });

  it('says which way each stepper can still move at its range ends', () => {
    const atMin = { ...DEFAULT_CUSTOM_SETTINGS, foundationSlots: 1 };
    const atMax = { ...DEFAULT_CUSTOM_SETTINGS, columns: 8 };

    expect(rowOf(atMin, 'foundationSlots')).toMatchObject({
      canDecrement: false,
      canIncrement: true,
    });
    expect(rowOf(atMax, 'columns')).toMatchObject({ canDecrement: true, canIncrement: false });
    expect(rowOf(DEFAULT_CUSTOM_SETTINGS, 'columns')).toMatchObject({
      canDecrement: true,
      canIncrement: true,
    });
  });

  it('carries the name of the game in progress, for the replace dialog', () => {
    expect(
      selectCustomSettingsViewModel(DEFAULT_CUSTOM_SETTINGS, { inProgressName: 'Custom' }, en)
        .inProgressName,
    ).toBe('Custom');
    expect(
      selectCustomSettingsViewModel(DEFAULT_CUSTOM_SETTINGS, { inProgressName: null }, en)
        .inProgressName,
    ).toBeNull();
  });
});

describe('describeCustomGenerationError', () => {
  it('names the most-missed check when the search times out', () => {
    const error = new CustomGenerationTimedOutError(200, { check: 'mixing', missed: 180 }, 5000);

    expect(describeCustomGenerationError(error, en)).toBe(
      'No level was found with these settings within 5 seconds. Most common problem: Mixing.',
    );
    expect(describeCustomGenerationError(error, de)).toBe(
      'Mit diesen Einstellungen wurde innerhalb von 5 Sekunden kein Level gefunden. Häufigstes Problem: Durchmischung.',
    );
  });

  it('words a timeout with no missed check without naming one', () => {
    expect(
      describeCustomGenerationError(new CustomGenerationTimedOutError(0, null, 5000), en),
    ).toBe('No level was found with these settings within 5 seconds.');
  });

  it('names the time limit the search ran with', () => {
    expect(
      describeCustomGenerationError(new CustomGenerationTimedOutError(0, null, 12000), en),
    ).toBe('No level was found with these settings within 12 seconds.');
  });

  it('words any other failure generally, never with its own message', () => {
    expect(describeCustomGenerationError(new Error('Could not read the word bank.'), en)).toBe(
      en.errors.unexpected,
    );
    expect(describeCustomGenerationError('plain text', de)).toBe(de.errors.unexpected);
  });
});

describe('stepCustomSetting', () => {
  it('moves a setting by its step', () => {
    expect(stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, 'drawPileMin', 1).drawPileMin).toBe(55);
    expect(stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, 'drawPileMin', -1).drawPileMin).toBe(45);
    expect(stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, 'columns', 1).columns).toBe(6);
  });

  it('changes only the setting it was asked to step', () => {
    expect(stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, 'mixing', 1)).toEqual({
      ...DEFAULT_CUSTOM_SETTINGS,
      mixing: 60,
    });
  });

  it('stops at the ends of the range', () => {
    expect(
      stepCustomSetting({ ...DEFAULT_CUSTOM_SETTINGS, foundationSlots: 6 }, 'foundationSlots', 1)
        .foundationSlots,
    ).toBe(6);
    expect(
      stepCustomSetting({ ...DEFAULT_CUSTOM_SETTINGS, foundationSlots: 1 }, 'foundationSlots', -1)
        .foundationSlots,
    ).toBe(1);
    expect(
      stepCustomSetting({ ...DEFAULT_CUSTOM_SETTINGS, recycles: 4 }, 'recycles', 1).recycles,
    ).toBe(4);
    const atDrawMin = { ...DEFAULT_CUSTOM_SETTINGS, drawPileMin: 5 };
    expect(stepCustomSetting(atDrawMin, 'drawPileMin', -1).drawPileMin).toBe(5);
    expect(rowOf(atDrawMin, 'drawPileMin')).toMatchObject({
      canDecrement: false,
      canIncrement: true,
    });
  });

  it('does not change the settings it was given', () => {
    const before = { ...DEFAULT_CUSTOM_SETTINGS };

    stepCustomSetting(DEFAULT_CUSTOM_SETTINGS, 'slack', 1);

    expect(DEFAULT_CUSTOM_SETTINGS).toEqual(before);
  });

  it('keeps every value valid over any run of steps', () => {
    const step = fc.record({
      key: fc.constantFrom(...KEYS),
      direction: fc.constantFrom(1 as const, -1 as const),
    });

    fc.assert(
      fc.property(fc.array(step, { maxLength: 80 }), (steps) => {
        const end = steps.reduce(
          (settings, { key, direction }) => stepCustomSetting(settings, key, direction),
          DEFAULT_CUSTOM_SETTINGS,
        );

        expect(isValidCustomSettings(end)).toBe(true);
      }),
    );
  });
});
