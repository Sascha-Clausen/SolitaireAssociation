# WP 5 — Touch Targets, Accessibility, and Screen Sizes

**Context budget:** Read only the files listed. Do not change game logic or animation timing.

## Goal

Make every control reachable and understandable: 44×44 touch targets, useful VoiceOver labels and hints, live-region announcements, and layout checks for small and large iPhones.

## Read first

- `src/presentation/strings.ts`
- `src/presentation/components/card-view.tsx`
- `src/presentation/components/word-card-view.tsx`
- `src/presentation/components/category-card-view.tsx`
- `src/presentation/components/tableau-column-view.tsx` (after WP 1)
- `src/presentation/components/foundation-slot-view.tsx` (after WP 1)
- `src/presentation/components/draw-pile.tsx`
- `src/presentation/components/game-header.tsx`
- `src/presentation/components/feedback-banner.tsx`
- `src/presentation/components/overlay-frame.tsx`
- `src/presentation/components/tableau.tsx`
- `src/presentation/components/foundation.tsx`
- `src/presentation/screens/level-select-screen.tsx`
- `tests/unit/presentation/card-layout.test.ts`

Do **not** read the domain reducer or the session.

## TDD loop

Test file: `tests/components/phase-8/accessibility.test.tsx`, plus the existing card-layout test.

Work in four short loops. One test at a time.

### Loop A — card labels and hints

#### Test 1 — a word card is labelled as a word

1. Build a `CardViewModel`:

   ```ts
   const card = {
     id: cardId('word-flowers-tulip'),
     kind: 'word' as const,
     label: 'Tulip',
     faceUp: true,
     selected: false,
   };
   ```

2. Render `<CardView card={card} width={60} height={84} onPress={() => undefined} />`.
3. Assert `screen.getByLabelText('Tulip, word card')`.
4. Run:

   ```bash
   npx jest tests/components/phase-8/accessibility.test.tsx -t "word card is labelled"
   ```

5. Expected red: the label is `Tulip`.
6. Implement the composed label. Rerun until green.

#### Test 2 — a category card is labelled as a category

1. Use `kind: 'category'`, `label: 'Flowers'`.
2. Assert `screen.getByLabelText('Flowers, category card')`.
3. Run targeted. Rerun until green.

#### Test 3 — a face-down card is labelled

1. Use `faceUp: false`.
2. Assert `screen.getByLabelText('Face-down card')`.
3. Run targeted. Rerun until green.

#### Test 4 — a selectable card has a hint

1. Assert the word card has:

   ```ts
   toHaveProp('accessibilityHint', 'Select this card, then tap a destination.');
   ```

2. Run targeted. Add the hint. Rerun until green.

#### Test 5 — a valid destination overrides the hint

1. Render `TableauColumnView` with `validDestination: true` and one card.
2. Assert the card's hint is `Tap to move the selected card here.`.
3. Run targeted. Pass the destination hint through `CardView`. Rerun until green.

### Loop B — foundation and piles

#### Test 6 — an empty foundation slot is labelled and hinted

1. Render `FoundationSlotView` with an empty slot and `validDestination: true`.
2. Assert `screen.getByTestId('foundation-slot-0')` has:

   ```ts
   toHaveProp('accessibilityLabel', 'Empty foundation slot 1');
   toHaveProp('accessibilityHint', 'Tap to move the selected card here.');
   ```

3. Run targeted. Move the label/testID to the outer `Pressable` and add the hint. Rerun until green.

#### Test 7 — an empty slot without a selection invites activation

1. Render an empty slot with `validDestination: false`.
2. Assert the hint is `Tap to activate this category.`.
3. Run targeted. Rerun until green.

#### Test 8 — the draw pile announces the count

1. Render `DrawPile` with `remainingCount={6}`.
2. Assert the draw button's label is `Draw, 6 cards left` and its hint is `Draw one card.`.
3. Run targeted. Rerun until green.

#### Test 9 — recycle has a hint

1. Assert `recycle-button` has `accessibilityHint` `Recycle the waste pile.`.
2. Run targeted. Rerun until green.

### Loop C — live regions and touch targets

#### Test 10 — the move counter is a live region

1. Render `GameHeader` with `movesRemaining={7}`.
2. Assert `screen.getByTestId('moves-pill')` has:

   ```ts
   toHaveProp('accessibilityLabel', '7 moves remaining');
   toHaveProp('accessibilityLiveRegion', 'polite');
   ```

3. Run targeted. Rerun until green.

#### Test 11 — feedback is announced

1. Render `FeedbackBanner` with a message.
2. Assert `screen.getByTestId('feedback-banner')` has `accessibilityLiveRegion` `polite`.
3. Run targeted. Rerun until green.

#### Test 12 — header buttons meet the touch target

1. Render `GameHeader`.
2. Assert `game-back-button` and `game-menu-button` have `width: 44` and `height: 44`.
3. Run targeted. Rerun until green.

#### Test 13 — recycle has an expanded hit area

1. Assert `recycle-button` has `hitSlop` `8`.
2. Run targeted. Rerun until green.

#### Test 14 — level-select buttons meet the touch target

1. Render `LevelSelectScreen` with `error="boom"` and `viewModel={null}`.
2. Assert `level-select-retry` has `minHeight: 44`.
3. Render again without an error and assert `how-to-play-button` has `minHeight: 44`.
4. Run targeted. Rerun until green.

### Loop D — screen sizes

#### Test 15 — the tableau scrolls horizontally

