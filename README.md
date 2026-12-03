# Solitaire Associations

Solitaire Associations is a portrait iPhone solitaire and word-association game. Move cards
between tableau columns, activate category cards in the foundation, and assign the matching
words to complete each category before you run out of moves.

## Requirements

- Node >= 22.13 and npm
- Expo Go on a physical iPhone
- No backend and no account

## Getting started

```bash
npm install
npx expo start
```

Scan the QR code with Expo Go. If the iPhone cannot reach the LAN, use `npx expo start --tunnel`.

## Commands

```bash
npm test               # Jest
npm run test:coverage  # Jest with per-layer thresholds
npm run typecheck      # tsc --noEmit
npm run lint           # expo lint
npm run format         # Prettier
npx expo-doctor        # dependency and config check
npx expo export --platform ios  # bundle check
```

`node scripts/coverage-by-layer.mjs` prints coverage per layer after a coverage run.

## Project structure

```text
src/app/             Expo Router routes only
src/presentation/    screens, components, hooks, selectors, theme, strings
src/application/     GameSession, use cases, repository ports
src/domain/          entities, rules, reducer, validators
src/infrastructure/  level JSON, AsyncStorage repositories, composition root
tests/               unit, integration, components, fixtures, fakes
docs/                rules, level format, implementation plan, phase plans
```

## Architecture

Dependencies point inward. The domain is pure TypeScript game logic; the application layer
orchestrates it through `GameSession` and repository ports; infrastructure supplies the level
files and AsyncStorage; presentation renders view models.

```text
Presentation ──> Application ──> Domain
     │                              ▲
     └──────────> Infrastructure ───┘
```

- The domain has no React Native, Expo, or storage imports. Architecture tests enforce this.
- Every player action goes through `GameSession`, which autosaves after each applied action.
- Components render view models and never decide whether a move is legal.

## How to play

- Tap a card to select it.
- Tap a column or a foundation slot to move it there. Only the selected card is highlighted.
- Complete every category: activate its category card, then assign its words.
- Moves are limited. When you run out, you can take five more.

## Documentation

- [Game rules](docs/game-rules.md)
- [Level format](docs/level-format.md)
- [Implementation plan](docs/implementation-plan.md)
- [Phase 8 plan](docs/phase-8-implementation-plan.md)

## Status

MVP scope: three levels, offline play, autosave and resume, selection highlights, light
animations that respect Reduce Motion, haptics, and VoiceOver labels.

Out of scope: sound, drag-and-drop, undo, hints, ads, and store builds.
