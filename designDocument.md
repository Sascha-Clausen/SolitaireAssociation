# Solitaire Associations
## Software Design Document & Implementation Plan

**Document version:** 2.0  
**Status:** Development specification  
**Target platform:** iOS (iPhone)  
**Development platform:** Windows 11  
**Runtime:** Expo Go  
**Framework:** React Native  
**Language:** TypeScript  
**Architecture:** Layered architecture, SOLID principles  
**Development methodology:** Test-Driven Development (TDD)

---

# 1. Project Overview

## 1.1 Objective

Develop a mobile solitaire game inspired by Solitaire Associations Journey.

The game combines traditional solitaire mechanics with word-association puzzles.

Players manipulate cards arranged in tableau columns, draw cards from a draw pile, uncover hidden category cards and assign word cards to their corresponding categories.

The application should reproduce the core mechanics of the reference game while providing an architecture that supports additional levels, mechanics and features.

## 1.2 Technical Objectives

- Run on an iPhone using Expo Go.
- Be developed entirely on a Windows PC.
- Use TypeScript throughout the application.
- Follow SOLID principles.
- Apply Test-Driven Development.
- Keep game logic independent of the UI framework.
- Support offline gameplay.
- Use data-driven level definitions.
- Support saving and restoring game progress.
- Be easy to extend with additional mechanics.

## 1.3 Development Philosophy

The application will be developed bottom-up.

Each layer must be implemented and tested before the next layer is introduced.

The development sequence is:

1. Development environment.
2. Domain entities and data models.
3. Domain services and game logic.
4. Application layer and use cases.
5. User interface.
6. Integration, persistence and polish.

The game engine must be fully playable through automated tests before the graphical interface is developed.

---

# 2. Functional Requirements

## 2.1 Game Concept

A level consists of:
- Multiple tableau columns containing word and category cards.
- A draw pile containing additional cards.
- A waste pile containing previously drawn cards.
- A limited number of foundation slots.
- A move budget.

The objective is to uncover category cards, move them to foundation slots and assign all associated word cards to their respective categories.

Each category requires four correctly assigned words.

A level is completed when all categories have been completed.

## 2.2 Card Types

There are two types of cards.

### Word Card

Represents an individual word belonging to a category.

Properties:
- Unique identifier.
- Word text.
- Associated category identifier.
- Visibility state.

Example:

    {
      "id": "word-001",
      "type": "word",
      "text": "Tulip",
      "categoryId": "flowers",
      "faceUp": true
    }

### Category Card

Represents a category that needs to be activated by moving it to a foundation slot.

Properties:
- Unique identifier.
- Category identifier.
- Category name.
- Visibility state.

Example:

    {
      "id": "category-card-001",
      "type": "category",
      "categoryId": "flowers",
      "name": "Flowers",
      "faceUp": true
    }

Category cards and word cards are both movable cards, but their legal destinations and interactions differ.

---

# 3. Game Board

## 3.1 Tableau

The tableau consists of multiple columns.

Each column contains an ordered collection of cards.

Cards may be face-down or face-up.

Rules:

1. Face-down cards cannot be moved.
2. Face-up cards can be moved individually.
3. Multiple consecutive face-up cards can be moved together as a stack.
4. A stack can only be moved if all its cards belong to the same category.
5. A card or stack can only be placed on a card belonging to the same category.
6. Any card or stack can be placed in an empty column.
7. Removing cards exposes the next card underneath, if applicable.
8. Moving a card or stack costs one move, regardless of the number of cards moved.

A stack consists of a selected face-up card and all cards positioned above it in the same column.

The engine must validate both the source stack and destination before allowing a move.

## 3.2 Draw Pile

The draw pile contains cards that have not yet been drawn.

Rules:

- The player can draw one card at a time.
- Drawing is allowed whenever the draw pile contains cards.
- Drawing transfers the top card to the waste pile.
- Drawing costs one move.

Both word cards and category cards may exist in the draw pile.

## 3.3 Waste Pile

The waste pile contains previously drawn cards.

Rules:

- Every drawn card remains visible.
- Cards overlap visually.
- Only the top card is accessible.
- The top card can be moved to a valid destination.
- The top card can be a word card or category card.
- Moving a card from the waste pile costs one move.