1. Render `Tableau` with one column.
2. Assert `screen.getByTestId('tableau-scroll')` has `horizontal` `true`.
3. Run targeted. Add the testID. Rerun until green.

#### Test 16 — the foundation scrolls horizontally

1. Render `Foundation` with one slot.
2. Assert `foundation-scroll` has `horizontal` `true`.
3. Run targeted. Add the testID. Rerun until green.

#### Test 17 — card sizes fit the documented screen matrix

1. Extend `tests/unit/presentation/card-layout.test.ts`:

   ```ts
   it.each([320, 375, 390, 430, 440, 768])('keeps cards usable at %i px', (width) => {
     for (const columns of [5, 6, 7]) {
       const cardWidth = calculateCardWidth(width, columns);
       const total =
         cardWidth * columns +
         cardLayout.columnGap * (columns - 1) +
         cardLayout.boardPadding * 2;

       expect(cardWidth).toBeGreaterThanOrEqual(cardLayout.minCardWidth);
       expect(cardWidth).toBeLessThanOrEqual(cardLayout.maxCardWidth);

       if (width >= 375) {
         expect(total).toBeLessThanOrEqual(width);
       }
     }
   });
   ```

2. Run targeted. If it fails, fix `card-layout.ts` only; do not weaken the assertion.
3. Document the intentional exception: at 320 px, a 7-column board scrolls sideways instead of shrinking cards below 44 px.

## Implementation

### Strings

Add to `strings.game`:

```ts
faceDownCard: 'Face-down card',
wordCardLabel: (label: string) => `${label}, word card`,
categoryCardLabel: (label: string) => `${label}, category card`,
selectCardHint: 'Select this card, then tap a destination.',
destinationHint: 'Tap to move the selected card here.',
activateCategoryHint: 'Tap to activate this category.',
drawLabel: (count: number) => `Draw, ${count} ${count === 1 ? 'card' : 'cards'} left`,
drawHint: 'Draw one card.',
recycleHint: 'Recycle the waste pile.',
movesRemaining: (moves: number) => `${moves} ${moves === 1 ? 'move' : 'moves'} remaining`,
```

### CardView

Add `accessibilityHint?: string` to `CardViewProps`, then:

```ts
const accessibilityLabel = card.faceUp
  ? card.kind === 'category'
    ? strings.game.categoryCardLabel(card.label)
    : strings.game.wordCardLabel(card.label)
  : strings.game.faceDownCard;

const accessibilityHint = card.faceUp
  ? (hint ?? strings.game.selectCardHint)
  : undefined;
```

Pass both to `WordCardView` and `CategoryCardView`. Add the `accessibilityHint` prop to both leaf components and forward it to the `Pressable`.

### TableauColumnView

- Empty column: keep the `Pressable` from Phase 7, set the hint to `destinationHint` when `validDestination`.
- Non-empty column: pass `accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}` to each `CardView`.

### FoundationSlotView

Compute:

```ts
const hint = slot.validDestination
  ? strings.game.destinationHint
  : slot.isEmpty
    ? strings.game.activateCategoryHint
    : undefined;
```

For the empty branch, always render the outer `Pressable` so the node is stable even when `onPress` is undefined:

```tsx
<Pressable
  testID={testID ?? `foundation-slot-${slot.slotIndex}`}
  accessibilityRole="button"
  accessibilityLabel={`Empty foundation slot ${slot.slotIndex + 1}`}
  accessibilityHint={hint}
  accessibilityState={{ disabled: !onPress }}
  disabled={!onPress}
  onPress={onPress ? () => onPress(slot.slotIndex) : undefined}
>
  {emptyContent}
</Pressable>
```

Remove `testID` and `accessibilityLabel` from the inner placeholder `View` and leave it `accessible={false}`. For the active branch, add `accessibilityHint={hint}` to the existing `Pressable`.

### DrawPile

- Draw button: `accessibilityLabel={strings.game.drawLabel(remainingCount)}` and `accessibilityHint={strings.game.drawHint}`.
- Recycle button: `accessibilityHint={strings.game.recycleHint}` and `hitSlop={spacing.sm}`.

### GameHeader

- Change both icon buttons to `width: 44, height: 44, borderRadius: 22`.
- Wrap the moves pill with:

  ```tsx
  <View
    testID="moves-pill"
    accessible
    accessibilityLabel={strings.game.movesRemaining(movesRemaining)}
    accessibilityLiveRegion="polite"
    style={[styles.movesPill, lowMoves ? styles.movesPillLow : null]}
  >
  ```

### FeedbackBanner

Add `accessibilityLiveRegion="polite"` to the banner `View`.

### OverlayFrame

Add `accessibilityViewIsModal` to the modal card `View`.

### Tableau and Foundation

Add `testID="tableau-scroll"` and `testID="foundation-scroll"` to their horizontal `ScrollView`s.

### LevelSelectScreen

- Retry button: add `minHeight: 44` and `justifyContent: 'center'`.
- Rules button: add `minHeight: 44`.

## Do not

- Do not change card sizes to fit 7 columns on a 320 px screen. Scrolling is intentional there.
- Do not add dynamic-type overrides. Let the OS scale text.
- Do not add accessibility labels that expose hidden game state, such as face-down card words.
- Do not change the existing test IDs; only move the empty-slot ID to its outer `Pressable`.

## Done when

```bash
npx jest tests/components/phase-8/accessibility.test.tsx
npx jest tests/unit/presentation/card-layout.test.ts
npm test
npm run typecheck
npm run lint
```

All pass.
