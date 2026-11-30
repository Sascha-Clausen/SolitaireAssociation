import { isNonEmptyString, isPositiveInteger, isRecord } from '../models/validation';
import { parseCategoryId, type CategoryId } from '../value-objects/category-id';

export type Category = {
  readonly id: CategoryId;
  readonly name: string;
  readonly requiredCount: number;
};

export function isCategory(value: unknown): value is Category {
  if (!isRecord(value)) {
    return false;
  }

  return (
    parseCategoryId(value.id).ok &&
    isNonEmptyString(value.name) &&
    isPositiveInteger(value.requiredCount)
  );
}