When the draw pile is exhausted, the waste pile can be recycled into the draw pile.

Recycling preserves the existing card order and costs one move.

The implementation must define the array orientation explicitly to prevent accidentally reversing the card order during recycling.

## 3.4 Foundation

The foundation contains a fixed number of category slots.

Each slot can hold:
- One category card.
- Zero to four assigned word cards.

Rules:

1. Category cards must be moved to a foundation slot before receiving words.
2. Category cards can be moved from the tableau or waste pile.
3. A category card can only be placed into an empty foundation slot.
4. Word cards can be assigned directly to the corresponding category card.
5. Only correct associations are accepted.
6. Incorrect assignments return the word card to its original position.
7. Each correctly assigned word increases the category progress.
8. A category is completed when four words have been assigned.
9. When completed, the category card and its four words disappear.
10. The foundation slot becomes available again.

The number of categories in a level may exceed the number of foundation slots.

Therefore, category activation and category completion must be independent operations.

## 3.5 Move Budget

Every player action costs one move.

Examples:

| Action | Move cost |
|---|---:|
| Draw card | 1 |
| Recycle waste pile | 1 |
| Move tableau card | 1 |
| Move tableau stack | 1 |
| Move waste card | 1 |
| Activate category | 1 |
| Correct word assignment | 1 |
| Incorrect word assignment | 1 |

When the move counter reaches zero, the player cannot continue normal gameplay.

Additional moves can be obtained through:
- Watching an advertisement.
- Using an available bonus.

The reward mechanisms are external to the core game engine.

The engine only needs to support granting additional moves.

---

# 4. Game States and Lifecycle

## 4.1 Game Status

The game has three primary states:

- PLAYING
- LEVEL_COMPLETED
- OUT_OF_MOVES

A level starts in PLAYING.

A completed level transitions to LEVEL_COMPLETED.

A level with no remaining moves transitions to OUT_OF_MOVES if it has not already been completed.

Receiving additional moves transitions OUT_OF_MOVES back to PLAYING.

## 4.2 Game Lifecycle

1. Load a level definition.
2. Validate the level configuration.
3. Initialize the game state.
4. Allow player actions.
5. Validate each action.
6. Update the game state.
7. Deduct moves.
8. Check category completion.
9. Check level completion.
10. Check remaining moves.
11. Continue, complete or offer additional moves.

---

# 5. Technical Architecture

## 5.1 Architectural Principles

Use a layered architecture with clear dependency boundaries.

The application consists of four primary layers:

### Domain Layer

Contains:
- Entities.
- Value objects.
- Domain rules.
- Domain services.
- Game state.

It must not depend on React Native, Expo, storage libraries or UI components.

### Application Layer

Coordinates gameplay operations.

Contains:
- Use cases.
- Application services.
- Action orchestration.
- Repository interfaces.

### Infrastructure Layer

Provides implementations for external dependencies.

Contains:
- Level loading.
- Local persistence.
- AsyncStorage integration.
- Random number generation if required.

### Presentation Layer

Responsible for the user interface.

Contains:
- React Native components.
- Screens.
- UI state management.
- Animations.
- User interactions.

## 5.2 Dependency Direction

Dependencies should point inward.

    Presentation
         |
         v
    Application
         |
         v
       Domain

    Infrastructure
         |
         v
       Domain

The domain layer must remain completely independent.

Infrastructure implementations are injected into the application layer through interfaces.

