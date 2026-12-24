/**
 * Shared validation primitives for the domain.
 *
 * Validators return structured issues instead of throwing or returning a bare boolean so
 * callers can present precise feedback and tests can assert on individual rules.
 */

/** Codes raised by the value-object parsers (card ID, category ID, status, location). */
export type ValueObjectIssueCode =
  'CARD_ID_INVALID' | 'CATEGORY_ID_INVALID' | 'GAME_STATUS_INVALID' | 'CARD_LOCATION_INVALID';

/** Codes raised by the level definition validator (some are shared with the game state). */
export type LevelValidationIssueCode =
  | 'LEVEL_NOT_OBJECT'
  | 'LEVEL_ID_INVALID'
  | 'LEVEL_NAME_INVALID'
  | 'LEVEL_MOVES_INVALID'
  | 'LEVEL_FOUNDATION_SLOTS_INVALID'
  | 'LEVEL_CATEGORIES_INVALID'
  | 'LEVEL_CARDS_INVALID'
  | 'LEVEL_TABLEAU_INVALID'
  | 'LEVEL_DRAW_PILE_INVALID'
  | 'LEVEL_DRAW_PILE_EMPTY'
  | 'CATEGORY_INVALID'
  | 'CATEGORY_ID_DUPLICATE'
  | 'CATEGORY_NAME_INVALID'
  | 'CATEGORY_NAME_DUPLICATE'
  | 'CATEGORY_REQUIRED_COUNT_INVALID'
  | 'CATEGORY_CARD_MISSING'
  | 'CATEGORY_CARD_DUPLICATE'
  | 'CATEGORY_WORD_COUNT_MISMATCH'
  | 'CARD_INVALID'
  | 'CARD_ID_DUPLICATE'
  | 'CARD_TYPE_INVALID'
  | 'CARD_CATEGORY_UNKNOWN'
  | 'CARD_TEXT_INVALID'
  | 'CARD_NAME_INVALID'
  | 'CARD_NAME_MISMATCH'
  | 'CARD_WORD_TEXT_DUPLICATE'
  | 'CARD_FACE_UP_INVALID'
  | 'CARD_UNPLACED'
  | 'CARD_PLACED_MULTIPLE_TIMES'
  | 'CARD_PLACED_UNKNOWN'
  | 'TABLEAU_COLUMN_INVALID'
  | 'DRAW_PILE_CARD_FACE_UP'
  | 'TABLEAU_TOP_CARD_FACE_DOWN'
  | 'TABLEAU_FACE_UP_BELOW_FACE_DOWN'
  | 'TABLEAU_CATEGORY_NOT_TOP'
  | 'LEVEL_LOCKS_INVALID'
  | 'LOCK_INVALID'
  | 'LOCK_COLOR_INVALID'
  | 'LOCK_KEYS_INVALID'
  | 'LOCK_COUNT_EXCEEDED'
  | 'LOCK_COLOR_DUPLICATE'
  | 'LOCK_CARD_DUPLICATE'
  | 'LOCK_CARD_UNKNOWN'
  | 'LOCK_CARD_NOT_IN_TABLEAU'
  | 'LOCK_FACE_UP_INVALID'
  | 'KEY_CARD_UNKNOWN'
  | 'KEY_CARD_SHARED'
  | 'KEY_IS_LOCK'
  | 'KEY_FACE_UP'
  | 'KEY_NOT_IN_TABLEAU'
  | 'KEY_IN_LOCK_COLUMN';

