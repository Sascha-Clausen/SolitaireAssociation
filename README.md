# Solitaire Associations

Solitaire Associations is a portrait iPhone solitaire and word-association game. Move cards
between tableau columns, activate category cards in the foundation, and assign the matching
words to complete each category before you run out of moves. Pick Easy, Medium or Hard and the
app builds a new level on the phone.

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
npm run test:generation # 500-seed generator sweep per difficulty
npm run import:word-bank -- <levels.txt> [--write] # merge a levels file into the word bank (docs/generation.md §8)
npm run test:coverage  # Jest with per-layer thresholds
node scripts/coverage-by-layer.mjs # per-layer summary after a coverage run
npm run typecheck      # tsc --noEmit
npm run lint           # expo lint
npm run format         # Prettier
npx expo-doctor        # dependency and config check
npx expo export --platform ios  # bundle check
```

## Project structure

```text
src/app/             Expo Router routes only
src/presentation/    screens, components, hooks, selectors, theme, strings
src/application/     GameSession, use cases, repository ports
src/domain/          entities, rules, reducer, validators, level generator
src/infrastructure/  word bank and level JSON, AsyncStorage repositories, composition root
tests/               domain, application, presentation, gameplay, support
docs/                rules, level format, generator, architecture, history
```

## Architecture

Dependencies point inward. The domain is pure TypeScript game logic; the application layer
orchestrates it through `GameSession` and repository ports; infrastructure supplies the word
bank, the level files and AsyncStorage; presentation renders view models.

```text
Presentation ──> Application ──> Domain
     │                              ▲
     └──────────> Infrastructure ───┘
```

- The domain has no React Native, Expo, or storage imports. Architecture tests enforce this.
- Every player action goes through `GameSession`, which autosaves after each applied action.
- Levels are generated from a seed. Each one is accepted only after its own solution replays
  through the engine within the move budget.
- The three handcrafted levels, the level select and completion progress are dormant: kept, wired
  and tested, but not shown.

## How to play

- Pick a difficulty on the home screen. **Continue** resumes the game in progress.
- **Restart level** plays the same level again. **New level** (game menu or win screen) builds another at the same difficulty.
- Tap a card to select it, then tap a column or a foundation slot to move it there. Only the selected card is highlighted.
- Or drag a face-up card (with the cards above it) onto a column or a foundation slot. Letting go anywhere else puts it back.
- Complete every category: activate its category card, then assign its words.
- Moves are limited. When you run out, you can take five more.

## Documentation

- [Game rules](docs/game-rules.md)
- [Level format](docs/level-format.md)
- [Level generation](docs/generation.md)
- [Architecture and decisions](docs/architecture.md)
- [Delivery history](docs/history.md)