## 5.3 Proposed Folder Structure

    solitaire-associations/
    |
    +-- src/
    |   |
    |   +-- domain/
    |   |   |
    |   |   +-- entities/
    |   |   |   +-- Card.ts
    |   |   |   +-- WordCard.ts
    |   |   |   +-- CategoryCard.ts
    |   |   |   +-- Category.ts
    |   |   |   +-- FoundationSlot.ts
    |   |   |   +-- TableauColumn.ts
    |   |   |
    |   |   +-- value-objects/
    |   |   |   +-- CardId.ts
    |   |   |   +-- CategoryId.ts
    |   |   |   +-- GameStatus.ts
    |   |   |   +-- CardLocation.ts
    |   |   |
    |   |   +-- models/
    |   |   |   +-- GameState.ts
    |   |   |   +-- LevelDefinition.ts
    |   |   |
    |   |   +-- rules/
    |   |   |   +-- TableauMoveRule.ts
    |   |   |   +-- StackValidationRule.ts
    |   |   |   +-- AssociationRule.ts
    |   |   |   +-- AccessibilityRule.ts
    |   |   |   +-- FoundationRule.ts
    |   |   |   +-- CompletionRule.ts
    |   |   |
    |   |   +-- services/
    |   |       +-- GameEngine.ts
    |   |       +-- GameInitializer.ts
    |   |       +-- MoveValidator.ts
    |   |       +-- GameStateValidator.ts
    |   |
    |   +-- application/
    |   |   |
    |   |   +-- actions/
    |   |   |   +-- GameAction.ts
    |   |   |
    |   |   +-- use-cases/
    |   |   |   +-- DrawCard.ts
    |   |   |   +-- RecycleWaste.ts
    |   |   |   +-- MoveTableauCard.ts
    |   |   |   +-- MoveWasteCard.ts
    |   |   |   +-- ActivateCategory.ts
    |   |   |   +-- AssignWord.ts
    |   |   |   +-- GrantAdditionalMoves.ts
    |   |   |   +-- RestartLevel.ts
    |   |   |
    |   |   +-- ports/
    |   |       +-- LevelRepository.ts
    |   |       +-- GameRepository.ts
    |   |
    |   +-- infrastructure/
    |   |   |
    |   |   +-- repositories/
    |   |   |   +-- JsonLevelRepository.ts
    |   |   |   +-- AsyncStorageGameRepository.ts
    |   |   |
    |   |   +-- data/
    |   |   |   +-- levels/
    |   |   |       +-- level-001.json
    |   |   |       +-- level-002.json
    |   |   |
    |   |   +-- storage/
    |   |
    |   +-- presentation/
    |       |
    |       +-- screens/
    |       |   +-- GameScreen.tsx
    |       |   +-- LevelCompletedScreen.tsx
    |       |   +-- OutOfMovesScreen.tsx
    |       |
    |       +-- components/
    |       |   +-- WordCard.tsx
    |       |   +-- CategoryCard.tsx
    |       |   +-- Tableau.tsx
    |       |   +-- TableauColumn.tsx
    |       |   +-- DrawPile.tsx
    |       |   +-- WastePile.tsx
    |       |   +-- Foundation.tsx
    |       |   +-- FoundationSlot.tsx
    |       |   +-- GameHeader.tsx
    |       |
    |       +-- hooks/
    |           +-- useGame.ts
    |
    +-- tests/
    |   |
    |   +-- unit/
    |   |   +-- domain/
    |   |   +-- application/
    |   |
    |   +-- integration/
    |   |   +-- gameplay/
    |   |
    |   +-- components/
    |
    +-- docs/
    |   +-- design-document.md
    |   +-- game-rules.md
    |   +-- implementation-plan.md
    |
    +-- package.json
    +-- tsconfig.json
    +-- jest.config.ts
    +-- eslint.config.js

---

# 6. SOLID Principles

## 6.1 Single Responsibility Principle

Each class or module should have one reason to change.

Examples:

- AssociationRule validates word-category associations.
- StackValidationRule validates movable stacks.
- GameInitializer creates initial game states.
- GameStateValidator checks state consistency.
- GameScreen renders the game.

Avoid putting all game logic into one large GameEngine class.

The GameEngine may coordinate operations, but individual rules should have clearly defined responsibilities.

## 6.2 Open/Closed Principle

The system should support new mechanics through extension rather than requiring modifications to unrelated existing functionality.

Examples:

- Additional draw policies.
- Additional level configurations.
- New reward types.
- New association rules.
- Different game modes.

## 6.3 Liskov Substitution Principle

Different implementations of repository interfaces must be interchangeable.

For example, an in-memory test repository and a JSON-based level repository must satisfy the same contract.

## 6.4 Interface Segregation Principle

Prefer small interfaces.

Examples:

- LevelRepository.
- GameRepository.
- RandomNumberGenerator.

Avoid one large interface containing unrelated functionality.

## 6.5 Dependency Inversion Principle

Application services should depend on abstractions rather than concrete implementations.

Example:

AssignWord should not directly access AsyncStorage.

Dependencies should be passed through constructors or a composition root.

Avoid introducing a dependency injection framework unless the project actually needs one.

