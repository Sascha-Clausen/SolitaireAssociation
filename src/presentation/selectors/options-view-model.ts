import {
  CHOICE_OPTIONS,
  isChoiceOption,
  NUMERIC_OPTION_RANGES,
  type AppOptionKey,
  type AppOptions,
  type NumericOptionKey,
} from '@/application/options/app-options';
import { WORD_BANK_LANGUAGES } from '@/domain/generation/word-bank';
import { BOARD_STYLES, type PlayerSettings } from '@/application/player-settings/player-settings';
import { strings } from '../strings';

export type OptionRow = {
  readonly key: AppOptionKey;
  readonly label: string;
  /** The value with its unit, such as "3.0 s", or the choice's name. */
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
};

export type OptionSection = {
  readonly title: string;
  readonly rows: readonly OptionRow[];
};

export type OptionsViewModel = {
  readonly sections: readonly OptionSection[];
};

/** The sections and their options, in the order the screen lists them. */
export const OPTION_SECTIONS: readonly {
  readonly title: string;
  readonly keys: readonly AppOptionKey[];
}[] = [
  {
    title: strings.options.sections.generation,
    keys: [
      'quickPlayTimeLimitMs',
      'customTimeLimitMs',
      'seedsPerRequest',
      'candidateLimit',
      'branchLimit',
      'unsolvedRank',
    ],
  },
  { title: strings.options.sections.gameplay, keys: ['associationCost', 'undoMode', 'undoDepth'] },
  {
    title: strings.options.sections.drag,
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
  { title: strings.options.sections.motion, keys: ['joinAnimation', 'completeAnimation'] },
];

const { value } = strings.options;

const numericText: Record<NumericOptionKey, (v: number) => string> = {
  quickPlayTimeLimitMs: value.secondsTenths,
  customTimeLimitMs: value.seconds,
  seedsPerRequest: value.seeds,
  candidateLimit: value.levels,
  branchLimit: value.branches,
  undoDepth: value.moves,
  dragMinDistance: value.points,
  dragSnapBackMs: value.milliseconds,
  dragGhostScale: value.scale,
  dragThrowSpeed: value.pointsPerSecond,
  dragThrowAngle: value.degrees,
  dragNearMiss: value.cardWidths,
  dragThrowFlightMs: value.milliseconds,
  dragTiltDegrees: value.degrees,
};

function rowOf(options: AppOptions, key: AppOptionKey): OptionRow {
  const label = strings.options.labels[key];
  if (isChoiceOption(key)) {
    const choices: readonly string[] = CHOICE_OPTIONS[key];
    const index = choices.indexOf(options[key]);
    const choiceText: Readonly<Record<string, string>> = strings.options.choices[key];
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
    valueText: numericText[key](current),
    canDecrement: current > min,
    canIncrement: current < max,
  };
}

/** The rows the Options screen shows, grouped in sections. */
export function selectOptionsViewModel(options: AppOptions): OptionsViewModel {
  return {
    sections: OPTION_SECTIONS.map(({ title, keys }) => ({
      title,
      rows: keys.map((key) => rowOf(options, key)),
    })),
  };
}

/** A player-setting row of the Settings screen (Sound, Board, ...): outside the development options. */
export type PlayerSettingRow = {
  readonly label: string;
  readonly valueText: string;
  readonly canDecrement: boolean;
  readonly canIncrement: boolean;
};

/** Drag help is On or Off: − turns it Off, + turns it On. */
export function selectDragHelpRow(settings: PlayerSettings): PlayerSettingRow {
  const { dragHelp } = strings.settings;
  return {
    label: dragHelp.label,
    valueText: settings.dragHelpEnabled ? dragHelp.on : dragHelp.off,
    canDecrement: settings.dragHelpEnabled,
    canIncrement: !settings.dragHelpEnabled,
  };
}

/** Sound is On or Off: − turns it Off, + turns it On. */
export function selectSoundRow(settings: PlayerSettings): PlayerSettingRow {
  const { sound } = strings.settings;
  return {
    label: sound.label,
    valueText: settings.soundEnabled ? sound.on : sound.off,
    canDecrement: settings.soundEnabled,
    canIncrement: !settings.soundEnabled,
  };
}

/** The Board row of the Settings screen (`docs/game-rules.md` §12.6): Auto, 3D or Classic. */
export function selectBoardRow(settings: PlayerSettings): PlayerSettingRow {
  const { board } = strings.settings;
  const index = BOARD_STYLES.indexOf(settings.boardStyle);
  return {
    label: board.label,
    valueText: board.choices[settings.boardStyle],
    canDecrement: index > 0,
    canIncrement: index < BOARD_STYLES.length - 1,
  };
}

/** The Word bank row of the Settings screen (`docs/game-rules.md` §12.7): English or German. */
export function selectWordBankRow(settings: PlayerSettings): PlayerSettingRow {
  const { wordBank } = strings.settings;
  const index = WORD_BANK_LANGUAGES.indexOf(settings.wordBank);
  return {
    label: wordBank.label,
    valueText: wordBank.choices[settings.wordBank],
    canDecrement: index > 0,
    canIncrement: index < WORD_BANK_LANGUAGES.length - 1,
  };
}