/** Codes raised only by the game state validator. */
export type GameStateValidationIssueCode =
  | 'GAME_STATE_NOT_OBJECT'
  | 'STATE_LEVEL_ID_INVALID'
  | 'STATE_CATEGORIES_INVALID'
  | 'STATE_CARDS_INVALID'
  | 'STATE_TABLEAU_INVALID'
  | 'STATE_DRAW_PILE_INVALID'
  | 'STATE_WASTE_PILE_INVALID'
  | 'STATE_FOUNDATION_INVALID'
  | 'STATE_COMPLETED_CATEGORIES_INVALID'
  | 'STATE_REMOVED_CARDS_INVALID'
  | 'STATE_MOVES_REMAINING_INVALID'
  | 'STATE_LOCKS_INVALID'
  | 'STATE_COLLECTED_KEYS_INVALID'
  | 'STATE_SAVED_WORDS_INVALID'
  | 'CARD_REGISTRY_KEY_MISMATCH'
  | 'FOUNDATION_SLOT_INVALID'
  | 'LEVEL_MISMATCH'
  | 'CATEGORIES_MISMATCH'
  | 'CARDS_MISMATCH'
  | 'TABLEAU_LENGTH_INVALID'
  | 'FOUNDATION_LENGTH_INVALID'
  | 'MOVES_REMAINING_INVALID'
  | 'CARD_LOCATION_DUPLICATE'
  | 'CARD_LOCATION_MISSING'
  | 'CARD_UNKNOWN'
  | 'CARD_REMOVED_AND_ACTIVE'
  | 'REMOVED_CARD_DUPLICATE'
  | 'REMOVED_CARD_UNKNOWN'
  | 'COMPLETED_CATEGORY_UNKNOWN'
  | 'COMPLETED_CATEGORY_DUPLICATE'
  | 'COMPLETED_CATEGORY_HAS_ACTIVE_CARDS'
  | 'FOUNDATION_CATEGORY_CARD_INVALID'
  | 'FOUNDATION_WORD_INVALID'
  | 'FOUNDATION_WORD_CATEGORY_MISMATCH'
  | 'FOUNDATION_WORD_WITHOUT_CATEGORY'
  | 'FOUNDATION_TOO_MANY_WORDS'
  | 'FOUNDATION_CARD_FACE_DOWN'
  | 'WASTE_CARD_FACE_DOWN'
  | 'STATUS_INCONSISTENT'
  | 'LOCKS_MISMATCH'
  | 'LOCKED_CARD_FACE_UP'
  | 'COLLECTED_KEY_DUPLICATE'
  | 'COLLECTED_KEY_UNKNOWN'
  | 'KEY_NOT_COLLECTED'
  | 'SAVED_WORDS_OWNER_INVALID'
  | 'SAVED_WORDS_OWNER_IN_SLOT'
  | 'SAVED_WORD_INVALID'
  | 'SAVED_WORD_CATEGORY_MISMATCH'
  | 'SAVED_WORD_FACE_DOWN'
  | 'SAVED_WORDS_TOO_MANY';

/** Codes raised by the word bank validator. */
export type WordBankValidationIssueCode =
  | 'WORD_BANK_NOT_OBJECT'
  | 'WORD_BANK_VERSION_INVALID'
  | 'WORD_BANK_LANGUAGE_INVALID'
  | 'WORD_BANK_CATEGORIES_INVALID'
  | 'WORD_BANK_NEVER_TOGETHER_INVALID'
  | 'WORD_BANK_CATEGORY_INVALID'
  | 'WORD_BANK_CATEGORY_ID_INVALID'
  | 'WORD_BANK_CATEGORY_NAME_INVALID'
  | 'WORD_BANK_WORDS_INVALID'
  | 'WORD_BANK_WORD_INVALID'
  | 'WORD_BANK_TOO_FEW_CATEGORIES'
  | 'WORD_BANK_CATEGORY_ID_DUPLICATE'
  | 'WORD_BANK_CATEGORY_NAME_DUPLICATE'
  | 'WORD_BANK_TOO_FEW_WORDS'
  | 'WORD_BANK_WORD_DUPLICATE'
  | 'WORD_BANK_WORD_SLUG_DUPLICATE'
  | 'WORD_BANK_NEVER_TOGETHER_UNKNOWN_CATEGORY'
  | 'WORD_BANK_NEVER_TOGETHER_SAME_CATEGORY'
  | 'WORD_BANK_NO_COMPATIBLE_CATEGORY_SET'
  | 'WORD_RATINGS_INVALID'
  | 'WORD_RATINGS_LANGUAGE_MISMATCH'
  | 'WORD_RATING_MISSING';

export type ValidationIssueCode =
  | ValueObjectIssueCode
  | LevelValidationIssueCode
  | GameStateValidationIssueCode
  | WordBankValidationIssueCode;

export type ValidationIssue = {
  readonly code: ValidationIssueCode;
  readonly path: string;
  readonly message: string;
};

export type ValidationResult =
  { readonly ok: true } | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly issues: readonly ValidationIssue[] };

export function validationIssue(
  code: ValidationIssueCode,
  path: string,
  message: string,
): ValidationIssue {
  return { code, path, message };
}

export function valid(): ValidationResult {
  return { ok: true };
}

export function invalid(issues: readonly ValidationIssue[]): ValidationResult {
  return { ok: false, issues };
}

export function ok<T>(value: T): Result<T> {
  return { ok: true, value };
}

export function fail<T>(issues: readonly ValidationIssue[]): Result<T> {
  return { ok: false, issues };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}
