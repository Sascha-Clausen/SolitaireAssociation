# Level Format

**Status:** Canonical level schema
**Last updated:** 2026-12-06
**Location:** `src/infrastructure/data/levels/*.json` (shipped levels), `src/infrastructure/data/word-bank.json` (word bank for generated levels)

Levels are data, not code. There are two kinds, and both use the same `LevelDefinition` schema and the same validator:

- **Shipped levels** (`level-001` to `level-003`): hand-written JSON, loaded by `JsonLevelRepository`. From Phase 10 they are **dormant**: kept, wired and tested, but not shown in the app. See section 8.
- **Generated levels** (Phase 10): built on the device from the word bank, at Easy, Medium or Hard. See sections 11 and 12 and `docs/generation.md`.

Levels must never be hardcoded into UI components.

---

## 1. Design goals

- Data-driven levels that can be added without changing the engine.
- Static JSON imports so Metro can bundle levels without dynamic `require` calls.
- Runtime validation with clear, testable error messages.
- A schema that supports future category counts, foundation capacities, column counts, and required word counts.
- Deterministic gameplay: a level definition plus a sequence of actions always produces the same result.
- Deterministic generation: the same seed, difficulty, word bank and generator version always produce the same generated level.

---

## 2. TypeScript schema

The implementation uses branded string IDs and readonly types. The JSON shape is:

```ts
type CardId = string & { readonly __brand: 'CardId' };
type CategoryId = string & { readonly __brand: 'CategoryId' };

type WordCardDefinition = {
  id: CardId;
  type: 'word';
  categoryId: CategoryId;
  text: string;
  faceUp: boolean;
};

type CategoryCardDefinition = {
  id: CardId;
  type: 'category';
  categoryId: CategoryId;
  name: string;
  faceUp: boolean;
};

type CardDefinition = WordCardDefinition | CategoryCardDefinition;

type CategoryDefinition = {
  id: CategoryId;
  name: string;
  requiredCount: number;
};

type LevelDefinition = {
  id: string;
  name: string;
  moves: number;
  foundationSlots: number;
  categories: CategoryDefinition[];
  cards: CardDefinition[];
  tableau: CardId[][];
  drawPile: CardId[];
};
```

`faceUp` is the card's **initial** face state. It is copied into the mutable runtime `GameState` and changes during play.

The number of tableau columns is `tableau.length`. There is no separate `columns` field.

---

## 3. Complete JSON example

This is a shortened example with two categories and `requiredCount: 2`. Shipped levels use four words per category.

```json
{
  "id": "level-example",
  "name": "Example Level",
  "moves": 20,
  "foundationSlots": 2,
  "categories": [
    {
      "id": "flowers",
      "name": "Flowers",
      "requiredCount": 2
    },
    {
      "id": "pets",
      "name": "Pets",
      "requiredCount": 2
    }
  ],
  "cards": [
    {
      "id": "category-flowers",
      "type": "category",
      "categoryId": "flowers",
      "name": "Flowers",
      "faceUp": false
    },
    {
      "id": "word-flowers-tulip",
      "type": "word",
      "categoryId": "flowers",
      "text": "Tulip",
      "faceUp": true
    },
    {
      "id": "word-flowers-rose",
      "type": "word",
      "categoryId": "flowers",
      "text": "Rose",
      "faceUp": false
    },
    {
      "id": "category-pets",
      "type": "category",
      "categoryId": "pets",
      "name": "Pets",
      "faceUp": true
    },
    {
      "id": "word-pets-dog",
      "type": "word",
      "categoryId": "pets",
      "text": "Dog",
      "faceUp": false
    },
    {
      "id": "word-pets-cat",
      "type": "word",
      "categoryId": "pets",
      "text": "Cat",
      "faceUp": true
    }
  ],
  "tableau": [
    ["category-flowers", "word-flowers-tulip"],
    ["category-pets"],
    ["word-pets-cat"]
  ],
  "drawPile": ["word-flowers-rose", "word-pets-dog"]
}
```

Why this example is valid:

