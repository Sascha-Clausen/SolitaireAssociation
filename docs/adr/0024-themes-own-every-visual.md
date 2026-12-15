# ADR-0024: Themes own every visual; the game never depends on the look

- **Status:** Accepted
- **Decided:** 2026-12-15, by Erik
- **Origin:** SOL-31, the pull request that adds themes
- **Bounded context:** Presentation

## Context

Erik wants to ship several designs and let players switch between them. The first is a sunny meadow mockup; a Cozy Felt redesign (SOL-29) is to become another. Before this change every component imported fixed color tokens and wrote translucent colors inline, so a second design meant editing every component again, and two restyles in flight edited the same files.

## Decision

- A theme (`src/presentation/themes/`) is a `Theme` value: colors by role, font roles with their files and fallbacks, radii, shadows and the background art. It holds no rule, no layout measure and no game state.
- Every screen and component takes its colors, fonts, radii and shadows from the current theme through `useTheme()` or `useThemedStyles(makeStyles)`. None writes a color literal or imports the classic tokens; an architecture test enforces both.
- Layout (card size, strips, spacing, pile positions) and behavior are shared by all themes. A theme changes how the board looks, never where things are or what a tap does.
- The chosen theme is a player setting, stored as an opaque id. The application never lists themes; the presentation resolves the id and falls back to the default theme for an unknown one, so removing a theme never breaks a save.
- Fonts load per theme; until they load, or if they fail, the theme's system-font fallbacks apply, so no screen waits on a font.
- The 3D board keeps its own look for now; a theme does not reach the Three.js scene.

## Consequences

- A new design is one theme file or folder plus one entry in `THEMES`; the registry test checks it fills every role.
- A component that needs a new color adds a role to `ThemeColors` and a value in every theme, never a literal.
- A new layout element shared by the mockups (such as the Settings button) goes into the shared components, styled through roles.
- Restyling the 3D board per theme needs a new decision on how a theme reaches the scene.

## Rules

- `docs/game-rules.md` §12.7, `docs/level-format.md` §10, `docs/ui.md` §6.
