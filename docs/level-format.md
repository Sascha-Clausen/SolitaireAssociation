# Level Format

**Status:** Canonical level schema
**Location:** `src/infrastructure/data/word-bank*.json` (the word banks for generated levels, section 10)

Levels are data, not code. Every level is a generated level: built on the device from the word bank, at Easy, Medium, Hard or Custom, with no level file (`docs/adr/0026-generated-levels-are-the-only-levels.md`). A generated level, and the level inside a game save, uses the `LevelDefinition` schema and validator below. See sections 9 and 10 and `docs/generation.md`.

Levels must never be hardcoded into UI components.

---

## 1. Design goals

- Data-driven levels that can be added without changing the engine.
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
  locks?: LockDefinition[];
};

type LockDefinition = {
  cardId: CardId;
  color: 'red' | 'orange' | 'violet' | 'white';
  keyCardIds: CardId[];
};
```

`faceUp` is the card's **initial** face state. It is copied into the mutable runtime `GameState` and changes during play.

The number of tableau columns is `tableau.length`. There is no separate `columns` field.

---

## 3. Example

`createLevelFromSpec` in `tests/support/fixtures/engine.ts` builds small complete levels in this shape, and a generated level (section 9) is a full one. The validation rules in section 5 are the authority.

---

## 4. Field reference

### 4.1 Level fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty. Generated levels use `gen-<mode>-<seed>` (section 9). |
| `name` | string | Non-empty display name. |
| `moves` | integer | Greater than zero. Initial move budget. |
| `foundationSlots` | integer | Greater than zero. Number of foundation slots. |
| `categories` | array | At least one category. |
| `cards` | array | At least one card. Every card is defined here exactly once. |
| `tableau` | array of arrays | At least one column. Each entry is an array of card IDs ordered bottom to top. Columns may be empty. |
| `drawPile` | array | At least one card. Ordered bottom to next drawable. |
| `locks` | array | Optional; absent means no locks. At most 4 (section 4.4). |

### 4.2 Category fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty, unique, kebab-case recommended. |
| `name` | string | Non-empty, unique within the level. Displayed on the category card and in the foundation. |
| `requiredCount` | integer | Greater than zero. The category completes when this many words are assigned. |

### 4.3 Card fields

| Field | Type | Rules |
|---|---|---|
| `id` | string | Non-empty and unique across the entire level. |
| `type` | `"word"` or `"category"` | Selects the card variant. |
| `categoryId` | string | Must reference an existing category. |
| `text` | string | Required for word cards. Non-empty. |
| `name` | string | Required for category cards. Non-empty and must equal the category's `name`. |
| `faceUp` | boolean | Initial face state. See section 5.4. |

### 4.4 Lock fields

| Field | Type | Rules |
|---|---|---|
| `cardId` | string | The lock card, in the tableau. Its ID is the lock's identity. |
| `color` | `"red"`, `"orange"`, `"violet"` or `"white"` | Distinct across the level's locks. The lock and its keys show this color. |
| `keyCardIds` | array of strings | At least one key. Each key belongs to exactly one lock. |

A lock dealt as a column top keeps `faceUp: true` here; the game state turns it face-down (section 7). The rules are in `docs/game-rules.md` §13.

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
- `drawPile` contains at least one card.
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
  - Generated levels: the generator's own solution, replayed through the engine before the level is accepted (section 9.3).

### 5.6 Repository validation

- The game repository validates the saved definition and state when it loads a save (section 8); an invalid save counts as absent.
- The generator validates every level it makes before accepting it (section 9.3).
- The app shows a clear error state if a level cannot be loaded at runtime.

### 5.7 Lock validation

- There are at most 4 locks, with distinct colors, and no card is a lock twice.
- Every lock card is defined and dealt to the tableau. A lock dealt face-up is the top of its column, with no face-up card below it (the game turns it face-down).
- Every key is defined, belongs to exactly one lock, is not a lock, lies in the tableau, and starts face-down. A key is never in the draw pile.
- A key does not lie in the same column as its own lock.
- Whether the keys open the locks in some order is not checked here: a generated level proves it by replay (`docs/generation.md` §3.4).

---

## 6. ID and naming conventions

Recommended conventions:

- Level ID: `gen-<mode>-<seed>` (section 9.1).
- Category ID: `flowers`, `pets`, `colors`, ...
- Category card ID: `category-<categoryId>`.
- Word card ID: `word-<categoryId>-<slug>`.
- Word text: plain words of the bank's language, one or two words, unambiguous.
- Category name: plural noun, title case.

Card IDs and category IDs are strings at runtime. The domain uses branded types (`CardId`, `CategoryId`) after validation; JSON is validated before casting.

---

## 7. Runtime state versus level definition

The level definition is an immutable initial configuration. The runtime `GameState` adds:

- Mutable card face states.
- Current tableau, draw pile, waste pile, and foundation locations.
- Completed category IDs.
- Removed card IDs.
- Remaining moves.
- Game status.
- `locks`, copied from the level's `locks` (empty when it has none), so the engine works from the state alone. The initializer turns every lock card face-down, also one the level deals face-up.
- `collectedKeyIds`: the keys that have turned face-up at least once. Empty at the start.
- `savedWordIds`: for each category card that was sent back with words, its saved words (`docs/game-rules.md` §8.6). Empty at the start.

Never repair a save. A saved game that does not validate against its saved definition is discarded (section 8).

---

## 8. Save format

Save files use their own versioned envelopes. Autosave and restore are described in [AGENTS.md](../AGENTS.md), "Persistence". The writes of each entry run in call order, and a read waits for the writes before it; of the game saves still waiting, only the newest is written (`docs/adr/0047-moves-apply-at-once-and-save-in-the-background.md`).

- **Game save** (version 4): the full `LevelDefinition`, the `GameState`, and the generation metadata: the seed, `difficulty` (`easy`, `medium`, `hard` or `custom`) and the generator version. The generator version is diagnostic only: it says which generator made the level, it must be a positive integer, and no code compares it. The metadata must agree with the level ID, and the saved definition and state must validate; otherwise the save counts as absent. A version-3 save is read with no saved words: its state gets an empty `savedWordIds` before it is validated. A version-2 save is read as a lock-free game with no saved words: its state gets empty `locks`, `collectedKeyIds` and `savedWordIds`. The next autosave writes version 4. Version-1 saves are discarded, and so is a save with no generation metadata (a shipped level's, from an older build). A generated level cannot be reloaded from a file, and a later generator or word-bank update must not change a game in progress (`docs/adr/0005-save-the-full-level-definition.md`).
- **Custom settings**: key `@solitaire-associations/custom-settings`, a version-1 envelope holding the twelve values of `docs/generation.md` §2.1, read field by field: a missing or invalid field takes its starting value and the others are kept, so a new setting needs no version bump. A missing, corrupt or other-version entry reads as the starting values.
- **Advanced settings**: key `@solitaire-associations/options`, a version-1 envelope with one value per option (`docs/game-rules.md` §12.4), the vibration strength (`off`, `light`, `medium` or `strong`, default `light`) and one field per sound of the sound menu, such as `winSound` (`classic`, `marimba` or `mix`, also `kalimba` for `placeSound`, but `chord` or `hop` for `foundationSound`, with the default of its row in that table), among them; it holds no player setting, and a stored `wordBank`, `boardStyle` or `sound…` field, such as `soundWin`, is ignored. It is read field by field: a missing, wrong-typed or out-of-range field takes its default and the other fields are kept, so a new option needs no version bump. The repository checks the generation and gameplay fields and carries every other field as it is; the presentation checks its own (ADR-0046). A field of no option, such as `boardStyle`, goes at the next change on the Advanced settings screen. A missing, corrupt or other-version entry reads as all defaults.
- **Player settings** (Sound, Drag help, Language, Word bank and Theme): key `@solitaire-associations/player-settings`, a version-1 envelope holding `soundEnabled`, `dragHelpEnabled`, `language` (`de` or `en`), `wordBank` (a bank id of section 10) and `themeId` (a theme id of at most 64 characters, or `null`), read field by field: a missing or invalid field takes its default (sound on, drag help on, `de`, `german-huge`, `null` for the default theme). A `wordBank` that is not a bank of the stored `language` reads as that language's default bank, so the bank always matches the language (ADR-0031). The application keeps `themeId` as it is; the presentation shows the default theme for an id it does not ship. A missing, corrupt or other-version entry reads as all defaults. Every build reads and writes it. A `boardStyle` that an older build saved in it is ignored.
- **Retired progress entry**: key `@solitaire-associations/progress` once held completed-level progress. Nothing reads or writes it now; an old entry on a phone is harmless (`docs/adr/0026-generated-levels-are-the-only-levels.md`).

Save envelopes are versioned. Never repair a save by hand.

The practice table of the Throw lab (`docs/game-rules.md` §12.4) is never saved: its level ID is `practice`, it is not a generated level, and no load by ID finds it.

---

## 9. Generated levels

A generated level is a normal `LevelDefinition`. It must pass every rule in section 5, plus the rules below. The algorithm is in `docs/generation.md`.

### 9.1 Fields

| Field | Generated value |
|---|---|
| `id` | `gen-<mode>-<seed>`, e.g. `gen-hard-2847193`. `<mode>` is `easy`, `medium`, `hard` or `custom` (the Custom settings of `docs/generation.md` §2.1); `<seed>` is a non-negative 32-bit integer in decimal. For a difficulty, the same word bank, generator version and avoided categories make the ID rebuild exactly the same level (section 9.4); a custom ID does not hold its settings, so it never rebuilds. |
| `name` | `Easy`, `Medium` or `Hard`; `Custom` for a custom level. |
| `moves` | `ceil(solutionLength × (1 + slack))`, with the config's slack. |
| `foundationSlots` | 4 for every difficulty; the setting's value for a custom level. |
| `categories` | Chosen from the word bank until the cards fill the tableau and at least `drawPile.min` draw pile cards (Easy 40, Medium and Hard 50). Each category's `requiredCount` is drawn at random from 3 to 9, capped at the words its bank category has. |
| `cards` | IDs follow section 6: `category-<categoryId>` and `word-<categoryId>-<slug>`. |
| `tableau`, `drawPile` | From the generator's reverse construction. Face states follow section 5.4. The tableau has the fixed layout of section 9.2. |

### 9.2 Difficulty

| Knob | Easy | Medium | Hard |
|---|---|---|---|
| Categories | as many as it takes, about 9 | about 11–12 | about 12–13 |
| Words per category (`requiredCount`), random per category | 3–9 | 3–9 | 3–9 |
| Rarest word rating (`maxWordRating`, section 10.4) | 1 | 2 | 3 |
| Cards (Σ (1 + `requiredCount`)) | at least 58 | at least 75 | at least 75 |
| Foundation slots | 4 | 4 | 4 |
| Tableau columns | 4 | 5 | 5 |
| Face-down cards per column, left to right | 2, 3, 4, 5 | 2, 3, 4, 5, 6 | 2, 3, 4, 5, 6 |
| Tableau cards (face-down + one face-up per column) | 18 | 25 | 25 |
| Draw pile size (cards − tableau cards) | ≥ 40 | ≥ 50 | ≥ 50 |
| Recycles in the solution | 0–1 | 0–1 | 1 |
| Category mixing (adjacent tableau pairs of different categories) | ~45% | ~55% | ~80% |
| Slack over the solution length | +60% | +35% | +10% |
| Max extra moves over the lower bound (`maxExtraMoves`) | 0 | 0 | 0 |
| Minimum solution length (`minSolutionLength`, a filter) | 0 | 0 | 0 |
| Locks (`locks`) | 0 | 1–2 | 3–4 |
| Keys per lock (`keysPerLock`) | – | 1–2 | 1–3 |

**Layout.** Column `i` (0-based, left to right) starts with `firstColumnFaceDown + i` face-down cards (2 for every difficulty) and exactly one face-up card on top. With 5 columns, the left-most column holds 2 face-down cards and the right-most holds 6. A generated level whose tableau differs from this shape is rejected (the `layout` knob).

The values live in one config object, `DIFFICULTY_CONFIG` in `src/domain/generation/difficulty-config.ts`, and are tuned after playtesting. Change this table when the config changes. The mixing band is the target ±15 percentage points. The draw pile counts every card in it, category cards included. Categories are added until it reaches its minimum, so it ends at most 8 cards above it (the last category can overshoot); there is no ceiling. The category count is not a knob: it follows from the drawn word counts. The config also holds the generator's steering chance for draws (0.6, 0.2 and 0.1), which is not measured on the level (see `docs/generation.md`). Custom levels take their config from `customConfig` instead (`docs/generation.md` §2.1).

### 9.3 Solvability

- The generator returns a solution with every level.
- A level is accepted only when replaying that solution from `initializeGameState(level)` validates every action and reaches `LEVEL_COMPLETED` with `movesUsed <= moves`.
- The solution stays within the difficulty's `maxExtraMoves` of the lower bound `Σ (1 + requiredCount) + draws + recycles`. With `maxExtraMoves = 0`, the solution equals the lower bound. The solution is also at least `minSolutionLength` actions long.
- Each seed gets up to 5 construction attempts, then up to 50 seeds are tried per request. Easy saves the first accepted level; Medium and Hard solve up to 10 and save the most interesting; if no seed is accepted, the app shows the "level could not be loaded" error. A Custom request tries seeds for 5000 ms instead and fails with `CustomGenerationTimedOutError`, naming the most-missed check, only when it made no level (`docs/generation.md` §4).
- Every tableau column of a generated level starts with the layout of section 9.2: `firstColumnFaceDown + i` face-down cards under one face-up card.

### 9.4 Rules

- Generated levels are never written to a file. They exist in memory and in the save envelope only.
- The same seed, mode, word bank and generator version always give the same level. The domain never calls `Math.random`; the seed comes from the application layer.
- To vary the categories, a new request passes the saved level's categories as `avoid`. The generator leaves them out unless the rest of the bank cannot reach the card target; then it ignores `avoid` for that level.
- So the ID alone does not always rebuild the same level: the result also depends on the previous level. The first opening of a new game comes from memory and does not depend on the save (`docs/generation.md` §4). The save stores the full definition, so this only matters for a later opening without a matching save, and then the game starts fresh anyway. A custom level has no fresh start: on a later opening without its save it cannot be loaded.
- A generated level never combines two categories marked `neverTogether` in the word bank.

---

## 10. Word bank

**Location:** `src/infrastructure/data/`: `word-bank.json` (English, small), `word-bank-large.json`, `word-bank-huge.json`, and in German `word-bank-de.json`, `word-bank-de-large.json` and `word-bank-de-huge.json`, each loaded by its own `JsonWordBankRepository` and validated on load. Each file names its `language`. The catalog `src/application/player-settings/word-banks.ts` lists the bank ids (`german`, `german-large`, `german-huge`, `english`, `english-large`, `english-huge`) with their language; `defaultBankFor` there gives a language's default, its huge bank (`docs/adr/0059-players-start-with-the-huge-word-bank.md`), and a new bank is one JSON file plus one catalog entry. The **Language** and **Word bank** player settings pick the bank for the next request (`docs/game-rules.md` §12.7). Each German bank has the same category IDs, word counts and `neverTogether` pairs as the English one of its size, with translated names and words, so a change goes into both. The large and huge banks grew from the small English bank and the levels files in `word-sources/en/`, then were edited by hand; do not import those files into them again. The large bank is a part of the huge one, with the same words and `neverTogether` pairs, and every category of both has at least 5 words (`docs/adr/0055-english-has-small-large-and-huge-word-banks.md`). Extend a bank with `npm run import:word-bank` (`docs/generation.md` §8).

### 10.1 Schema

```ts
type WordBankCategory = {
  id: string;        // kebab-case, becomes the CategoryId
  name: string;      // plural noun, title case
  words: string[];   // at least 3; aim for 9 or more
};

