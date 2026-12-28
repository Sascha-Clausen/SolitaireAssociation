# Architecture decision records

Each ADR records one decision that shapes later work: the context, the decision in the game's own terms, and what it means for the code. The rule docs in `docs/` say what the code does now. An ADR says why, and what would have to change for the decision to change. Read this index first, and open the ADR for an area before changing it.

## When to write one

In the PR that makes the decision, write an ADR when the decision:

- chooses between alternatives that a later change could reverse by mistake;
- sets a rule an agent could plausibly break;
- fixes a constraint that outlives the PR.

Routine features, visual changes and bug fixes need no ADR. Their rules go into the rule docs.

## How to write one

1. Take the next free number and name the file `NNNN-kebab-title.md`.
2. Use the template below.
3. Point to the rule sections it governs, as `docs/game-rules.md` §8.2 for example.
4. Never rewrite an accepted ADR. To change a decision, add a new ADR and set the old one's status to `Superseded by ADR-NNNN`.

## Template

```markdown
# ADR-NNNN: <the decision, in the game's words>

- **Status:** Accepted
- **Decided:** <date and who decided, or "early phases">
- **Origin:** <PR number, or a git log path>
- **Bounded context:** <Game play, Level generation, Persistence, Presentation, Platform or Delivery workflow>

## Context

<The forces: what the game needs, and what goes wrong without the decision.>

## Decision

<The decision as statements the code must keep. Name the invariant it protects.>

## Consequences

<What the next change must do, and must not do.>

## Rules

<The rule sections this governs.>
```

## Index

