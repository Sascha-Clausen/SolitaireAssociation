import type { GameState } from '../models/game-state';
import { validationIssue, type ValidationIssue } from '../models/validation';
import type { CardId } from '../value-objects/card-id';

/**
 * The saved word invariants (`docs/game-rules.md` §11): a category card outside the foundation
 * keeps fewer words than its category needs, all face-up words of its own category.
 */
export function validateSavedWords(state: GameState, issues: ValidationIssue[]): void {
  for (const [ownerId, wordIds] of Object.entries(state.savedWordIds)) {
    const path = `savedWordIds.${ownerId}`;
    const owner = state.cards[ownerId as CardId];
    if (!owner || owner.type !== 'category') {
      issues.push(
        validationIssue(
          'SAVED_WORDS_OWNER_INVALID',
          path,
          `Only a category card can keep saved words, not "${ownerId}".`,
        ),
      );
      continue;
    }

    if (state.foundation.some((slot) => slot.categoryCardId === ownerId)) {
      issues.push(
        validationIssue(
          'SAVED_WORDS_OWNER_IN_SLOT',
          path,
          `Category card "${ownerId}" is in a foundation slot and still has saved words.`,
        ),
      );
    }

    const category = state.categories.find((candidate) => candidate.id === owner.categoryId);
    if (category && wordIds.length >= category.requiredCount) {
      issues.push(
        validationIssue(
          'SAVED_WORDS_TOO_MANY',
          path,
          `Category "${category.id}" has as many saved words as it needs, or more.`,
        ),
      );
    }

    wordIds.forEach((wordId, index) => {
      const wordPath = `${path}[${index}]`;
      const word = state.cards[wordId];
      if (!word || word.type !== 'word') {
        issues.push(
          validationIssue('SAVED_WORD_INVALID', wordPath, `"${wordId}" is not a word card.`),
        );
        return;
      }

      if (word.categoryId !== owner.categoryId) {
        issues.push(
          validationIssue(
            'SAVED_WORD_CATEGORY_MISMATCH',
            wordPath,
            `Word "${word.id}" does not belong to the category that keeps it.`,
          ),
        );
      }

      if (!word.faceUp) {
        issues.push(
          validationIssue('SAVED_WORD_FACE_DOWN', wordPath, 'Saved words must be face-up.'),
        );
      }
    });
  }
}