- Each category has exactly `requiredCount` word cards.
- Each category has exactly one category card.
- Every card appears exactly once, either in the tableau or in the draw pile.
- Every non-empty tableau column has a face-up top card.
- Face-down tableau cards are below face-up cards.
- Draw pile cards are face-down.
- The foundation starts empty.
- `foundationSlots` is positive and `moves` is positive.

---

## 4. Field reference

### 4.1 Level fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty, unique among shipped levels. Use zero-padded IDs such as `level-001` so lexicographic order matches play order. Generated levels use `gen-<mode>-<seed>` (section 11). |
| `name` | string | Non-empty display name. |
| `moves` | integer | Greater than zero. Initial move budget. |
| `foundationSlots` | integer | Greater than zero. Number of foundation slots. Shipped levels use 3. |
| `categories` | array | At least one category. |
| `cards` | array | At least one card. Every card is defined here exactly once. |
| `tableau` | array of arrays | At least one column. Each entry is an array of card IDs ordered bottom to top. Columns may be empty. |
| `drawPile` | array | At least one card for shipped levels. Ordered bottom to next drawable. |

### 4.2 Category fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty, unique, kebab-case recommended. |
| `name` | string | Non-empty, unique within the level. Displayed on the category card and in the foundation. |
| `requiredCount` | integer | Greater than zero. Shipped levels use 4. The category completes when this many words are assigned. |

### 4.3 Card fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty and unique across the entire level. |
| `type` | `"word"` or `"category"` | Selects the card variant. |
| `categoryId` | string | Must reference an existing category. |
| `text` | string | Required for word cards. Non-empty. |
| `name` | string | Required for category cards. Non-empty and must equal the category's `name`. |
| `faceUp` | boolean | Initial face state. See section 5.4. |

---

## 5. Validation rules

The level loader must reject a level that violates any of these rules. Validation should produce structured issues, not just a boolean.

### 5.1 Level-level validation

- `id` is a non-empty string.
- `name` is a non-empty string.
- `moves` is an integer greater than zero.
- `foundationSlots` is an integer greater than zero.
- `categories` is a non-empty array.
- `cards` is a non-empty array.
- `tableau` is a non-empty array.
- `drawPile` contains at least one card for shipped levels.
- Level IDs are unique across the repository.

### 5.2 Category validation

- Category IDs are unique.
- Category names are non-empty and unique within the level.
- `requiredCount` is an integer greater than zero.
- Each category has exactly one category card.
- Each category has exactly `requiredCount` word cards.
- No word card belongs to a missing category.

### 5.3 Card validation

- Card IDs are unique.
- Every `categoryId` references an existing category.
- Every word card has non-empty `text`.
- Every category card has non-empty `name`.
- A category card's `name` equals its category's `name`.
- Word text is unique within a level, case-insensitively, to avoid ambiguous associations.
- `type` is exactly `"word"` or `"category"`.

### 5.4 Placement and face-state validation

- Every card in `cards` appears exactly once across `tableau` and `drawPile`.
- No card ID appears more than once in any location.
- No placed card ID is missing from `cards`.
- The waste pile and foundation are not part of the level file; they always start empty.
- Every draw pile card has `faceUp: false`.
- Every non-empty tableau column has a face-up top card.
- In each tableau column, ordered bottom to top, face-down cards come before face-up cards. A face-up card must not be below a face-down card.
- A face-up category card is the top card of its column (`docs/game-rules.md` §6.3).

### 5.5 Foundation and budget validation

- `foundationSlots` is at least 1.
- The number of categories may be less than, equal to, or greater than `foundationSlots`.
- `moves` is at least 1.
- The level must be solvable within its move budget. Solvability is proven by replaying a solution, not by a static rule:
  - Shipped levels: a scripted solution test.
  - Generated levels: the generator's own solution, replayed through the engine before the level is accepted (section 11.3).

### 5.6 Repository validation

- All shipped levels are validated by a test that imports every level file.
- `JsonLevelRepository` validates a level when it is loaded.
- An invalid shipped level is a test failure and must not be silently skipped.
- The app should show a clear error state if a level cannot be loaded at runtime.