---

# 7. Domain Model and State Management

## 7.1 Card Model

Use a discriminated union to distinguish card types.

    type Card =
      | WordCard
      | CategoryCard;

Both card types have unique identifiers and category identifiers.

## 7.2 Card Locations

Cards can exist in several locations:

- Tableau column.
- Draw pile.
- Waste pile.
- Foundation.
- Removed from the game.

The location model should be explicit.

A central card registry should contain the card definitions, while the game state stores card IDs in the respective locations.

This avoids duplicating card objects during movement.

## 7.3 Game State

Proposed initial model:

    interface GameState {
      levelId: string;

      status: GameStatus;

      cards: Record<CardId, Card>;

      tableau: CardId[][];

      drawPile: CardId[];

      wastePile: CardId[];

      foundation: FoundationSlot[];

      movesRemaining: number;

      selectedCardId: CardId | null;
    }

The array ordering convention must be documented:

- Tableau: bottom card to top card.
- Draw pile: bottom to next drawable card.
- Waste pile: oldest to newest, with the last element accessible.

Foundation slots contain category card IDs and their assigned word IDs.

Removed cards must no longer appear in an active location.

## 7.4 Game Invariants

The GameStateValidator must enforce the following:

1. Every card has exactly one active location unless explicitly removed.
2. No card ID appears twice in the board.
3. Every card references an existing category.
4. Every category has the configured number of word cards.
5. A foundation slot contains at most one category card.
6. Assigned words must match the foundation category.
7. Assigned word cards cannot remain in the tableau or waste pile.
8. Only valid face-up stacks can be moved.
9. Moves remaining cannot be negative.
10. Completed categories must not retain cards in active locations.

These invariants should be covered by automated tests.

---

# 8. Game Engine and Actions

## 8.1 Command-Based Architecture

Represent player actions using a discriminated union.

Example:

    type GameAction =
      | { type: "DRAW_CARD" }
      | { type: "RECYCLE_WASTE" }
      | {
          type: "MOVE_TABLEAU";
          sourceColumn: number;
          destinationColumn: number;
          cardId: CardId;
        }
      | {
          type: "MOVE_WASTE";
          destinationColumn: number;
        }
      | {
          type: "ACTIVATE_CATEGORY";
          cardId: CardId;
          foundationSlot: number;
        }
      | {
          type: "ASSIGN_WORD";
          cardId: CardId;
          foundationSlot: number;
        }
      | {
          type: "GRANT_MOVES";
          amount: number;
        }
      | {
          type: "RESTART_LEVEL";
        };

The engine processes actions and returns a structured result.

## 8.2 GameEngine Responsibilities

- Validate actions.
- Execute legal movements.
- Update game state.
- Deduct moves.
- Handle incorrect associations.
- Complete categories.
- Check level completion.
- Detect exhausted moves.

The engine must not:
- Render components.
- Trigger animations.
- Access local storage.
- Communicate with advertising services.
- Depend on React hooks.

## 8.3 Move Validation

Every movement must pass through a centralized validation process.

Examples:

### Tableau movement

Validate:
- Source column exists.
- Selected card exists in source column.
- Selected card is face-up.
- Every card in the selected stack is face-up.
- Every card in the selected stack belongs to the same category.
- Destination column is valid.
- Destination is empty or its top card belongs to the same category.
- Source and destination are different.

### Waste movement

Validate:
- Waste pile is not empty.
- Only the top card is selected.
- Destination satisfies tableau stacking rules.

### Foundation activation

Validate:
- Selected card is a category card.
- Card is accessible.
- Foundation slot is empty.

### Word assignment

Validate:
- Selected card is a word card.
- Card is accessible.
- Target foundation slot contains an active category.
- The word belongs to that category.

An incorrect association must not be treated as an invalid application action. It is a valid player attempt with an unsuccessful result.

The engine should preserve the original card location and return a result that lets the UI provide feedback.

## 8.4 State Transitions

Use immutable state transitions.

Recommended interface:

    function gameReducer(
      state: GameState,
      action: GameAction
    ): GameTransitionResult;

The reducer should be deterministic.

The same initial state and action must always produce the same result.

Randomness, if required for level generation, must be supplied explicitly.

---

# 9. Level Configuration

Levels should be defined independently from the game engine.

