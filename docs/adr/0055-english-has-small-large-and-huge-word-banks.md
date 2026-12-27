# ADR-0055: English has a small, a large and a huge word bank

- **Status:** Amended by ADR-0059
- **Decided:** 2026-12-23, by Erik
- **Origin:** the PR that adds `word-sources/`
- **Bounded context:** Level generation

## Context

The hand-written bank repeats itself quickly. Two levels text files hold far more categories, and Erik asked for two further banks, "large" and "huge", made from them.

## Decision

- The levels text files are kept unchanged in `word-sources/<language>/`, as the input of `npm run import:word-bank`.
- The huge bank starts as the small English bank with `First341Levels.txt` imported, the large bank as the small one with `First50Levels.txt`. The import is only the start: both are then edited by hand, because the source repeats categories, holds fragments and tags pictures, not words.
- The large bank is a part of the huge one: the same categories, words and `neverTogether` pairs. An edit goes into both.
- A category of these banks has at least 5 words. Two categories that share a word in the source file, that a player could mix up in either language (`Krebs` is a star sign and an animal), or of which one has the other's name as a word are `neverTogether`.
- The small bank is unchanged and stays the English default. Large and huge are choices of the **Word bank** player setting.

## Consequences

- Do not import a source file into its bank again: it would bring back the categories and words the edits removed.
- German has the same three banks. Each mirrors the English one of its size: the same category IDs, word counts and `neverTogether` pairs, so an edit goes into both languages. Where a word has no good translation (wordplay, a clash with another German word, too long for a card), the German word is another one that fits the category.
- The long-word check of ADR-0021 and ADR-0049 covers every bank. The split points of the words only these two banks have are in `word-splits-large-banks.ts` and `word-splits-large-german-banks.ts`; a word spelled the same in both languages has one split point.

## Rules

`docs/level-format.md` §10, `docs/game-rules.md` §12.7, `docs/generation.md` §8.