type WordBank = {
  version: number;
  language: 'de' | 'en';  // the language of the words; picks the word rule
  categories: WordBankCategory[];
  neverTogether: [string, string][];  // pairs of category IDs
};
```

### 10.2 Example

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

### 10.3 Validation

- `categories` has at least 21 entries, a little more than Medium and Hard need at their largest (75 cards with every category at 3 words, so 19), and the bank aims for about 30.
- Category IDs are unique, non-empty and kebab-case. Category names are unique and non-empty.
- Every category has at least 3 words, the fewest a generated category uses. Each word is non-empty plain text of the bank's language, one or two words.
- Word text is unique **across the whole bank**, ignoring case. A word slug (`word-<categoryId>-<slug>`) is unique within its category.
- Every `neverTogether` entry names two different existing categories.
- After applying `neverTogether`, the bank still allows at least 21 categories to be picked together.
- Errors are structured issues, like the level validator's. An invalid shipped bank is a test failure.
- `validateWordBank(raw: unknown)` reads the language from the file and returns `{ ok: true, wordBank }` or `{ ok: false, issues }`. It checks untrusted data, so it also rejects a bank that is not an object, a `version` that is not a positive integer, and fields of the wrong type.
- "Plain text, one or two words" means letters only, with at most one space or hyphen between the two parts. English (`en`) allows ASCII letters; German (`de`) also allows `ä ö ü Ä Ö Ü ß`. A bank whose `language` is missing or is not `de` or `en` is rejected.
- Category IDs and names are compared exactly. Only word text is compared ignoring case.
- A word's slug is its text in lower case with the space replaced by a hyphen (`Ice Cream` → `ice-cream`).

### 10.4 Word ratings

`src/infrastructure/data/word-ratings-en.json` and `word-ratings-de.json` rate every category name and word, one file per language for all its banks: `categories.<categoryId>` holds `name`, a rating, and `words`, the words listed under `1`, `2` or `3`.

| Rating | An adult speaker of the language |
|---|---|
| 1 | Knows the word and sees at once that it belongs to the category. |
| 2 | Has probably heard it, or needs a moment to place it. |
| 3 | Knows it only with an interest in the subject. |

- A word is rated inside its category, so a common word in a specialist sense is rare (`Dip` in Geology). Each language is rated on its own: `Fly agaric` is 3, `Fliegenpilz` is 1.
- `rateWordBank` attaches the ratings when a bank loads. A bank with an unrated name or word is invalid; a rating for a word no bank has is a test failure.
- To correct a rating, move the word to another list. The generator uses the ratings through `maxWordRating` (section 9.2).