Example:

    {
      "id": "level-001",
      "moves": 100,
      "foundationSlots": 3,

      "categories": [
        {
          "id": "flowers",
          "name": "Flowers",
          "requiredCount": 4
        },
        {
          "id": "pets",
          "name": "Pets",
          "requiredCount": 4
        }
      ],

      "tableau": [
        ["word-001", "word-002"],
        ["word-003"],
        ["category-001", "word-004"]
      ],

      "drawPile": [
        "word-005",
        "category-002"
      ],

      "cards": []
    }

The example illustrates the configuration structure; the final schema should define card objects separately and reference their IDs consistently.

The level loader must validate:
- Unique card identifiers.
- Valid category references.
- Correct category card definitions.
- Correct word counts.
- Valid tableau positions.
- Valid draw pile references.
- Valid foundation capacity.
- Valid move budget.

Levels must be data-driven rather than hardcoded into UI components.

---

# 10. User Interface Design

The GUI is developed only after the domain and application layers are implemented and tested.

## 10.1 Visual Direction

The visual style should be inspired by the reference game without copying its branding or artwork.

Proposed characteristics:

- Green background.
- White or cream-colored cards.
- Blue patterned card backs.
- Yellow category cards.
- Rounded corners.
- Subtle shadows.
- Clear typography.
- Smooth card movements.

## 10.2 Main Game Screen

The screen contains:

### Header
- Level number.
- Remaining moves.
- Menu button.

### Foundation
- Configurable number of category slots.
- Active category cards.
- Progress indicators.
- Empty slots.

### Tableau
- Multiple card columns.
- Face-down cards.
- Face-up cards.
- Movable card stacks.

### Draw and Waste Area
- Draw pile.
- Remaining card count.
- Overlapping waste cards.
- Visual indication of the accessible waste card.

## 10.3 Component Responsibilities

| Component | Responsibility |
|---|---|
| GameScreen | Main screen orchestration |
| GameHeader | Level and move display |
| Foundation | Foundation layout |
| FoundationSlot | Category and word display |
| Tableau | Column arrangement |
| TableauColumn | Card stacking and interaction |
| WordCard | Word card rendering |
| CategoryCard | Category card rendering |
| DrawPile | Draw interaction |
| WastePile | Waste card rendering and movement |

Components receive state and callbacks through props.

They must not contain game rules.

## 10.4 Interaction

The initial implementation should support:

- Tap to select.
- Tap to choose a destination.
- Drag and drop for card movements.
- Moving entire stacks.
- Visual feedback for legal and illegal moves.
- Animation when cards move.
- Animation when a category is completed.

Tap-based interactions should be implemented first. Drag-and-drop can be added after the underlying movement system is stable.

---

# 11. Persistence

Use AsyncStorage for local persistence.

Persist:
- Current level.
- Current game state.
- Completed levels.
- Remaining moves.
- Player progress.

The persistence implementation must be isolated behind GameRepository.

Requirements:

- Restore a saved game after application restart.
- Handle missing save data.
- Handle corrupted save data.
- Support a fresh game.
- Avoid coupling storage operations to domain entities.

Use a versioned save format to allow future schema changes.

---

# 12. Testing Strategy

## 12.1 TDD Methodology

Every feature follows the Red-Green-Refactor cycle.

1. Write a test describing expected behavior.
2. Run the test and confirm it fails.
3. Implement the minimum required functionality.
4. Run the test and confirm it passes.
5. Refactor the implementation.
6. Run the entire relevant test suite again.

Tests should be written before implementation, not added retrospectively.

## 12.2 Unit Tests – Domain

### Card Entities
- Create valid word cards.
- Create valid category cards.
- Reject invalid identifiers.
- Validate category references.

### TableauMoveRule
- Move a single face-up card.
- Move a consecutive face-up stack.
- Reject stacks containing face-down cards.
- Reject stacks containing different categories.
- Allow placement on a card of the same category.
- Reject placement on a card of another category.
- Allow placement in an empty column.
- Reject movement to the same column.

### AccessibilityRule
- Only accessible face-up cards can be selected.
- Face-down cards cannot be selected.
- Cards underneath another card remain inaccessible.