| ADR | Status | Bounded context | Decision |
|---|---|---|---|
| [0001](0001-record-decisions-as-adrs.md) | Superseded by ADR-0019 | Delivery workflow | Decisions go to ADRs; the docs hold the current state only |
| [0002](0002-layers-point-inward.md) | Accepted | All (structure) | The domain is pure; layers point inward; the engine validates, then reduces |
| [0003](0003-quick-play-and-dormant-levels.md) | Superseded by ADR-0026 | Level generation | Quick play generates every level; shipped levels stay dormant |
| [0004](0004-deterministic-generation-proven-by-replay.md) | Accepted | Level generation | Generated levels are deterministic, versioned and proven by replay |
| [0005](0005-save-the-full-level-definition.md) | Accepted | Persistence | The game save holds the full level definition |
| [0006](0006-solver-based-candidate-selection.md) | Amended by ADR-0052 | Level generation | Candidate levels are scored by a progress-only solver |
| [0007](0007-incorrect-association-costs-a-move.md) | Accepted | Game play | An incorrect association is a valid attempt that costs a move |
| [0008](0008-undo-as-snapshot-stack.md) | Accepted | Game play | Undo is an in-memory stack of card-movement snapshots |
| [0009](0009-category-cards-cap-their-column.md) | Accepted | Game play | A category card caps its tableau column |
| [0010](0010-tap-and-drag-build-the-same-action.md) | Accepted | Presentation | Tap and drag build the same action; selection is presentation state |
| [0011](0011-development-only-tuning.md) | Superseded by ADR-0015 | Application, presentation | Development-only tuning is gated by `__DEV__` and read when work starts |
| [0012](0012-player-settings-and-sound.md) | Amended by ADR-0027, ADR-0039 and ADR-0043 | Presentation, persistence | Player settings are separate; sound is presentation-only |
| [0013](0013-offline-expo-go-on-android.md) | Accepted | Platform | An offline app for an Expo Go phone, with no backend or third-party SDKs in the MVP |
| [0015](0015-development-tools-in-preview-bundles.md) | Superseded by ADR-0040 | Presentation, delivery workflow | Development tools are on in development builds and in preview bundles built with `EXPO_PUBLIC_DEV_TOOLS=1` |
| [0016](0016-pull-request-previews-in-expo-go.md) | Superseded by ADR-0020 | Delivery workflow | Each pull request is previewed in Expo Go as an EAS Update on its own branch |
| [0017](0017-3d-board-on-three-and-expo-gl.md) | Superseded by ADR-0045 | Presentation, platform | The 3D board is a second look of the board, drawn with Three.js on expo-gl |
| [0018](0018-presentation-reaches-the-application-through-app-services.md) | Amended by ADR-0040 | All (structure) | Presentation reaches the application only through `AppServices`; infrastructure has no React |
| [0019](0019-jira-tracks-tasks-and-plans.md) | Superseded by ADR-0032 | Delivery workflow | Jira project SOL tracks tasks and plans; git keeps decisions and the current state |
| [0020](0020-android-previews-automatic-ios-on-demand.md) | Amended by ADR-0040 | Delivery workflow | Android previews publish on every pull request and master commit; iOS previews publish on demand |
| [0021](0021-long-card-words-split-at-hand-picked-points.md) | Amended by ADR-0035, ADR-0049 | Presentation | A long card word splits at a hand-picked point, never inside a word by chance |
| [0022](0022-forgiving-drag-throw-and-near-misses.md) | Accepted | Presentation | A drag helps the player aim: the pile under the finger wins, tableau aim is legal-only, foundation aim is by position |
| [0023](0023-selectable-word-banks.md) | Amended by ADR-0027 | Level generation, Presentation | Several word banks ship; the choice is a player setting (ADR-0027) |
| [0024](0024-themes-own-every-visual.md) | Accepted | Presentation | Themes own every visual; components take colors, fonts and art from the current theme |
| [0025](0025-no-screen-reader-or-reduce-motion-support.md) | Accepted | Presentation | The game has no screen reader or Reduce Motion support |
| [0026](0026-generated-levels-are-the-only-levels.md) | Amended by ADR-0048 and ADR-0056 | Level generation | Generated levels are the only levels; no shipped levels, level select or completion progress |
| [0027](0027-player-settings-live-in-the-settings-sheet.md) | Amended by ADR-0029, ADR-0030, ADR-0031 and ADR-0057 | Presentation, Persistence, Level generation | Every player setting, the word bank included, lives in the Settings sheet; a bank change applies to the next game |
| [0028](0028-one-meadow-pans-behind-the-screens.md) | Amended by ADR-0033 and ADR-0042 | Presentation | One background pans behind transparent screens; its position follows the stack depth |
| [0029](0029-settings-open-only-from-the-start-screen.md) | Amended by ADR-0030 | Presentation | The Settings sheet opens only from the start screen; the game screen has no Settings button |
| [0030](0030-settings-is-a-route-that-slides-in.md) | Amended by ADR-0057 | Presentation | Settings is the `/settings` route that slides in from the right like Developer options; the modal sheet is gone |
| [0031](0031-german-is-the-default-language.md) | Amended by ADR-0038, ADR-0040 and ADR-0059 | Presentation, Persistence, Level generation | German is the default language; Language is a player setting that switches at once, and a word bank belongs to one language |
| [0032](0032-agents-create-tickets-only-when-asked.md) | Accepted | Delivery workflow | Agents create SOL tickets only when the user explicitly asks; without a ticket the plan stays in the conversation |
| [0033](0033-js-stack-keeps-the-leaving-screen-mounted.md) | Amended by ADR-0042 | Presentation | The JavaScript stack slides the screens, so the leaving screen stays on screen until its slide ends; Back is the exact reverse |
| [0034](0034-3d-board-is-shelved.md) | Superseded by ADR-0045 | Presentation, Persistence | The 3D board is shelved: a development option only, kept compiling with its tests, and it gets no new features |
| [0035](0035-the-fitter-places-every-card-label-line-break.md) | Accepted | Presentation | The fitter, not Android, places every line break on a card label |
| [0036](0036-locked-cards-and-key-cards.md) | Accepted | Game play, Level generation, Persistence | A lock is a face-down card in the game state; keys come from the witness's timing; the save is version 3 |
| [0037](0037-stuck-players-send-a-category-back.md) | Accepted | Game play, Persistence, Presentation | A stuck player can send a category back to the draw pile; its words wait on the card; the save is version 4 |
| [0038](0038-custom-game-is-for-every-player.md) | Amended by ADR-0040 | Presentation, Delivery workflow | Custom game is a player feature in every build, in both languages |
| [0039](0039-sounds-come-in-banks.md) | Amended by ADR-0040, ADR-0060, ADR-0062, ADR-0063 and ADR-0064 | Presentation | Sounds come in banks that cover every cue; a development menu picks the bank of each sound; our own sounds are rendered from MIDI sources |
| [0040](0040-advanced-settings-are-for-every-player.md) | Amended by ADR-0045, ADR-0046 and ADR-0057 | Presentation, Persistence, Delivery workflow | Advanced settings are for every player in every build; there is no development-tools flag |
| [0041](0041-a-dragged-run-closes-around-the-grabbed-card.md) | Accepted | Presentation | A dragged run closes by transform only, around the grabbed card, so aiming and measuring never depend on the spacing |
| [0042](0042-the-game-screen-opens-before-its-level.md) | Amended by ADR-0048 | Presentation | A new game opens the game screen at once; the level is searched for there, behind a shuffle |
| [0043](0043-vibration-strength-is-an-advanced-setting.md) | Accepted | Presentation | The vibration strength is an advanced setting with four presets; Light is the default |
| [0044](0044-ci-runs-every-check-with-pinned-tools.md) | Amended by ADR-0054 | Delivery workflow | CI runs every check and only reports outdated Expo patches; actions and CLIs are pinned |
| [0045](0045-the-3d-board-is-removed.md) | Accepted | Presentation, Persistence, Platform | The 3D board is removed; the game has one board and no **Board** setting |
| [0046](0046-visual-options-belong-to-the-presentation.md) | Accepted | Presentation, Persistence | The application defines the generation and gameplay options; drag, motion, haptics and sound options belong to the presentation, in the same store and saved entry |
| [0047](0047-moves-apply-at-once-and-save-in-the-background.md) | Accepted | Persistence | A move is applied in memory and never waits for storage; each entry has one ordered write queue |
| [0048](0048-a-new-game-opens-from-memory.md) | Accepted | Persistence | A new game is held in memory until the first session opens it, and is handed out once |
| [0049](0049-a-card-word-splits-before-it-shrinks-too-far.md) | Accepted | Presentation | A card word splits at its hand-picked point once it would shrink below an adjustable limit, 80% by default, when that draws it larger |
| [0050](0050-the-greeting-is-german-in-every-language.md) | Amended by ADR-0051 | Presentation | The start screen greets in German under the Settings button, in Dancing Script, in every language and theme |
| [0051](0051-the-greeting-stands-on-the-settings-screen.md) | Accepted | Presentation | The greeting stands on the Settings screen, above the title, not on the start screen |
| [0052](0052-each-difficulty-picks-its-level-its-own-way.md) | Accepted | Level generation | Easy plays the first level made; Medium and Hard prefer levels the near-random solver cannot solve |
| [0053](0053-rated-words-keep-easy-games-familiar.md) | Accepted | Level generation | Words are rated 1 to 3 per language during development; Easy uses 1, Medium up to 2, Hard and Custom all |
| [0054](0054-ci-spends-few-actions-minutes.md) | Accepted | Delivery workflow | CI is one job per pull request push; sweeps run when level generation changes; master is checked by hand |
| [0055](0055-english-has-small-large-and-huge-word-banks.md) | Amended by ADR-0059 | Level generation | English has a small, a large and a huge word bank, the last two grown from the files in `word-sources/` and edited by hand; German mirrors all three |
| [0056](0056-the-throw-lab-plays-a-fixed-practice-level.md) | Accepted | Presentation | The Throw lab, in every build, plays one hand-made practice table that only its own session loads and that is never saved |
| [0057](0057-drag-help-and-word-bank-are-on-advanced-settings.md) | Accepted | Presentation, Persistence | Drag help and Word bank are shown, and reset, on the Advanced settings screen but stay player settings |
| [0058](0058-tablets-scale-the-whole-board.md) | Accepted | Presentation | A tablet scales the whole board from its width and height; card words ignore the phone's font size |
| [0059](0059-players-start-with-the-huge-word-bank.md) | Accepted | Presentation, Persistence | The huge word bank is each language's default, named apart from the catalog order; saved banks stay |
| [0060](0060-eight-sounds-start-with-marimba.md) | Superseded by ADR-0062 | Presentation | Eight sounds default to Marimba and the seven card-handling ones to Classic; saved choices stay |
| [0061](0061-every-difficulty-has-four-foundation-slots.md) | Accepted | Level generation | Easy, Medium and Hard have four foundation slots; Easy has four columns, Medium and Hard five |
| [0062](0062-every-sound-but-draw-starts-with-the-mix.md) | Amended by ADR-0063 and ADR-0064 | Presentation | A third bank blends Classic and Marimba and is the default of every sound but Draw, which starts on Classic; earlier saved choices are not read |
| [0063](0063-a-foundation-placement-has-its-own-sound.md) | Amended by ADR-0064 | Presentation | A category or word placed in a foundation slot plays its own sound, Chord or Hop, made from Category and kept out of the banks; Place gets a softer, higher Mix, Duo, and a Kalimba version |
| [0064](0064-the-default-sounds-share-one-finish-and-room.md) | Accepted | Presentation | Every Mix sound, both Foundation versions, Kalimba and Draw's Classic get the same filters and the same tiny room when they are rendered |
