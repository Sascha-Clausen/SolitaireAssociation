import {
  choiceOption,
  defaultsOf,
  numberOption,
  readOptions,
  stepOption,
} from '@/application/options/option-group';

const GROUP = {
  size: numberOption(5, { min: 1, max: 6, step: 2 }),
  scale: numberOption(1.05, { min: 1, max: 1.3, step: 0.01 }),
  mode: choiceOption<'a' | 'b' | 'c'>('b', ['a', 'b', 'c']),
};

const DEFAULTS = { size: 5, scale: 1.05, mode: 'b' } as const;

describe('option groups', () => {
  it('give the default of every option', () => {
    expect(defaultsOf(GROUP)).toEqual(DEFAULTS);
  });

  it.each([null, undefined, 'options', 42, []])('read %p as all defaults', (raw) => {
    expect(readOptions(GROUP, raw)).toEqual(DEFAULTS);
  });

  it('keep valid fields and drop unknown ones', () => {
    expect(readOptions(GROUP, { size: 2, scale: 1.2, mode: 'c', extra: true })).toEqual({
      size: 2,
      scale: 1.2,
      mode: 'c',
    });
  });

  it.each([{ size: 7 }, { size: '3' }, { scale: Number.NaN }, { mode: 'd' }])(
    'give the invalid field %p its default',
    (raw) => {
      expect(readOptions(GROUP, raw)).toEqual(DEFAULTS);
    },
  );

  it('accept both ends of a range', () => {
    expect(readOptions(GROUP, { size: 1, scale: 1.3 })).toMatchObject({ size: 1, scale: 1.3 });
    expect(readOptions(GROUP, { size: 6, scale: 1 })).toMatchObject({ size: 6, scale: 1 });
  });

  it('move a number by its step and stop at both ends', () => {
    const up = stepOption(GROUP, DEFAULTS, 'size', 1);
    expect(up.size).toBe(6);
    expect(stepOption(GROUP, up, 'size', 1).size).toBe(6);
    expect(stepOption(GROUP, DEFAULTS, 'size', -1).size).toBe(3);
    expect(stepOption(GROUP, { ...DEFAULTS, size: 2 }, 'size', -1).size).toBe(1);
  });

  it('keep decimal steps exact', () => {
    expect(stepOption(GROUP, DEFAULTS, 'scale', 1).scale).toBe(1.06);
  });

  it('walk a choice through its list and stop at both ends', () => {
    const last = stepOption(GROUP, DEFAULTS, 'mode', 1);
    expect(last.mode).toBe('c');
    expect(stepOption(GROUP, last, 'mode', 1).mode).toBe('c');
    const first = stepOption(GROUP, DEFAULTS, 'mode', -1);
    expect(first.mode).toBe('a');
    expect(stepOption(GROUP, first, 'mode', -1).mode).toBe('a');
  });
});
