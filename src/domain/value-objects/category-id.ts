import { fail, ok, validationIssue, type Result } from '../models/validation';

/**
 * A branded identifier for a category.
 *
 * The brand is compile-time only. Values must be created through `parseCategoryId` when they
 * come from untrusted data such as level JSON or a saved game.
 */
export type CategoryId = string & { readonly __brand: 'CategoryId' };

export function parseCategoryId(value: unknown, path = 'categoryId'): Result<CategoryId> {
  if (typeof value !== 'string' || value.trim().length === 0 || value !== value.trim()) {
    return fail([
      validationIssue(
        'CATEGORY_ID_INVALID',
        path,
        'Category ID must be a non-empty string without surrounding whitespace.',
      ),
    ]);
  }

  return ok(value as CategoryId);
}

export function isCategoryId(value: unknown): value is CategoryId {
  return parseCategoryId(value).ok;
}

/**
 * Casts a trusted identifier to `CategoryId` without validation.
 *
 * Use only for constants and test fixtures that are known to be valid.
 */
export function unsafeCategoryId(value: string): CategoryId {
  return value as CategoryId;
}
