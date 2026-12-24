# ADR-0053: Rated words keep Easy games familiar

- **Status:** Accepted
- **Decided:** 2026-12-24, by Erik
- **Origin:** the PR that adds `word-ratings-en.json` and `word-ratings-de.json`
- **Bounded context:** Level generation

## Context

The large and huge word banks hold many words few players know, and a level drew from all of them at every difficulty. The level numbers of the source files do not measure this: their share of rare words jumps once, near level 200, instead of growing.

How common a word is in written text was tried as the measure. It fails for German, where everyday compounds such as `Uhrzeiger` and `Babyflasche` are rare in text, and it cannot see that a common word has a specialist sense in its category.

## Decision

- Every category name and word has a rating from 1 (everyday) to 3 (specialist), judged inside its category.
- The ratings are made during development, by an AI model with word frequency as a cross-check, and shipped as data. The app never computes a rating.
- English and German are rated independently. A word and its translation may differ.
- The difficulty limits the rating: Easy 1, Medium 2, Hard 3. A Custom game uses every word.

## Consequences

- A new word needs a rating in its language's file, or its bank does not load.
- The ratings are not part of the bank files, so the small, large and huge bank of a language share one rating per word.
- A rating is a judgement. Correct one by hand when players disagree with it.
- Easy sees fewer categories of the large and huge banks than Hard. Do not fill the gap by raising a limit; rate or add everyday words.
- Do not rate by word frequency or at runtime without a new ADR.

## Rules

`docs/level-format.md` §9.2 and §10.4, `docs/generation.md` §2 and §3.1.
