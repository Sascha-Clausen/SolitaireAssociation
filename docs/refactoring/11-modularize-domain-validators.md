# Guide 11 (M5): Modularize Domain Validators & Scope `ValidationIssueCode`

- **Priority:** Medium (reduces 1,438 LOC across two monolithic files and eliminates duplicated board invariant checks)
- **Complexity:** Medium (~1 day)
- **Layers:** `domain`
- **Dependencies:** [Guide 01](01-custom-draw-pile-min.md) (C1)
- **Test commands:** `npm run test:domain`

## Problem & Current State

1. **Monolithic validator files:**
   - `src/domain/services/game-state-validator.ts` is **888 lines** (`validateInvariants` alone is ~410 lines).
   - `src/domain/services/level-validator.ts` is **550 lines** (`validateLevelDefinition` is ~480 lines).
2. **Duplicated parsing & invariant logic:**
   - Both files independently validate tableau column invariants (`TABLEAU_TOP_CARD_FACE_DOWN`, `TABLEAU_FACE_UP_BELOW_FACE_DOWN`, `TABLEAU_CATEGORY_NOT_TOP`) at `level-validator.ts:487-532` and `game-state-validator.ts:798-842`.
   - Both duplicate category parsing, card parsing, and card-ID array parsing.
3. **94-variant `ValidationIssueCode` god union (`src/domain/models/validation.ts:8-101`):** Mixes value-object, level-definition, game-state, and word-bank issue codes in one flat type.
4. **Unsafe double cast in word-bank validator (`src/domain/generation/word-bank.ts:71`):** `const wordBank = raw as unknown as WordBank;` skips explicit object construction, unlike `level-validator.ts` and `game-state-validator.ts`, allowing unvalidated extra properties to survive.

## Target Design & Implementation Steps

### 1. Group `ValidationIssueCode` into Scoped Sub-Unions
- In `src/domain/models/validation.ts`, split the 94-variant union into 4 readable, domain-scoped types:
  - `ValueObjectIssueCode`
  - `LevelValidationIssueCode`
  - `GameStateValidationIssueCode`
  - `WordBankValidationIssueCode`
- Re-export `export type ValidationIssueCode = ValueObjectIssueCode | LevelValidationIssueCode | GameStateValidationIssueCode | WordBankValidationIssueCode;` so every existing consumer stays backwards-compatible.

### 2. Extract Shared Validation Helpers (`src/domain/services/validation-helpers.ts`)
- Extract pure shared helpers used by both `level-validator.ts` and `game-state-validator.ts`:
  - `validateTableauColumnInvariants(tableau, lookupCard, issues)` (single source of truth for top-face-up, no face-up-below-face-down, and category-card-must-be-top rules).
  - `parseCardIdList(value, path, invalidArrayCode, issues)`.
  - Shared primitive readers (`readNonEmptyString`, `readPositiveInteger`, `readArray`).

### 3. Decompose `level-validator.ts` & `game-state-validator.ts`
- Break `validateLevelDefinition` into clear internal phase functions (`parseLevelHeader`, `parseCategories`, `parseCards`, `validateCategoryCardCounts`, `parsePlacements`, `validateTableauColumnInvariants`) so `level-validator.ts` stays concise and easy to scan (~250–300 LOC).
- Split `game-state-validator.ts` into:
  - `src/domain/services/game-state-shape.ts` (~300 LOC): `parseGameStateShape` + sub-parsers (`parseStateCategories`, `parseCardRegistry`, `parseFoundation`, etc.).
  - `src/domain/services/game-state-validator.ts` (~350 LOC): `validateGameState`, `isGameState`, and cleanly factored invariant sections (`validateLevelAlignment`, `validateCardLocations`, `validateCompletedCategories`, `validateFoundationInvariants`, `validatePileFaceStates`, `validateStatusConsistency`).

### 4. Construct `WordBank` Explicitly in `src/domain/generation/word-bank.ts`
- Replace `const wordBank = raw as unknown as WordBank;` with a small `parseWordBankShape(raw)` that returns either issues or a freshly constructed `{ version, categories, neverTogether }` `WordBank` object (matching `level-validator.ts` and `game-state-validator.ts`).

## Files to Create / Modify

- **Create:** `src/domain/services/validation-helpers.ts`
- **Create:** `src/domain/services/game-state-shape.ts`
- **Modify:** `src/domain/models/validation.ts`
- **Modify:** `src/domain/services/level-validator.ts`
- **Modify:** `src/domain/services/game-state-validator.ts`
- **Modify:** `src/domain/generation/word-bank.ts`

## Documentation Updates

- None required in rule docs (every validation rule, issue code, and path stays identical).

## Verification & Acceptance Criteria

- [ ] No file under `src/domain/services/` exceeds ~380 LOC.
- [ ] Zero `as unknown as` casts remain in `src/domain/`.
- [ ] All existing tests in `tests/domain/services/level-validator.test.ts`, `game-state-validator.test.ts`, and `tests/domain/generation/word-bank.test.ts` pass unchanged.
- [ ] `npm run test:domain`, `npm run test:coverage` (>= 95% domain), `npm run typecheck`, `npm run lint` pass.
