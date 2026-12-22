import {
  CHOICE_OPTIONS,
  isChoiceOption,
  NUMERIC_OPTION_RANGES,
  SOUND_OPTION_KEYS,
  type AppOptionKey,
  type AppOptions,
  type NumericOptionKey,
} from '@/application/options/app-options';
import { type PlayerSettings } from '@/application/player-settings/player-settings';
import { banksFor } from '@/application/player-settings/word-banks';
import { LANGUAGES } from '@/domain/generation/word-bank';
import type { Strings } from '../i18n/types';

export type OptionRow = {
  readonly key: AppOptionKey;
  readonly label: string;
  /** The value with its unit, such as "3.0 s", or the choice's name. */
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
};

export type OptionSectionId = keyof Strings['advancedSettings']['sections'];

export type OptionSection = {
  readonly id: OptionSectionId;
  readonly title: string;
  /** True for the sound menu: a step plays the chosen sound (`docs/game-rules.md` §12.4). */
  readonly previewsSound: boolean;
  readonly rows: readonly OptionRow[];
};

export type OptionsViewModel = {
  readonly sections: readonly OptionSection[];
};

/** The sections and their options, in the order the screen lists them. */
export const OPTION_SECTIONS: readonly {
  readonly id: OptionSectionId;
  readonly keys: readonly AppOptionKey[];
}[] = [
  {
    id: 'generation',
    keys: [
      'quickPlayTimeLimitMs',
      'customTimeLimitMs',
      'seedsPerRequest',
      'candidateLimit',
      'branchLimit',
      'unsolvedRank',
    ],
  },
  {
    id: 'gameplay',
    keys: ['associationCost', 'undoMode', 'undoDepth'],
  },
  {
    id: 'drag',
    keys: [
      'dragMinDistance',
      'dragSnapBackMs',
      'dragGhostScale',
      'dragThrowSpeed',
      'dragThrowAngle',
      'dragNearMiss',
      'dragThrowFlightMs',
      'dragTiltDegrees',
    ],
  },
  { id: 'motion', keys: ['joinAnimation', 'completeAnimation'] },
  { id: 'board', keys: ['boardStyle'] },
  { id: 'sound', keys: SOUND_OPTION_KEYS },
];

/** The unit each number is written in. */
const UNIT_OF: Record<NumericOptionKey, keyof Strings['advancedSettings']['value']> = {
  quickPlayTimeLimitMs: 'secondsTenths',
  customTimeLimitMs: 'seconds',
  seedsPerRequest: 'seeds',
  candidateLimit: 'levels',
  branchLimit: 'branches',
  undoDepth: 'moves',
  dragMinDistance: 'points',
  dragSnapBackMs: 'milliseconds',
  dragGhostScale: 'scale',
  dragThrowSpeed: 'pointsPerSecond',
  dragThrowAngle: 'degrees',
  dragNearMiss: 'cardWidths',
  dragThrowFlightMs: 'milliseconds',
  dragTiltDegrees: 'degrees',
};

function rowOf(options: AppOptions, key: AppOptionKey, strings: Strings): OptionRow {
  const text = strings.advancedSettings;
  const label = text.labels[key];
  if (isChoiceOption(key)) {
    const choices: readonly string[] = CHOICE_OPTIONS[key];
    const index = choices.indexOf(options[key]);
    const choiceText: Readonly<Record<string, string>> = text.choices[key];
    return {
      key,
      label,
      valueText: choiceText[options[key]],
      canDecrement: index > 0,
      canIncrement: index < choices.length - 1,
    };
  }
  const { min, max } = NUMERIC_OPTION_RANGES[key];
  const current = options[key];
  return {
    key,
    label,
    valueText: text.value[UNIT_OF[key]](current),
    canDecrement: current > min,
    canIncrement: current < max,
  };
}

/** The rows the Advanced settings screen shows, grouped in sections. */
export function selectOptionsViewModel(options: AppOptions, strings: Strings): OptionsViewModel {
  return {
    sections: OPTION_SECTIONS.map(({ id, keys }) => ({
      id,
      title: strings.advancedSettings.sections[id],
      previewsSound: id === 'sound',
      rows: keys.map((key) => rowOf(options, key, strings)),
    })),
  };
}

/** A player-setting row of the Settings screen (Sound, Language, ...): outside the advanced settings. */
export type PlayerSettingRow = {
  readonly label: string;
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
};

/** Drag help is On or Off: − turns it Off, + turns it On. */
export function selectDragHelpRow(settings: PlayerSettings, strings: Strings): PlayerSettingRow {
  const { dragHelp } = strings.settings;
  return {
    label: dragHelp.label,
    valueText: settings.dragHelpEnabled ? dragHelp.on : dragHelp.off,
    canDecrement: settings.dragHelpEnabled,
    canIncrement: !settings.dragHelpEnabled,
  };
}

/** Sound is On or Off: − turns it Off, + turns it On. */
export function selectSoundRow(settings: PlayerSettings, strings: Strings): PlayerSettingRow {
  const { sound } = strings.settings;
  return {
    label: sound.label,
    valueText: settings.soundEnabled ? sound.on : sound.off,
    canDecrement: settings.soundEnabled,
    canIncrement: !settings.soundEnabled,
  };
}

/**
 * The Language row of the Settings screen (`docs/game-rules.md` §12.7): each language is named in
 * its own language.
 */
export function selectLanguageRow(settings: PlayerSettings, strings: Strings): PlayerSettingRow {
  const { language } = strings.settings;
  const index = LANGUAGES.indexOf(settings.language);
  return {
    label: language.label,
    valueText: language.choices[settings.language],
    canDecrement: index > 0,
    canIncrement: index < LANGUAGES.length - 1,
  };
}

/**
 * The Word bank row of the Settings screen (`docs/game-rules.md` §12.7): the banks of the chosen
 * language only, so a language with one bank has both steppers disabled.
 */
export function selectWordBankRow(settings: PlayerSettings, strings: Strings): PlayerSettingRow {
  const { wordBank } = strings.settings;
  const banks = banksFor(settings.language);
  const index = banks.indexOf(settings.wordBank);
  return {
    label: wordBank.label,
    valueText: wordBank.choices[settings.wordBank],
    canDecrement: index > 0,
    canIncrement: index < banks.length - 1,
  };
}
