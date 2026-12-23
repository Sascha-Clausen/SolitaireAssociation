# ADR-0051: English has a small, a large and a huge word bank

- **Status:** Accepted
- **Decided:** 2026-12-23, by Erik
- **Origin:** the PR that adds `word-sources/`
- **Bounded context:** Level generation

## Context

The hand-written bank repeats itself quickly. Two levels text files hold far more categories, and Erik asked for two further banks, "large" and "huge", made from them.

## Decision

- The levels text files are kept unchanged in `word-sources/<language>/`, as the input of `npm run import:word-bank`.
- The large bank is the small English bank with `First50Levels.txt` imported into it; the huge bank is the small English bank with `First341Levels.txt` imported. The smaller file's category lines are all in the larger one.
- The small bank is unchanged and stays the English default. Large and huge are choices of the **Word bank** player setting.

## Consequences

- A bank is a generated result that may then be edited by hand. Importing its source file again can bring back a word an edit removed, so read the dry run first.
- German has only the small bank, which mirrors the small English one. A German large or huge bank is a catalog entry, a JSON file and the same mirror check.
- The long-word check of ADR-0021 covers the small banks only. The large and huge banks hold words without a split point, which can draw small on a card.

## Rules

`docs/level-format.md` §10, `docs/game-rules.md` §12.7, `docs/generation.md` §8.
