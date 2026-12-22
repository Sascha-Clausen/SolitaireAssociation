# ADR-0028: One background pans behind the screens

- **Status:** Amended by ADR-0033 and ADR-0041
- **Decided:** 2026-12-18, by Erik
- **Origin:** SOL-47, the pull request that adds the pan
- **Bounded context:** Presentation

## Context

Going from the start screen into a game, or back, cut from one meadow to an identical meadow: every screen drew its own opaque copy of the theme's background (`ThemedScreen`), so a sliding screen never showed the one below. Erik wants the move between screens to feel like a camera moving over one landscape.

## Decision

- The theme's background is drawn once, in the root layout, behind a transparent `Stack`. Screens and the stack's content style draw no background of their own.
- Every push and every Back slides the screens one screen width (`slide_from_right`, so Back slides the other way) and scrolls the background a third of a screen width the same way (parallax). Opening pans right, Back pans left.
- The background's position follows the stack depth, not the number of transitions: the start screen is depth 0 and every other screen is depth 1. A replace at depth 1 (Generate, Next level, New level) leaves the background where it is, and the start screen always shows the same stretch of landscape.
- The pan follows the route, never the navigator's internals: the root layout reads the path, and the background animates its own offset with Reanimated over the stack's slide time (400 ms, ease in and out). There is no Reduce Motion handling (ADR-0025) and no Developer option for the pan.
- A theme's `Background` is drawn in a container one third wider than the screen and must be seamless across that width. A flat theme (Classic Felt) ignores the pan; it has nothing to show.

## Consequences

- A new theme draws its art for the wider container, or it stays flat.
- A screen never paints an opaque fill over the root background, or the pan is hidden. A screen that needs one (a dialog backdrop) is a modal, not a stack screen.
- A new route at a depth other than 0 or 1 changes the depth rule and needs a new ADR.
- The offset is timed, not read from the native transition, so a changed slide time on a new Android version can drift a few frames; the constants in `src/presentation/navigation/screen-transition.ts` are the one place to retune.
- Next level and New level keep the stack's default animation through a `replaced` route parameter on the new game, cleared when its transition ends so Back from it slides. Back with no history replaces the screen with the start screen, which enters with the pop animation (`animationTypeForReplace`), so it slides and pans like Back.

## Rules

- `docs/game-rules.md` §12.8, `docs/ui.md` §2 and §6.