---

## 6. ID and naming conventions

Recommended conventions:

- Level ID: `level-001`, `level-002`, ...
- Category ID: `flowers`, `pets`, `colors`, ...
- Category card ID: `category-<categoryId>`.
- Word card ID: `word-<categoryId>-<slug>`.
- Word text: plain English, one or two words, unambiguous.
- Category name: plural noun, title case.

Card IDs and category IDs are strings at runtime. The domain uses branded types (`CardId`, `CategoryId`) after validation; JSON is validated before casting.

---

## 7. Authoring workflow

Shipped levels only; generated levels are built by the generator (section 11).

1. Choose 3–5 categories with four unambiguous words each.
2. Assign IDs with the conventions above, then create the category and word cards.
3. Distribute every card between `tableau` and `drawPile`. Draw pile and buried cards are face-down; every column top is face-up.
4. Add the JSON file to `src/infrastructure/data/levels/` and the static level index.
5. Run the validation test, then write a scripted solution test that reaches `LEVEL_COMPLETED` within the budget.
6. Playtest on the Android phone; adjust the distribution and budget. Shipped levels stay deterministic: no randomness.

---

## 8. Shipped level lineup

**Dormant from Phase 10.** These levels stay in `src/infrastructure/data/levels/`, keep their validation and scripted solution tests, and are still loaded by `JsonLevelRepository`, but no screen lists them. They are kept for a future campaign and serve as independent engine tests; the game and drag UI tests in `tests/presentation/ui/` use level 1.

| Level | Categories | Cards | Tableau columns | Foundation slots | Initial moves | Draw pile | Tableau cards |
|---|---:|---:|---:|---:|---:|---:|---:|
| `level-001` | 3 | 15 | 5 | 3 | 80 | 6 | 9 |
| `level-002` | 4 | 20 | 6 | 3 | 100 | 8 | 12 |
| `level-003` | 5 | 25 | 7 | 3 | 120 | 10 | 15 |

Each category uses four words plus one category card. Levels 2 and 3 have more categories than foundation slots, so slot reuse is required. The budgets are starting values, tuned by the scripted solutions and device playtesting.

---

## 9. Runtime state versus level file

The level file is an immutable initial configuration. The runtime `GameState` adds:

- Mutable card face states.
- Current tableau, draw pile, waste pile, and foundation locations.
- Completed category IDs.
- Removed card IDs.
- Remaining moves.
- Game status.

Do not edit a level file to repair a save. If a saved game does not validate against the current level definition, discard the save and start the level fresh.

---

## 10. Save format

Save files are separate from level files and use their own versioned envelope. Autosave and restore behavior is in [AGENTS.md](../AGENTS.md) ("Persistence").

From Phase 10 the save envelope is version 2. It stores the full `LevelDefinition` next to the `GameState`, plus the generation metadata for a generated level: the seed, the mode in `difficulty` (`easy`, `medium`, `hard` or `custom`) and the generator version. The metadata must agree with the level ID, and the saved definition and state must validate; otherwise the save is treated as absent. A generated level cannot be reloaded from a file, and a later generator or word-bank update must not break a game in progress. The Custom settings are kept in their own entry, not in this save: key `@solitaire-associations/custom-settings`, a version-1 envelope holding the ten values of `docs/generation.md` §2.1. A missing, corrupt, other-version or invalid entry reads as the starting values (`docs/generation.md` §4). The development options (`docs/game-rules.md` §12.4) have their own entry: key `@solitaire-associations/options`, a version-1 envelope holding one value per option. It is read field by field: a missing, wrong-typed or out-of-range field takes its default and the other fields are kept, so adding an option needs no version bump. A missing, corrupt or other-version entry reads as all defaults. A release build never reads it. The player settings (the Sound switch, `docs/game-rules.md` §12.4) have their own entry: key `@solitaire-associations/player-settings`, a version-1 envelope holding `soundEnabled`, read field by field like the options. A missing, corrupt or other-version entry reads as sound on. A release build reads and writes it too. Version-1 saves are discarded. See `docs/generation.md`.

