import {
  APP_OPTIONS,
  isChoiceKey,
  type AppOptionKey,
  type AppOptions,
  type NumericOptionKey,
} from '../options/app-options';
import { SOUND_OPTION_KEYS } from '../options/presentation-options';
import { type PlayerSettings } from '@/application/player-settings/player-settings';
import { banksFor, type WordBankId } from '@/application/player-settings/word-banks';
import { LANGUAGES, type Language } from '@/domain/generation/word-bank';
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
      'unsolvedRanking',
    ],
  },
  {
    id: 'gameplay',
    keys: ['associationCost', 'undoMode', 'undoDepth'],
  },
  { id: 'cards', keys: ['cardSplitScale'] },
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
      'dragThrowSpin',
      'dragLandingBounce',
      'dragRunSpacing',
    ],
  },
  { id: 'motion', keys: ['joinAnimation', 'completeAnimation'] },
  { id: 'haptics', keys: ['hapticStrength'] },
  { id: 'sound', keys: SOUND_OPTION_KEYS },
];

/** The unit each number is written in. */
export const UNIT_OF: Record<NumericOptionKey, keyof Strings['advancedSettings']['value']> = {
  quickPlayTimeLimitMs: 'secondsTenths',
  customTimeLimitMs: 'seconds',
  seedsPerRequest: 'seeds',
  candidateLimit: 'levels',
  branchLimit: 'branches',
  undoDepth: 'moves',
  cardSplitScale: 'scale',
  dragMinDistance: 'points',
  dragSnapBackMs: 'milliseconds',
  dragGhostScale: 'scale',
  dragThrowSpeed: 'pointsPerSecond',
  dragThrowAngle: 'degrees',
  dragNearMiss: 'cardWidths',
  dragThrowFlightMs: 'milliseconds',
  dragTiltDegrees: 'degrees',
  dragThrowSpin: 'degrees',
  dragLandingBounce: 'scale',
  dragRunSpacing: 'scale',
};

function rowOf(options: AppOptions, key: AppOptionKey, strings: Strings): OptionRow {
  const text = strings.advancedSettings;
  const label = text.labels[key];
  if (isChoiceKey(key)) {
    const choices: readonly string[] = APP_OPTIONS[key].choices;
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
  const { min, max } = APP_OPTIONS[key];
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

/** One button of a choice setting (Sound, Language, Word bank, Theme). */
export type SettingChoice<Id extends string = string> = {
  readonly id: Id;
  readonly name: string;
  readonly selected: boolean;
};

export type SoundChoiceId = 'on' | 'off';

/** An On/Off row of a player setting (Drag help), which is not an `AppOptions` value. */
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

/** Sound as two choices, On first (`docs/game-rules.md` §12.7). */
export function selectSoundChoices(
  settings: PlayerSettings,
  strings: Strings,
): readonly SettingChoice<SoundChoiceId>[] {
  const { sound } = strings.settings;
  return [
    { id: 'on', name: sound.on, selected: settings.soundEnabled },
    { id: 'off', name: sound.off, selected: !settings.soundEnabled },
  ];
}

/**
 * The languages of the Settings screen (`docs/game-rules.md` §12.7), each named in its own
 * language.
 */
export function selectLanguageChoices(
  settings: PlayerSettings,
  strings: Strings,
): readonly SettingChoice<Language>[] {
  const { choices } = strings.settings.language;
  return LANGUAGES.map((id) => ({ id, name: choices[id], selected: id === settings.language }));
}

/**
 * The word banks of the Advanced settings (`docs/game-rules.md` §12.4): the banks of the chosen
 * language only. A single bank is listed too, so the screen says which words the game uses.
 */
export function selectWordBankChoices(
  settings: PlayerSettings,
  strings: Strings,
  banks: readonly WordBankId[] = banksFor(settings.language),
): readonly SettingChoice<WordBankId>[] {
  const { choices } = strings.settings.wordBank;
  return banks.map((id) => ({ id, name: choices[id], selected: id === settings.wordBank }));
}
