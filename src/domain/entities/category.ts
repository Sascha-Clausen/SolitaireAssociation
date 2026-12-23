import type { CategoryId } from '../value-objects/category-id';

export type Category = {
  readonly id: CategoryId;
  readonly name: string;
  readonly requiredCount: number;
};