---

## 11. Generated levels (Phase 10)

A generated level is a normal `LevelDefinition`. It must pass every rule in section 5, plus the rules below. The algorithm is in `docs/generation.md`.

### 11.1 Fields

| Field | Generated value |
|---|---|
| `id` | `gen-<mode>-<seed>`, e.g. `gen-hard-2847193`. `<mode>` is `easy`, `medium`, `hard` or `custom` (the Custom settings of `docs/generation.md` §2.1); `<seed>` is a non-negative 32-bit integer in decimal. For a difficulty, the same word bank, generator version and avoided categories make the ID rebuild exactly the same level (section 11.4); a custom ID does not hold its settings, so it never rebuilds. |
| `name` | `Easy`, `Medium` or `Hard`; `Custom` for a custom level. |
| `moves` | `ceil(solutionLength × (1 + slack))`, with the config's slack. |
| `foundationSlots` | 3 for every difficulty; the setting's value for a custom level. |
| `categories` | Chosen from the word bank until the cards fill the tableau and at least `drawPile.min` draw pile cards (50 for every difficulty). Each category's `requiredCount` is drawn at random from 3 to 9, capped at the words its bank category has (Phase 12; 5 in Phase 11). |
| `cards` | IDs follow section 6: `category-<categoryId>` and `word-<categoryId>-<slug>`. |
| `tableau`, `drawPile` | From the generator's reverse construction. Face states follow section 5.4. The tableau has the fixed layout of section 11.2. |

### 11.2 Difficulty

From Phase 12:

| Knob | Easy | Medium | Hard |
|---|---|---|---|
| Categories | as many as it takes, about 10 | about 11–12 | about 12–13 |
| Words per category (`requiredCount`), random per category | 3–9 | 3–9 | 3–9 |
| Cards (Σ (1 + `requiredCount`)) | at least 68 | at least 75 | at least 83 |
| Tableau columns | 4 | 5 | 6 |
| Face-down cards per column, left to right | 2, 3, 4, 5 | 2, 3, 4, 5, 6 | 2, 3, 4, 5, 6, 7 |
| Tableau cards (face-down + one face-up per column) | 18 | 25 | 33 |
| Draw pile size (cards − tableau cards) | ≥ 50 | ≥ 50 | ≥ 50 |
| Recycles in the solution | 0–1 | 0–1 | ≥ 1 |
| Category mixing (adjacent tableau pairs of different categories) | ~45% | ~55% | ~80% |
| Slack over the solution length | +60% | +35% | +15% |
| Max extra moves over the lower bound (`maxExtraMoves`) | 0 | 0 | 0 |
| Minimum solution length (`minSolutionLength`, a filter) | 0 | 0 | 0 |

**Layout.** Column `i` (0-based, left to right) starts with `firstColumnFaceDown + i` face-down cards (2 for every difficulty) and exactly one face-up card on top. With 6 columns, the left-most column holds 2 face-down cards and the right-most holds 7. A generated level whose tableau differs from this shape is rejected (the `layout` knob).

The values live in one config object, `DIFFICULTY_CONFIG` in `src/domain/generation/difficulty-config.ts`, and are tuned after playtesting. Change this table when the config changes. The mixing band is the target ±15 percentage points. Hard's recycle band has no upper limit; the generator aims at 1 or 2. The draw pile counts every card in it, category cards included. Categories are added until it reaches 50, so it ends at 50 to 58 (the last category can overshoot); there is no ceiling. The category count is not a knob: it follows from the drawn word counts. The config also holds the generator's steering chance for draws, which is not measured on the level (see `docs/generation.md`). Custom levels take their config from `customConfig` instead (`docs/generation.md` §2.1).

### 11.3 Solvability

