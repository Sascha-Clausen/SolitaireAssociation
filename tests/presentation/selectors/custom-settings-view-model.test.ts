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

  it('lists the settings a player can picture first, then the finishing touches', () => {
    expect(listOf(en)).toEqual([
      {
        id: 'main',
        title: null,
        rows: [
          ['foundationSlots', 'Foundation slots', '3 slots'],
          ['columns', 'Tableau columns', '5 columns'],
          ['firstColumnFaceDown', 'Face-down cards, first column', '2 cards'],
          ['drawPileMin', 'Minimum draw pile', '50 cards'],
          ['recycles', 'Recycles', '1 recycle'],
          ['slack', 'Spare moves', '35%'],
          ['locks', 'Locks', '0 locks'],
          ['maxKeysPerLock', 'Most keys per lock', '2 keys'],
        ],
      },
      {
        id: 'finishing',
        title: 'Finishing touches',
        rows: [
          ['mixing', 'Category mixing', '55%'],
          ['mixingTolerance', 'Mixing tolerance', '±15%'],
          ['minSolutionLength', 'Minimum solution length', '0 moves'],
          ['drawChance', 'Draw chance', '40%'],
        ],
      },
    ]);
  });

  it('writes the titles, labels and values in the language of the strings', () => {
    expect(listOf(de)).toEqual([
      {
        id: 'main',
        title: null,
        rows: [
          ['foundationSlots', 'Zielfelder', '3 Felder'],
          ['columns', 'Spalten', '5 Spalten'],
          ['firstColumnFaceDown', 'Verdeckte Karten, erste Spalte', '2 Karten'],
          ['drawPileMin', 'Nachziehstapel, mindestens', '50 Karten'],
          ['recycles', 'Ablagestapel aufnehmen', '1 Mal'],
          ['slack', 'Zugreserve', '35 %'],
          ['locks', 'Schlösser', '0 Schlösser'],
          ['maxKeysPerLock', 'Schlüssel pro Schloss, höchstens', '2 Schlüssel'],
        ],
      },
      {
        id: 'finishing',
        title: 'Feinschliff',
        rows: [
          ['mixing', 'Mischung der Kategorien', '55 %'],
          ['mixingTolerance', 'Toleranz der Mischung', '±15 %'],
          ['minSolutionLength', 'Mindestlänge der Lösung', '0 Züge'],
          ['drawChance', 'Ziehchance', '40 %'],
        ],
      },
    ]);
  });

  it('holds every setting exactly once', () => {
    const keys = sectionsOf(en).flatMap((section) => section.rows.map((row) => row.key));

    expect([...keys].sort()).toEqual([...KEYS].sort());
  });

  it.each([en, de])('explains only the finishing touches, one line per row', (strings) => {
    const [main, finishing] = sectionsOf(strings);

    expect(main?.rows.every((row) => row.help === null)).toBe(true);
    const help = finishing?.rows.map((row) => row.help) ?? [];
    expect(help).toEqual([
      strings.custom.help.mixing,
      strings.custom.help.mixingTolerance,
      strings.custom.help.minSolutionLength,
      strings.custom.help.drawChance,
    ]);
    expect(new Set(help).size).toBe(4);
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
      'No level was found with these settings within 5 seconds. Most common problem: Category mixing.',
    );
    expect(describeCustomGenerationError(error, de)).toBe(
      'Mit diesen Einstellungen wurde innerhalb von 5 Sekunden kein Level gefunden. Häufigstes Problem: Mischung der Kategorien.',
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
