import {
  fail,
  invalid,
  isNonEmptyString,
  isNonNegativeInteger,
  isPositiveInteger,
  isRecord,
  ok,
  valid,
  validationIssue,
} from '@/domain/models/validation';

describe('validation helpers', () => {
  it('builds a structured issue', () => {
    expect(validationIssue('CARD_ID_INVALID', 'cards[0].id', 'Bad ID')).toEqual({
      code: 'CARD_ID_INVALID',
      path: 'cards[0].id',
      message: 'Bad ID',
    });
  });

  it('builds bare validation results', () => {
    expect(valid()).toEqual({ ok: true });
    expect(invalid([validationIssue('CARD_ID_INVALID', 'id', 'Bad')])).toEqual({
      ok: false,
      issues: [validationIssue('CARD_ID_INVALID', 'id', 'Bad')],
    });
  });

  it('builds generic results', () => {
    expect(ok('value')).toEqual({ ok: true, value: 'value' });
    expect(fail([validationIssue('CARD_ID_INVALID', 'id', 'Bad')])).toEqual({
      ok: false,
      issues: [validationIssue('CARD_ID_INVALID', 'id', 'Bad')],
    });
  });

  it('recognizes plain records', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord('record')).toBe(false);
  });

  it('recognizes non-empty strings', () => {
    expect(isNonEmptyString('value')).toBe(true);
    expect(isNonEmptyString('   ')).toBe(false);
    expect(isNonEmptyString(42)).toBe(false);
  });

  it('recognizes non-negative integers', () => {
    expect(isNonNegativeInteger(0)).toBe(true);
    expect(isNonNegativeInteger(4)).toBe(true);
    expect(isNonNegativeInteger(-1)).toBe(false);
    expect(isNonNegativeInteger(1.5)).toBe(false);
    expect(isNonNegativeInteger('4')).toBe(false);
  });

  it('recognizes positive integers', () => {
    expect(isPositiveInteger(1)).toBe(true);
    expect(isPositiveInteger(0)).toBe(false);
    expect(isPositiveInteger(-1)).toBe(false);
    expect(isPositiveInteger(1.5)).toBe(false);
  });
});