- The generator returns a solution with every level.
- A level is accepted only when replaying that solution from `initializeGameState(level)` validates every action and reaches `LEVEL_COMPLETED` with `movesUsed <= moves`.
- The solution stays within the difficulty's `maxExtraMoves` of the lower bound `Σ (1 + requiredCount) + draws + recycles` (Phase 11 used 5 words per category, so `categories × 6 + draws + recycles`). With `maxExtraMoves = 0`, the solution equals the lower bound. The solution is also at least `minSolutionLength` actions long.
- Each seed gets up to 5 construction attempts, then up to 50 seeds are tried per request. Up to 10 accepted levels are solved and the most interesting is saved; if no seed is accepted, the app shows the "level could not be loaded" error. A Custom request tries seeds for 5000 ms instead and fails with `CustomGenerationTimedOutError`, naming the most-missed check, only when it made no level (`docs/generation.md` §4).
- Every tableau column of a generated level starts with the layout of section 11.2: `firstColumnFaceDown + i` face-down cards under one face-up card.

### 11.4 Rules

- Generated levels are never written to `src/infrastructure/data/levels/`. They exist in memory and in the save envelope only.
- The same seed, mode, word bank and generator version always give the same level. The domain never calls `Math.random`; the seed comes from the application layer.
- To vary the categories, a new request passes the saved level's categories as `avoid`. The generator leaves them out unless the rest of the bank cannot reach the card target; then it ignores `avoid` for that level.
- So the ID alone does not always rebuild the same level: the result also depends on the previous level. The save stores the full definition, so this only matters without a matching save, and then the game starts fresh anyway. A custom level has no fresh start: without its save it cannot be loaded.
- A generated level never combines two categories marked `neverTogether` in the word bank.

---

## 12. Word bank (Phase 10)

**Location:** `src/infrastructure/data/word-bank.json`, loaded by `JsonWordBankRepository` and validated on load.

### 12.1 Schema

```ts
type WordBankCategory = {
  id: string;        // kebab-case, becomes the CategoryId
  name: string;      // plural noun, title case
  words: string[];   // at least 3; aim for 9 or more
};

type WordBank = {
  version: number;
  categories: WordBankCategory[];
  neverTogether: [string, string][];  // pairs of category IDs
};
```

### 12.2 Example

```json
{
  "version": 1,
  "categories": [
    {
      "id": "fruits",
      "name": "Fruits",
      "words": ["Apple", "Banana", "Cherry", "Mango", "Pear", "Plum", "Kiwi", "Grape"]
    },
    {
      "id": "colors",
      "name": "Colors",
      "words": ["Red", "Blue", "Green", "Purple", "Yellow", "White", "Black", "Pink"]
    }
  ],
  "neverTogether": [["fruits", "colors"]]
}
```

`Orange` and `Lime` are left out of both categories: each is both a fruit and a color. The pair is still marked `neverTogether` because `Cherry` and `Plum` are also color names.

### 12.3 Validation

- `categories` has at least as many entries as the hardest difficulty can need (21 from Phase 12: Hard's 83 cards with every category at 3 words; 9 in Phase 11), and the bank aims for about 30.
- Category IDs are unique, non-empty and kebab-case. Category names are unique and non-empty.
- Every category has at least 3 words, the fewest a generated category uses. Each word is non-empty plain English, one or two words.
- Word text is unique **across the whole bank**, ignoring case. A word slug (`word-<categoryId>-<slug>`) is unique within its category.
- Every `neverTogether` entry names two different existing categories.
- After applying `neverTogether`, the bank still allows at least 21 categories to be picked together (9 in Phase 11).
- Errors are structured issues, like the level validator's. An invalid shipped bank is a test failure.
- `validateWordBank(raw: unknown)` returns `{ ok: true, wordBank }` or `{ ok: false, issues }`. It checks untrusted data, so it also rejects a bank that is not an object, a `version` that is not a positive integer, and fields of the wrong type.
- "Plain English, one or two words" means ASCII letters only, with at most one space or hyphen, between the two parts.
- Category IDs and names are compared exactly. Only word text is compared ignoring case.
- A word's slug is its text in lower case with the space replaced by a hyphen (`Ice Cream` → `ice-cream`).