### DrawPile and WastePile
- Draw one card.
- Append the drawn card to waste.
- Only the top waste card can be moved.
- All waste cards remain visible.
- Recycle waste in the correct order.
- Reject recycling when waste is empty.

### FoundationRule
- Activate category from tableau.
- Activate category from waste.
- Reject activation when no slot is free.
- Reject activating a word card.
- Allow multiple categories over time.
- Free slots when categories are completed.

### AssociationRule
- Accept correct association.
- Reject incorrect association.
- Preserve the original location after an incorrect assignment.
- Reject assignments to inactive categories.

### CompletionRule
- Complete category after four correct assignments.
- Remove category and assigned words.
- Free the foundation slot.
- Complete level after all categories are completed.

### MoveBudget
- Deduct one move for every action.
- Deduct one move for incorrect assignments.
- Reject normal actions when moves are exhausted.
- Restore gameplay after granting additional moves.

## 12.3 Unit Tests – Application

Test individual use cases:

- DrawCard.
- RecycleWaste.
- MoveTableauCard.
- MoveWasteCard.
- ActivateCategory.
- AssignWord.
- GrantAdditionalMoves.
- RestartLevel.

Use mocked repositories where appropriate.

## 12.4 Integration Tests

Test complete gameplay sequences.

Example:

1. Initialize a level.
2. Move a face-up stack.
3. Uncover a category card.
4. Activate the category.
5. Draw additional cards.
6. Move a word from waste.
7. Assign the word correctly.
8. Assign an incorrect word.
9. Verify it returns to its original location.
10. Complete the category.
11. Verify the foundation slot is freed.
12. Complete the level.

Also test complex scenarios:

- Recycling waste.
- Moving cards between multiple columns.
- Moving category cards from waste.
- Running out of moves.
- Receiving additional moves.
- Restarting a level.

## 12.5 Property-Based Testing

Introduce property-based testing after the basic engine works.

Useful properties:

- No card is duplicated.
- No card disappears unexpectedly.
- No illegal movement is accepted.
- No completed category remains active.
- Moves never become negative.
- Invalid actions do not corrupt the state.

Consider using fast-check for property-based tests.

## 12.6 Component Tests

Use React Native Testing Library.

Test:
- Correct card rendering.
- Category progress.
- Card selection.
- Draw interactions.
- Foundation interactions.
- Game completion screen.
- Out-of-moves screen.

## 12.7 Coverage Targets

| Area | Target |
|---|---:|
| Domain layer | 95% |
| Application layer | 90% |
| Presentation layer | 80% |
| Overall | 85% |

Coverage is an indicator, not a substitute for meaningful assertions.

---

# 13. Development Environment

## 13.1 Hardware and Software

Development machine:
- Windows 11 PC.
- Node.js LTS.
- npm.
- Visual Studio Code.
- Git.

Mobile testing:
- iPhone.
- Expo Go.
- Wi-Fi connection between PC and iPhone.

## 13.2 Technology Stack

| Purpose | Technology |
|---|---|
| Mobile framework | React Native |
| Development platform | Expo |
| Programming language | TypeScript |
| Package manager | npm |
| Unit testing | Jest |
| Expo testing preset | jest-expo |
| UI testing | React Native Testing Library |
| Property testing | fast-check |
| Local persistence | AsyncStorage |
| Code formatting | Prettier |
| Static analysis | ESLint |
| Version control | Git |

Avoid unnecessary libraries in the initial MVP.

## 13.3 Project Initialization

Create the Expo project:

    npx create-expo-app@latest solitaire-associations

Enter the project directory:

    cd solitaire-associations

Configure TypeScript and Jest.

Install the testing dependencies using Expo-compatible versions:

    npx expo install jest-expo jest @types/jest --dev

    npx expo install @testing-library/react-native --dev

Install additional dependencies when needed:

    npx expo install @react-native-async-storage/async-storage

    npm install --save-dev fast-check

Configure Jest to use jest-expo.

## 13.4 Development Commands

Start Expo:

    npx expo start

Run tests:

    npm test

Run tests in watch mode:

    npm test -- --watch

Type checking:

    npx tsc --noEmit

Check Expo dependencies:

    npx expo-doctor

If local networking causes problems:

    npx expo start --tunnel

## 13.5 Development Workflow

