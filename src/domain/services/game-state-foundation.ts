import type { GameState } from '../models/game-state';
import { validationIssue, type ValidationIssue } from '../models/validation';
import type { CategoryId } from '../value-objects/category-id';

/** The foundation rules: category card, face-up words of that category, and the word limit. */
export function validateFoundationInvariants(state: GameState, issues: ValidationIssue[]): void {
  state.foundation.forEach((slot, slotIndex) => {
    const slotPath = `foundation[${slotIndex}]`;
    const categoryCard =
      slot.categoryCardId !== null ? state.cards[slot.categoryCardId] : undefined;
    let activeCategoryId: CategoryId | undefined;

    if (slot.categoryCardId !== null) {
      if (!categoryCard) {
        issues.push(
          validationIssue(
            'FOUNDATION_CATEGORY_CARD_INVALID',
            `${slotPath}.categoryCardId`,
            `Foundation category card "${slot.categoryCardId}" is not in the card registry.`,
          ),
        );
      } else if (categoryCard.type !== 'category') {
        issues.push(
          validationIssue(
            'FOUNDATION_CATEGORY_CARD_INVALID',
            `${slotPath}.categoryCardId`,
            'A foundation slot can only be activated with a category card.',
          ),
        );
      } else {
        activeCategoryId = categoryCard.categoryId;
        if (!categoryCard.faceUp) {
          issues.push(
            validationIssue(
              'FOUNDATION_CARD_FACE_DOWN',
              `${slotPath}.categoryCardId`,
              'Foundation cards must be face-up.',
            ),
          );
        }
      }
    }

    if (slot.categoryCardId === null && slot.assignedWordIds.length > 0) {
      issues.push(
        validationIssue(
          'FOUNDATION_WORD_WITHOUT_CATEGORY',
          `${slotPath}.assignedWordIds`,
          'Words cannot be assigned to a slot without an active category card.',
        ),
      );
    }

    slot.assignedWordIds.forEach((wordId, wordIndex) => {
      const wordPath = `${slotPath}.assignedWordIds[${wordIndex}]`;
      const word = state.cards[wordId];

      if (!word) {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_INVALID',
            wordPath,
            `Assigned word "${wordId}" is not in the card registry.`,
          ),
        );
        return;
      }

      if (word.type !== 'word') {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_INVALID',
            wordPath,
            'Only word cards can be assigned to a category.',
          ),
        );
        return;
      }

      if (!word.faceUp) {
        issues.push(
          validationIssue(
            'FOUNDATION_CARD_FACE_DOWN',
            wordPath,
            'Foundation cards must be face-up.',
          ),
        );
      }

      if (activeCategoryId !== undefined && word.categoryId !== activeCategoryId) {
        issues.push(
          validationIssue(
            'FOUNDATION_WORD_CATEGORY_MISMATCH',
            wordPath,
            `Word "${word.id}" does not belong to the active category.`,
          ),
        );
      }
    });

    if (activeCategoryId !== undefined) {
      const category = state.categories.find((candidate) => candidate.id === activeCategoryId);
      if (category && slot.assignedWordIds.length > category.requiredCount) {
        issues.push(
          validationIssue(
            'FOUNDATION_TOO_MANY_WORDS',
            `${slotPath}.assignedWordIds`,
            `Category "${category.id}" has more assigned words than required.`,
          ),
        );
      }
    }
  });
}
