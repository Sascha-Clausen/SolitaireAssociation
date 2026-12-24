/** An option with a number: its default, its range and the step of its − and + buttons. */
export type NumberOption = {
  readonly initial: number;
  readonly min: number;
  readonly max: number;
  readonly step: number;
};

/** An option with named values, in the order its stepper walks them. */
export type ChoiceOption<T extends string = string> = {
  readonly initial: T;
  readonly choices: readonly T[];
};

export type OptionGroup = Readonly<Record<string, NumberOption | ChoiceOption>>;

/** The values a group describes, one field per option. */
export type OptionsOf<G extends OptionGroup> = {
  readonly [K in keyof G]: G[K] extends ChoiceOption<infer T> ? T : number;
};

export function numberOption(
  initial: number,
  range: { readonly min: number; readonly max: number; readonly step: number },
): NumberOption {
  return { initial, ...range };
}

export function choiceOption<const T extends string>(
  initial: NoInfer<T>,
  choices: readonly T[],
): ChoiceOption<T> {
  return { initial, choices };
}

export function isChoice(option: NumberOption | ChoiceOption): option is ChoiceOption {
  return 'choices' in option;
}

export function defaultsOf<G extends OptionGroup>(group: G): OptionsOf<G> {
  return Object.fromEntries(
    Object.entries(group).map(([key, option]) => [key, option.initial]),
  ) as OptionsOf<G>;
}

/** Stored data as a record; anything but an object holds no field. */
export function recordOf(raw: unknown): Readonly<Record<string, unknown>> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function isValid(option: NumberOption | ChoiceOption, value: unknown): boolean {
  if (isChoice(option)) {
    return (option.choices as readonly unknown[]).includes(value);
  }
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= option.min &&
    value <= option.max
  );
}

/**
 * Reads the group's options field by field: a missing or invalid field takes its default, the
 * others are kept, and fields of no option are dropped (`docs/level-format.md` §8).
 */
export function readOptions<G extends OptionGroup>(group: G, raw: unknown): OptionsOf<G> {
  const record = recordOf(raw);
  return Object.fromEntries(
    Object.entries(group).map(([key, option]) => [
      key,
      isValid(option, record[key]) ? record[key] : option.initial,
    ]),
  ) as OptionsOf<G>;
}

function decimalsOf(step: number): number {
  const [, fraction = ''] = String(step).split('.');
  return fraction.length;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** One step up (+1) or down (-1) for an option, clamped to its range or choice list. */
export function stepOption<G extends OptionGroup>(
  group: G,
  options: OptionsOf<G>,
  key: keyof G,
  direction: 1 | -1,
): OptionsOf<G> {
  const option: NumberOption | ChoiceOption = group[key];
  const current = options[key] as string | number;
  if (isChoice(option)) {
    const index = option.choices.indexOf(current as string) + direction;
    return { ...options, [key]: option.choices[clamp(index, 0, option.choices.length - 1)] };
  }
  const next = Number(
    ((current as number) + direction * option.step).toFixed(decimalsOf(option.step)),
  );
  return { ...options, [key]: clamp(next, option.min, option.max) };
}

/** A number option set to `value`, snapped to its step counted from the minimum and clamped. */
export function setNumberOption<G extends OptionGroup>(
  group: G,
  options: OptionsOf<G>,
  key: keyof G,
  value: number,
): OptionsOf<G> {
  const option = group[key] as NumberOption;
  const steps = Math.round((value - option.min) / option.step);
  const snapped = Number((option.min + steps * option.step).toFixed(decimalsOf(option.step)));
  return { ...options, [key]: clamp(snapped, option.min, option.max) };
}