1. Write code on Windows.
2. Run automated tests locally.
3. Run TypeScript checks.
4. Start Expo development server.
5. Scan QR code using Expo Go.
6. Test interactions on the physical iPhone.
7. Commit working changes to Git.

Windows does not provide Apple's native iOS Simulator. Physical-device testing through Expo Go is therefore the primary iOS development workflow.

---

# 14. Implementation Plan

The implementation follows the bottom-up approach.

Each phase has explicit deliverables and acceptance criteria.

## Phase 1 – Development Environment

**Objective:** Establish a reproducible development environment.

Tasks:

1. Install Node.js LTS.
2. Install Visual Studio Code.
3. Install Git.
4. Create Expo project.
5. Configure TypeScript.
6. Configure Jest.
7. Configure ESLint.
8. Configure Prettier.
9. Create initial folder structure.
10. Initialize Git repository.
11. Run the application on iPhone.
12. Write and execute the first automated test.

Deliverables:

- Running Expo application.
- Working TypeScript configuration.
- Working test runner.
- Initial Git repository.
- Documented development commands.

Acceptance criteria:

- Application opens in Expo Go.
- Tests execute successfully on Windows.
- TypeScript compilation succeeds.
- ESLint reports no errors.

## Phase 2 – Domain Entities and Data Models

**Objective:** Establish the complete domain model without implementing gameplay.

Tasks:

1. Implement CardId and CategoryId.
2. Implement WordCard.
3. Implement CategoryCard.
4. Implement Category.
5. Implement FoundationSlot.
6. Implement TableauColumn.
7. Implement CardLocation.
8. Implement GameState.
9. Implement LevelDefinition.
10. Implement GameStatus.
11. Implement level configuration validation.
12. Implement game-state invariant validation.

TDD approach:

Write entity and validation tests before implementing each entity.

Deliverables:

- Complete domain model.
- Type-safe entities.
- Level configuration schema.
- Game-state invariants.
- Unit tests.

Acceptance criteria:

- All entities can be created and validated.
- Invalid level definitions are rejected.
- Card IDs are unique.
- Category references are valid.
- Game-state invariants can be checked automatically.

## Phase 3 – Domain Rules and Game Logic

**Objective:** Implement all game mechanics independently of the UI.

### 3.1 Card accessibility

- Determine which cards are accessible.
- Handle face-down and face-up cards.
- Identify the accessible waste card.
- Identify movable tableau stacks.

### 3.2 Tableau movement

- Move individual cards.
- Move entire stacks.
- Validate stack category consistency.
- Validate destination category.
- Support empty columns.
- Update card locations.
- Reveal previously covered cards.

### 3.3 Draw and waste

- Draw one card.
- Update draw pile.
- Update waste pile.
- Move accessible waste cards.
- Recycle waste pile.
- Preserve card order.

### 3.4 Foundation

- Activate category from tableau.
- Activate category from waste.
- Validate available slots.
- Assign words.
- Track category progress.
- Remove completed categories.
- Free foundation slots.

### 3.5 Move budget

- Deduct moves.
- Reject actions without sufficient moves.
- Detect exhausted moves.
- Grant additional moves.

### 3.6 Game completion

- Detect completed categories.
- Detect completed levels.
- Detect out-of-moves state.

Deliverables:

- Complete game engine.
- All domain rules.
- Unit tests.
- Deterministic state transitions.

Acceptance criteria:

- Every documented game rule has corresponding tests.
- No React Native dependencies exist in the domain layer.
- Complete levels can be simulated without a GUI.
- Invalid actions cannot corrupt game state.

## Phase 4 – Application Layer

**Objective:** Coordinate domain logic through clearly defined use cases.

Tasks:

1. Define GameAction.
2. Implement GameEngine orchestration.
3. Implement DrawCard.
4. Implement RecycleWaste.
5. Implement MoveTableauCard.
6. Implement MoveWasteCard.
7. Implement ActivateCategory.
8. Implement AssignWord.
9. Implement GrantAdditionalMoves.
10. Implement RestartLevel.
11. Define repository interfaces.
12. Implement application-level error handling.

Deliverables:

- Application services.
- Use cases.
- Repository contracts.
- Integration tests.

Acceptance criteria:

- All player actions go through application use cases.
- The UI does not directly modify game state.
- Domain services are accessed through defined boundaries.
- All application tests pass.

## Phase 5 – Infrastructure

**Objective:** Implement data access and persistence.

Tasks:

1. Implement JSON level repository.
2. Create initial level definitions.
3. Implement AsyncStorage game repository.
4. Implement save-game serialization.
5. Implement save-game deserialization.
6. Implement save format versioning.
7. Handle corrupted or missing save data.
8. Test persistence behavior.

Deliverables:

- Level loading.
- Local game persistence.
- Multiple level definitions.
- Save and restore functionality.

Acceptance criteria:

- Levels can be loaded independently of the UI.
- Game state can be saved and restored.
- Corrupted saves do not crash the application.
- Repository implementations satisfy their interfaces.

## Phase 6 – User Interface Foundation

**Objective:** Establish the visual application structure.

Tasks:

1. Implement navigation or screen orchestration.
2. Implement GameScreen.
3. Implement GameHeader.
4. Implement responsive layout.
5. Implement Foundation.
6. Implement Tableau.
7. Implement DrawPile.
8. Implement WastePile.
9. Implement basic card components.

Deliverables:

- Complete static game board.
- Responsive card layout.
- Reusable components.
- Component tests.

Acceptance criteria:

- The board renders correctly on iPhone.
- Cards are positioned correctly.
- Foundation slots adapt to available space.
- Waste pile displays overlapping cards.
- Tableau columns display overlapping cards.

## Phase 7 – User Interaction

**Objective:** Connect the visual interface to the game engine.

Tasks:

1. Implement card selection.
2. Implement destination selection.
3. Implement tableau movement.
4. Implement stack movement.
5. Implement drawing.
6. Implement waste movement.
7. Implement category activation.
8. Implement word assignment.
9. Implement incorrect-association feedback.
10. Implement move counter updates.
11. Implement level completion.
12. Implement out-of-moves handling.

Deliverables:

- Fully playable game.
- Complete interaction flow.
- Visual feedback.
- Integrated game engine.

Acceptance criteria:

- All documented mechanics work on the iPhone.
- UI interactions produce the correct game-state transitions.
- Invalid actions are handled gracefully.
- Game can be completed without manually modifying state.

## Phase 8 – Polish and Quality Assurance

**Objective:** Improve usability and stability.

Tasks:

1. Add card movement animations.
2. Add category completion animations.
3. Add visual selection indicators.
4. Add sound effects if desired.
5. Improve touch targets.
6. Test different iPhone screen sizes.
7. Test application backgrounding.
8. Test saving and restoring.
9. Test long gameplay sessions.
10. Fix discovered bugs.

Deliverables:

- Stable MVP.
- Complete automated test suite.
- Documented game mechanics.
- Release-ready source code.

---

# 15. Definition of Done

A feature is complete only when:

- Requirements are documented.
- Tests are written before implementation.
- Tests pass.
- TypeScript compilation succeeds.
- ESLint reports no errors.
- SOLID principles are respected.
- Domain and UI remain separated.
- Existing tests continue to pass.
- The feature has been tested on the physical iPhone when applicable.

A milestone is complete only when all its acceptance criteria are satisfied.

---

# 16. Future Extensions

The architecture should support the following features without major restructuring:

- Undo moves.
- Hint system.
- Daily challenges.
- Additional difficulty levels.
- Statistics and achievements.
- Level editor.
- Additional game modes.
- Animated card interactions.
- Sound effects and music.
- Rewarded advertisements.
- Cloud synchronization.
- Localization.

These features should not be implemented until the MVP is stable.

---

# 17. Final Architectural Decisions

The following decisions are binding for the initial implementation:

1. TypeScript throughout the application.
2. Expo and React Native for the mobile application.
3. Expo Go as the initial iOS runtime.
4. Domain logic completely independent of React Native.
5. Bottom-up development.
6. Test-Driven Development.
7. SOLID principles.
8. Immutable game-state transitions.
9. Unified card registry using unique card IDs.
10. Explicit card locations.
11. Data-driven level definitions.
12. Centralized move validation.
13. One move deducted per player action.
14. Foundation capacity independent of category count.
15. No backend required for the MVP.
16. Local persistence through AsyncStorage.
17. No premature introduction of complex frameworks.

**Primary development principle: The game engine defines what is possible; the UI only provides a way for the player to interact with it.**