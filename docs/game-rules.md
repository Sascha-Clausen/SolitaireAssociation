# Solitaire Associations — Game Rules

**Status:** Canonical. The engine, the validator and the screens implement exactly these rules. The reasons are in `docs/adr/`.

---

## 1. Objective

Complete every category in a level.

A category is complete when its category card is active in a foundation slot and the required number of correctly associated word cards have been assigned to it. A generated category uses 3 to 9 (`docs/level-format.md` §9.2).

A level is complete when every category is complete. The player wins even if the winning move uses the last remaining move.

The player plays **generated levels** at Easy, Medium or Hard (see `docs/level-format.md` §9). The rules in this document apply unchanged to every level.

---

## 2. Terminology

| Term | Meaning |
|---|---|
| **Active location** | A tableau column, the draw pile, the waste pile, a foundation slot, or the saved words of a category card. |
| **Removed** | A card that has left the board because its category was completed. Removed cards are no longer in any active location. |
| **Stack** | The cards a tableau move carries: the stack start and every card above it in the same column (section 5.2). |
| **Stack start** | The lowest card of a stack. Any card of a same-category run selects the whole run. |
| **Single-card operation** | Activating a category card or assigning a word card to a foundation slot. |
| **Category stack** | A face-up tableau category card on top of its column, with the face-up words of its own category directly below it, if any (sections 6.3, 8.1). |
| **Cap** | A face-up category card in a tableau column. Nothing can be placed on it (section 6.3). |
| **Face-up** | The card's face is visible and the card can participate in moves. |
| **Face-down** | The card's face is hidden and the card cannot be selected. |
| **Saved words** | The words a sent-back category card keeps (section 8.6). |
| **Lock, key** | A lock is a face-down card that opens only when all its keys are collected; a key is an ordinary card that opens one lock (section 13). |
| **Valid action** | An action accepted by the engine. A valid action costs one move unless stated otherwise. |
| **Invalid action** | An action rejected by the engine. Invalid actions cost zero moves. |
| **Incorrect association** | A valid word-assignment attempt where the word does not belong to the target category. It costs one move, or none when the **Wrong association** option is `free` (section 9), and the word stays where it was. |

---

## 3. Board

### 3.1 Tableau

The tableau contains one or more columns. Each column is an ordered list of cards.

- Column arrays are ordered **bottom card to top card**.
- The last element of a column is the top card.
- Columns may be empty.
- The number of columns is defined by the level (`tableau.length`). Generated levels use 4 (Easy) or 5 (Medium and Hard).
- A generated level starts with a fixed layout: the left-most column holds 2 face-down cards under one face-up card, and each column to the right holds one more face-down card (`docs/level-format.md` §9.2). This is a property of the level, not a rule: play is the same for any layout.
- A non-empty column's top card is always face-up. If a move exposes a face-down card as the new top card, that card is flipped face-up automatically at no move cost.

### 3.2 Draw pile

The draw pile contains cards that have not been drawn yet.

- Draw pile arrays are ordered **bottom card to next drawable card**.
- The last element is the next card drawn.
- Draw pile cards are face-down.
- Both word cards and category cards may be in the draw pile.

### 3.3 Waste pile

The waste pile contains cards that have been drawn and not yet moved.

- Waste pile arrays are ordered **oldest drawn card to newest drawn card**.
- The last element is the top card and the only accessible waste card.
- Waste cards are face-up.
- Every drawn card remains in the waste pile until it is moved or recycled. The UI shows at most the newest three, overlapped, and hides the rest with no counter; only the top card is interactive.
- A covered waste card shows its word down its visible strip, and an uncovered one shows it across its face. Whenever a draw, a move, a drag, a snap-back or an undo changes this, the word turns smoothly from one to the other, and from where it is if the change comes during a turn. A card that newly appears on the pile does not turn. The turn never blocks input.

### 3.4 Foundation

The foundation contains a fixed number of slots defined by the level. Easy, Medium and Hard use four slots; a Custom game sets its own number.

Each slot can contain:

- At most one category card.
- Zero up to the category's required number of assigned word cards.

Category cards must be activated in a foundation slot before any words can be assigned to that category. The number of categories may exceed the number of foundation slots; the same slot is reused after a category completes.

### 3.5 Move budget

Every level starts with a move budget. The budget is reduced by valid actions as described in section 9. When it reaches zero, normal gameplay stops unless the level was completed by that same action.

---

## 4. Cards

There are two card types. Both are movable cards and both have a unique card ID and a category ID.

### 4.1 Word card

A word card represents one word that belongs to a category.

Properties:

- Unique card ID.
- Category ID.
- Word text.
- Face-up state.

Example: `Tulip`, category `flowers`.

### 4.2 Category card

A category card represents a category that can be activated in a foundation slot.

Properties:

- Unique card ID.
- Category ID.
- Category name.
- Face-up state.

Example: `Flowers`, category `flowers`.

### 4.3 Type-specific interactions

- Only a **category card** can be activated in a foundation slot.
- Only a **word card** can be assigned to an active category.
- In the tableau, a category card is always the top of its run: words join a category only in a foundation slot (section 6.3). A stack may contain both types as long as every card belongs to the same category.
- Foundation cards are not movable in the MVP.

---

## 5. Access and selection

### 5.1 Face-down cards

Face-down cards can never be selected or moved.

A lock that still misses a key is face-down for as long as it misses one, even as a column top (section 13).

Word cards and category cards follow the same face-down rules. A face-down category card shows the shared card back, not its name, so a buried category is hidden until the card becomes the top of its column and flips face-up (section 5.5).

### 5.2 Tableau stack access

For a tableau move, **any face-up card** selects a stack:

- The selected card must be face-up.
- Every card above it in the same column must be face-up.
- Every card in the selected stack must belong to the same category.
- The stack starts at the lowest card of the same-category run the selected card belongs to. Going down from the selected card, the run takes face-up cards of the same category. A category card can only be the top of a run (section 6.3).
- Cards below the stack stay in the column.
- A top card with no same-category card below it is a one-card stack.

So any card of a same-category run selects the whole run, from its lowest card to the top of the column.

If the selected stack contains a face-down card or cards from different categories, the move is invalid. The player must first move the cards above the problem card.

### 5.3 Single-card access

For activating a category or assigning a word, the card must be:

- The **top card** of its tableau column, or
- The **top card** of the waste pile, or
- A card whose stack (section 5.2) can be selected. The whole stack moves with it (sections 8.1 and 8.2).

A card that is covered by another card in a tableau column cannot be activated or assigned unless it is part of a stack that can be selected (section 5.2).

### 5.4 Foundation access

Foundation cards are display-only in the MVP. They cannot be selected, moved back to the tableau, or reassigned. The one exception is Send back, which empties a whole slot while the player is stuck (section 8.6).

### 5.5 Exposing a face-down card

Whenever one or more cards leave the top of a tableau column — by a tableau move, category activation, or word assignment — and the column's new top card is face-down, flip that card face-up. This flip costs no move.

The flip happens after the card has been removed and before the game status is resolved. It applies equally to tableau moves, category activation, and word assignment. A lock that still misses a key does not flip (section 13).

On the board the flipped card turns over in 220 ms, together with the card that left it, and turns back when an undo covers it again. The turn never blocks input. A restarted, dealt or loaded game shows every card at rest.

### 5.6 Input

Moves can be made by tapping or by dragging. Both build the same action and run it through the same path, so costs, rejections, banners, haptics, the category card animation (section 8.2), celebration, and autosave are identical.

- **Selection:** the selected card, and every card it would carry, lifts by 5 points in 120 ms. Only the tapped card is ringed. A dragged card is not lifted.
- **Flights:** a card moved by tapping flies from its place to its target in 200 ms, a stack as one piece; into a foundation slot the stack closes. There a word fades at the end; a category card stays visible and shrinks to the size its settle starts from (section 8.1). A dropped card does not fly, because the player has carried it. The state and the save do not wait, and nothing is blocked: the next action, a selection or a drag ends a flight at once. What happens on a landing (the pulse, the settle, the completion animation, the word count) waits for it. A card whose place cannot be measured appears without a flight.
- **Refused tap:** a move the engine rejects shakes the card or stack that was tapped, 4 points to each side. A dragged card snaps back instead (section 8.2, section 13).
- **Lift sources:** the face-up waste top card, or a face-up tableau card for which tableau stack access (section 5.2) succeeds. A lifted tableau card carries its whole stack (section 5.2). Face-down, foundation, and draw-pile cards cannot be lifted.
- **Drop targets:** a tableau column (any card in it, or the empty column) and a foundation slot.
- **Dragged run:** a dragged stack of two or more cards closes around the grabbed card in 150 ms when the drag starts, and stays closed until release, also over a valid target. Each covered card then shows a strip **Dragged run spacing** (section 12.4) of the normal one, without its word; the front card keeps its word, and there is no card count. The grabbed card stays under the finger, so aiming does not change. A flight and a snap-back spread the run again on the way, words fading back in. A drag the system cancels puts the cards back at once. At 100% nothing closes or fades. Tap moves are unaffected.
- **Emptied column:** while a drag carries every card of a tableau column, the column shows the empty column's marker, from the moment the drag starts until the cards are back. An empty column that a redirected card flies to keeps its marker until the card lands. The marker is only a look: a release there still counts as over the source column.
- **Equivalence:** a drop is the same action as tapping the lifted card and then tapping the target, with the same cost and feedback.
- **Under the finger:** at any speed, a release over a pile other than the source column is a normal drop there. A wrong category on a foundation slot is a wrong association and costs a move as usual.
- **Throw:** a release faster than **Throw speed** over nothing, or over the source column, aims within **Throw aim cone** of the flick direction: the smallest angle first, then the nearest. A tableau column counts only when the move is legal. A foundation slot counts by position, not legality, so the slot nearest the flick line takes the card, even a wrong one. A foundation slot in the cone wins over any column in it. A rejected tableau move is free, so legal-only aim there reveals nothing; a wrong category costs a move, so legal-only aim at the foundation would solve the association. Nothing in the cone: the card snaps back (next bullet).
- **Near miss:** a slower release over empty felt lands on the nearest legal column or foundation slot (by position) within **Near-miss reach** of the finger. A slower release over a column that would reject the move goes to the nearest legal column in reach, never to a slot, since a rejected column drop is free and a wrong slot costs a move; with none in reach it is rejected as usual. A slow release back on the source column stays there, and a waste card released slowly over the waste pile, or at least as near to it as to any target, goes back to the pile (see Back to the waste pile). Nothing close enough: the card snaps back.
- **Out of view:** throws and near misses aim only at the visible part of a pile; a column or slot scrolled out of view is never a target.
- **Redirected card:** a thrown or near-missed card flies from the release point to its target and settles with a small bounce; the turn as it leaves the finger is **Throw spin** and the depth of the bounce is **Landing bounce** (section 12.4). On a foundation slot it does not fly: the slot plays its own join or completion animation, as for a drag.
- **Drag help:** a player setting on the Advanced settings screen (section 12.4), on by default. Off, a card lands only on the pile under the finger, and no throw or near miss applies.
- **Back to the waste pile:** the waste pile is not a drop target, but it is the home of a card dragged from it. A slow release over any of its visible cards, or over empty felt at least as near to them as to every legal column and foundation slot, is a release over no target: it never becomes a near miss. A slow release over a column that would reject the move, at least as near to the pile as to every legal column, is rejected as usual and costs 0. A fast release over the pile still throws.
- **No target:** releasing over no target, or over the source column, snaps the card back, costs 0, and plays the thud sound and the warning haptic (section 12.5). A drag the system cancels (the app goes to the background, the board is blocked, the level changes) snaps back silently.
- **Next drag:** a new drag can start while the last card still snaps back or flies. That motion ends at once: the card is at its place, and the new card follows the finger. While a finger holds a card, a second finger lifts nothing and does not move the held card.

---

## 6. Tableau movement

A tableau move takes a stack from one column and places it on another column.

### 6.1 Validation

A tableau move is valid only when all of the following are true:

1. The game status is `PLAYING`.
2. At least one move remains.
3. The source column exists.
4. The selected card exists in the source column.
5. The selected card is face-up.
6. Every card in the selected stack is face-up.
7. Every card in the selected stack belongs to the same category.
8. The destination column exists.
9. The destination column is not the source column.
10. The destination is either empty, or its top card belongs to the same category as the stack.
11. The destination top card is face-up.
12. The destination top card is not a category card (section 6.3).

### 6.2 Execution

- Remove the stack from the source column.
- Append the stack to the destination column in the same order.
- The moved cards remain face-up.
- If the source column is not empty and its new top card is face-down, flip that card face-up (section 5.5).
- Deduct one move.

After a drag drops two or more cards onto a column without a flight, the lowest card is in its place at once and the others spread out from it in 150 ms, without blocking input.

The cards that landed (also from the waste pile) play the Word joins category animation (section 8.2) in a smaller version: a stack dips as one piece to 92% instead of 75%, and the gold ring is thinner and fainter. A rejected move, a drop on the source column, an undo, a restart, a draw, a recycle or a grant plays none.

A covered face-up card shows its whole word in its top strip, and an uncovered one shows it in the centre. When cards land on a word card, its word slides from the centre to the strip, out from under the placed card, and an undo slides it back; if the change comes during a slide, it continues from where it is. For a redirected card (section 5.6) the slide starts with the flight. Hovering, a rejected move, the cards inside a moved stack, a flipped card and a restarted or loaded game slide nothing. The slide never blocks input.

### 6.3 Category cards in the tableau

A face-up category card in a column is a **cap**: words join a category only in a foundation slot.

- A category card can be placed in an empty column or on a same-category word top. That caps the run.
- Nothing can be placed on a cap, not even with no words under it. A word dropped on it is rejected (`DESTINATION_TOP_IS_CATEGORY`) and costs zero moves.
- A category stack (the cap and the same-category words below it) moves whole, in one move: to an empty column, onto a same-category word top, or to an empty foundation slot (section 8.1). Any card of it selects the whole stack, so it cannot be split.

| Arriving on | Word or word stack | Category stack (or a lone category card) |
|---|---|---|
| Empty column | allowed | allowed |
| Face-up word of the same category | allowed | allowed |
| Cap | rejected | n/a |
| Other category, or face-down | rejected | rejected |

### 6.4 Destinations that are not tableau moves

The following are separate actions, not tableau moves:

- Moving a card from the waste pile to the tableau.
- Activating a category card in the foundation.
- Assigning a word card to an active category.
- Drawing a card.
- Recycling the waste pile.

A tableau move cannot target the waste pile or the foundation. A category stack reaches the foundation by activation (section 8.1).

---

## 7. Draw pile, waste pile, and recycling

### 7.1 Draw

Drawing is valid only when:

- The draw pile is not empty.
- The game status is `PLAYING`.
- At least one move remains.

Execution:

1. Remove the last card from `drawPile` (the top card).
2. Set that card face-up.
3. Append it to `wastePile`.
4. Deduct one move.

Only a draw turns the card over from the draw pile in 300 ms, while older cards slide to make room. This never blocks input; lifting the card ends it. An undone draw flies the card back face-down, and the older cards slide back into the fan.

### 7.2 Moving a waste card

Only the top waste card is accessible.

A waste card can be moved to a tableau column when:

- The waste pile is not empty.
- The game status is `PLAYING`.
- At least one move remains.
- The destination is empty, or its top card belongs to the same category.
- The destination top card is face-up and not a category card (section 6.3).

Execution:

1. Remove the top card from `wastePile`.
2. Append it to the destination column.
3. Deduct one move.

A waste card cannot be moved directly to the foundation with a tableau-style move. Category cards are activated and word cards are assigned through the foundation actions in section 8.

### 7.3 Recycling

Recycling is valid only when:

- The draw pile is empty.
- The waste pile is not empty.
- The game status is `PLAYING`.
- At least one move remains.

Execution:

1. Reverse the waste pile into the draw pile:
   `drawPile = [...wastePile].reverse()`.
2. Set every recycled card face-down.
3. Clear the waste pile.
4. Deduct one move.

On the board the visible waste cards turn face-down on their way to the draw pile, 260 ms each and 40 ms apart, newest first; an empty draw pile shows its empty place until the first one lands. An undo flies them back. The pile takes taps meanwhile.

The reversal preserves the **sequence of draws**: the first card drawn becomes the next card drawn after recycling.

#### Recycle example

Initial draw pile, bottom to top: `[A, B, C]`.

1. Draw C, then B, then A. Waste pile, oldest to newest: `[C, B, A]`.
2. Recycle. The draw pile is `[A, B, C]` again, all face-down, and the next draws are C, B, A.

### 7.4 Empty piles

- If both piles are empty, neither drawing nor recycling is possible.
- If the draw pile is not empty, recycling is invalid.
- A draw or recycle that is invalid costs zero moves.

---

## 8. Foundation

### 8.1 Activating a category

Activating a category card is valid only when:

- The selected card is a category card.
- The card is the top card of its tableau column, the top card of the waste pile, or the cap of a category stack (section 6.3).
- The target foundation slot is empty.
- The game status is `PLAYING`.
- At least one move remains.

Execution:

1. Remove the category card from its source location. For a category stack, remove the whole stack.
2. If the card came from a tableau column, apply section 5.5.
3. Place its card ID in the target slot's `categoryCardId`.
4. Ensure the card is face-up.
5. Append the card's saved words (section 8.6) to the slot's assigned words, then, for a category stack, its word card IDs, bottom to top. The card has no saved words after this.
6. Deduct one move, also for a category stack.
7. Check for category completion (section 8.3).

A placed category card settles into its slot, growing from 86% in 220 ms, and its word count counts up from 0 over its saved and stacked words, 60 ms a step.

A category card cannot be placed in an occupied slot. A word card cannot be activated. A category card that is already in a foundation slot cannot be activated again.

### 8.2 Assigning a word

Assigning a word card is valid only when:

- The selected card is a word card.
- The card is the top card of its tableau column, the top card of the waste pile, or a card whose word stack (below) can be selected.
- The target foundation slot contains an active category card.
- The game status is `PLAYING`.
- At least one move remains.

A word stack is a stack (section 5.2) whose stack start is a word card: the same-category run of face-up cards from its lowest card up to the top of the column. Its words move together, and any card of the run selects the whole run.

A stack that contains a category card is not a word stack. Selecting any word of a category stack moves that category stack instead (section 8.1). It can only move into an empty slot, to activate the category. Into an occupied slot it is rejected and costs zero moves.

If the word's category matches the slot's category:

1. Remove the word card from its source location. For a word stack, remove the whole stack.
2. If the card came from a tableau column, apply section 5.5.
3. Append its card ID to the slot's assigned words. For a word stack, append all of its words, bottom to top.
4. Ensure the card is face-up.
5. Deduct one move, also for a word stack.
6. Check for category completion.

When a word joins, the slot's category card plays one short animation, also for a word stack: **Dip and pop** (the card dips to 75% and springs back while its word-count pill pops) or **Gold glow** (a gold ring flashes on its edge and fades, with the same pill pop), as the **Word joins category** option sets (section 12.4). A word that completes the category plays the completion animation instead (section 8.3). An incorrect association, a rejected move, an activation, an undo or a restart plays none; the next action before the word has landed drops its animation. The word count counts up only once the word has landed.

If the word's category does **not** match the slot's category:

- This is an **incorrect association**, not an invalid action.
- Deduct its cost (section 9): one move, or none when the option is `free`.
- Leave the word card exactly where it was. For a word stack, the whole stack stays.
- Return a structured result so the UI can show feedback such as "Tulip does not belong to Pets."
- Check the out-of-moves status.
- On the board the slot flashes a red ring. A tapped word or stack also shakes; a dragged one snaps back.

If the target slot is empty, or the word is not accessible, or the card is not a word card, the action is invalid and costs zero moves.

### 8.3 Category completion

A category completes when the number of assigned words equals its `requiredCount`.

Execution:

1. Add the category ID to the completed categories.
2. Remove the category card and all assigned word cards from the board.
3. Mark those cards as removed.
4. Clear the foundation slot so it can be reused.
5. No extra move is deducted for completion.

The state changes at once; only the look waits. The slot keeps showing the category card while its word count reaches the full count and the completion animation plays, as the **Category completes** option sets (section 12.4; Dip and pop or Gold glow, the same motions a joining word gets), then the slot shows empty. The haptic, the sound and the celebration banner come at once. Meanwhile the slot behaves as the empty slot it is, and the next action, undo, restart or New level ends the animation at once. An activation that completes its category (sections 8.1 and 8.6) plays the same animation. When the move also completes the level, the last category plays the animation too (section 12.2).

If every category is complete, the level is complete.

### 8.4 Slot reuse

A completed category frees its slot. A later category can be activated in that slot. This is required when the number of categories exceeds the number of foundation slots.

### 8.5 Progress

Category progress is derived from the number of assigned words:

`progress = assignedWords.length / category.requiredCount`

Progress is not stored as a separate mutable field.

The board shows a word count `current / total` on every face-up category card, where `total` is `category.requiredCount`:

- In a foundation slot, `current` is the number of assigned words.
- In a tableau column, `current` is the card's saved words plus the face-up words of its own category directly below it (its category stack, section 6.3).
- On the waste pile, `current` is the card's saved words (0 for a card never sent back). A covered waste card whose full face is hidden (its word is written in its visible strip) shows no count; while the card above it is dragged, its full face and count show.
- A face-down category card shows no count.
- A face-up category card with saved words also shows a stack mark: a thin card edge behind it. Example: 3 saved words and 2 words below show `5 / 8`. In the draw pile it is a plain card back.

### 8.6 Stuck and Send back

The player is **stuck** when all of these hold. The game checks it from the state after every action; it is not stored or saved. It is a fast rule, not a search, and when in doubt it says stuck. Only a `PLAYING` game can be stuck.

1. No column top, waste card or draw pile card can be activated (a slot is empty) or assigned (a slot holds its category). The whole draw pile and waste pile count, because the draw pile can be cycled. A locked lock counts as no card.
2. No legal tableau move exposes a face-down card (a locked lock does not count, because it does not flip), empties a column, or uncovers a face-up card that can then be activated or assigned. Moving a whole column (no face-down cards left) into an empty column does not count.
3. No draw pile or waste card fits a column top (section 6.1). An empty column fits every card, so with an empty column the player is not stuck until both piles are empty.

While stuck, **Send back** empties one occupied slot (section 12.2 describes how the screen shows it):

- Its category card goes face-down to index 0 of the draw pile: it is drawn last, or next when the pile was empty. It turns face-down and slides under the pile in 200 ms; an undo brings it back the same way.
- The slot's words stay with the card as its **saved words**. They are not removed and do not count as completed.
- It costs one move (Lose plays if it is the last). There is no limit, but each Send back needs a stuck game. When the game is not stuck the engine rejects it with `NOT_STUCK`, at no cost. An empty slot is rejected with `SLOT_EMPTY`.
- Activating a card with saved words puts them in the slot first (section 8.1). If that reaches `requiredCount`, the category completes at once (section 8.3).

---

## 9. Move costs

| Action | Move cost |
|---|---:|
| Draw a card | 1 |
| Recycle the waste pile | 1 |
| Move a tableau card or stack | 1 |
| Move the top waste card to the tableau | 1 |
| Activate a category card | 1 |
| Activate a category stack (category card and its words) | 1 |
| Correct word assignment | 1 |
| Send back a category (only while stuck, section 8.6) | 1 |
| Incorrect word association | 1, or 0 when the **Wrong association** option is `free` |
| Grant additional moves | 0 |
| Undo the last card movement | 0 (the budget rule is in section 10.6) |
| Restart the level | 0 |
| Select or deselect a card | 0 |
| Flip a newly exposed tableau card | 0 |
| Collect a key, open a lock | 0 |
| Invalid or rejected action | 0 |

Only valid actions consume moves. An incorrect association is a valid attempt. The **Wrong association** option (section 12.4; default `charge`) decides its cost: `charge` deducts one move, `free` deducts none. It is read at each action, so a change applies at once, also mid-game. A free association still returns its outcome and feedback, and the board and counter stay as they were.

---

## 10. Game status

### 10.1 States

- `PLAYING` — normal gameplay.
- `LEVEL_COMPLETED` — every category is complete.
- `OUT_OF_MOVES` — the move budget reached zero before the level was completed.

### 10.2 Status precedence

After every applied action, resolve the status in this order:

1. If every category is complete, the status is `LEVEL_COMPLETED`.
2. Otherwise, if `movesRemaining === 0`, the status is `OUT_OF_MOVES`.
3. Otherwise, the status is `PLAYING`.

This guarantees that a winning move which uses the last move completes the level rather than showing the out-of-moves state.

### 10.3 Actions by status

| Status | Allowed actions |
|---|---|
| `PLAYING` | All gameplay actions, grant moves, undo, restart. |
| `OUT_OF_MOVES` | Grant moves, restart; undo in refund mode only. Gameplay actions are rejected. |
| `LEVEL_COMPLETED` | Restart/replay, navigation. Gameplay actions, granting moves and undo are rejected. |

### 10.4 Granting additional moves

- The amount must be a positive integer.
- Granting does not cost a move.
- If the status is `OUT_OF_MOVES`, granting moves transitions the game back to `PLAYING` once the budget is greater than zero.
- Granting while `PLAYING` is allowed by the engine, although the MVP UI only offers it from the out-of-moves overlay.
- Granting after `LEVEL_COMPLETED` is rejected.
- The out-of-moves overlay offers **Get +5 moves**. No advertising SDK is added (`docs/adr/0013-offline-expo-go-on-android.md`); a rewarded ad would call the same grant use case.

### 10.5 Restarting

- Restart is an application-level operation, not a domain reducer action.
- Restart reinitializes the level from its immutable `LevelDefinition`. For a generated level this is the same level, not a new one; a new level is a separate "New level" action.
- The move budget returns to the level's initial value.
- The category and card state returns to the level's initial state.
- Restart costs zero moves.
- On screen the old cards fade and the level is dealt again (section 12.9).

### 10.6 Undo

Undo takes back the last **card movement**. It is an application-level operation on an in-memory history, not a reducer action.

- Undoable: draw, recycle, tableau move, waste move to the tableau, activating a category card or stack, a Send back, and a correct word assignment (a completing one included: its cards, the slot, `removedCardIds` and `completedCategoryIds` all return).
- Not undoable: an incorrect word association and granting moves. They add nothing to the history, so Undo skips them and takes back the last card movement before them. A charged association stays spent. With `refund` undo and `free` associations, no move is lost for good.
- The board comes from the snapshot taken before that card movement. `movesRemaining` never does; it is computed from the current value, then the status is resolved (section 10.2).
- The **Undo** option (section 12.4; default `charge`) picks the budget rule. It is read at each undo, so a change applies at once, also mid-game:

| Mode | `movesRemaining` after Undo | Undo at `OUT_OF_MOVES` |
|---|---|---|
| `charge` (active) | unchanged: the undone move stays spent | no |
| `refund` | current value + 1: the undone move comes back | yes, back to `PLAYING` |

- Undo is unavailable at `LEVEL_COMPLETED` and with an empty history.
- The history holds at most the **Undo depth** option's snapshots (default 50; the oldest is dropped), is never saved, and is cleared by a restart or a load. After a relaunch it is empty.
- The cards fly back the way they came (section 5.6), and a card that is covered again turns back over (section 5.5).
- Undo saves the restored state like any applied action. A rejected or unavailable undo saves nothing.

---

## 11. Invariants

The game-state validator must enforce these invariants after initialization and after every applied action.

1. Every card in the card registry has exactly one active location (a tableau column, the draw pile, the waste pile, a foundation slot, or the saved words of a category card), or is explicitly removed, but never both.
2. No card ID appears more than once across all active locations, saved words included.
3. Every card references an existing category.
4. Each category has exactly one category card and exactly `requiredCount` word cards in the level definition.
5. A foundation slot contains at most one category card.
6. Every assigned word in a foundation slot matches that slot's category, and a slot never contains more than its category's `requiredCount` words. A category card's saved words are fewer than its category's `requiredCount`.
7. Assigned and saved word cards do not appear in the tableau, draw pile, or waste pile.
8. Only valid face-up stacks can be moved.
9. `movesRemaining` is never negative.
10. Completed categories have no cards in any active location, saved words included.
11. A tableau column, ordered bottom to top, contains zero or more face-down cards followed by face-up cards. No face-up card is below a face-down card.
12. Every non-empty tableau column has a face-up top card, except a lock that still misses a key (section 13).
13. Draw pile cards are face-down. Waste pile and foundation cards are face-up.
14. The status is consistent with the category completion and move-budget rules in section 10.2.
15. The foundation contains exactly the configured number of slots.
16. In a tableau column, a face-up category card is the top card.
17. A lock that misses a key is face-down. The state's locks are the level's locks.
18. Every collected key is a key of a lock, and is listed once.
19. A key that is face-up, or has left the board, is collected.
20. Saved words are face-up word cards of their category card's category. A category card with saved words is never in a foundation slot.

---

## 12. Screens and flows

User-facing text lives in `src/presentation/i18n/`: one table per language (German is the default, section 12.7), for every screen (ADR-0031, ADR-0040).

### 12.1 Difficulty picker (start screen)

- The title is the app's name: "Solitaire" as nine tilted word cards and "Associations" as large text under it. There is no subtitle and no How to play button; How to play is in the game menu (section 12.2).
- Below it, three levels. **Continue (difficulty)** is highlighted and first, only for a saved generated game that is `PLAYING` or `OUT_OF_MOVES`; without one, nothing else is highlighted. Then **Easy**, **Medium**, **Hard** and **Custom game**, in that order, as one group of identical full-width buttons showing only their name. After a wider gap follows **Settings**, a small, centred, rounded button with a gear and its label, 44 points high.
- On a short screen the buttons and spacing shrink, so that everything fits a 360 × 640 phone with both system bars at the normal font size. With a larger font or the error box the screen scrolls.
- **Custom game** opens the Custom game screen (section 12.3) and **Settings** the Settings screen (section 12.7), both in every build. Neither asks about a game in progress here.
- With such a game in progress, picking a difficulty first asks to confirm replacing it.
- The save is read when the screen appears and again when it regains focus. Continue, the difficulties and Custom game are disabled until it is read.
- Picking a difficulty opens the game screen at once, which searches for the level behind the shuffle (section 12.9). A failed search returns here and shows "The level could not be loaded", the error and **Try again**, which retries the same difficulty without asking again. Leaving the screen clears it.

### 12.2 Game screen

- The header is one row: a round **Back** button on the left, a long status pill in the middle (level name, category progress and the moves left, as a badge at its right end) and a round **Menu** button on the right, the same size as Back. For a generated level, the level name is the difficulty, named in the current language from the level ID (Leicht, Mittel, Schwer in German). The Continue button, the replace dialog and the win overlay name it the same way, so a saved game shows the current language too.
- Menu: **Resume**, **Restart level**, **New level**, **How to play**, **Home screen**. Restart and New level ask for confirmation. A tap outside the menu card, system bar strips included, closes the menu like **Resume**, without a sound; a tap on the card outside its buttons does nothing. The other dialogs and overlays do not close this way.
- Win: the flight of a tapped last card, then the completion animation of the last category, then 24 small cards and confetti pieces burst from its slot and fall (700 ms), then the win overlay opens and its star pops. The sound, haptic and banner come at once. A tap on the board meanwhile opens the overlay at once; **Back** leaves as usual and **Menu** is disabled. A saved game that is already complete opens the overlay without a burst.
- Win overlay: **New level**, **Play again** (restarts at once, section 12.9) and **Home screen**.
- The moves badge pulses when a move leaves 5 moves or fewer. Granted moves count up.
- Out-of-moves overlay: **Get +5 moves**, **Restart level** (asks for confirmation) and **Home screen**. When undo is available there (refund mode, section 10.6), **Undo** comes first.
- The game screen has no Settings button. Settings opens only from the start screen (section 12.7, ADR-0029).
- A bar under the board holds **Undo**. It is disabled while undo is unavailable (section 10.6) and during a drag. Undo shows the hint "Move undone."
- While the player is stuck (section 8.6) with an occupied slot, the hint "Stuck? Send a category back. Its words are kept." stays on. With no occupied slot it is "No useful moves left.", because there is nothing to send back. A brief hint can cover it; it returns afterwards.
- While stuck and at least one slot is occupied, **Send back** shows next to Undo; otherwise it is hidden. It fades in and out in 200 ms while Undo slides over. A tap makes it look pressed and shows "Tap a slot to send back its category." in place of any other hint. While the player picks, every occupied slot shows a pulsing ring in the selection color; the ring goes when the pick ends. A tap on an occupied slot sends that slot back. A tap on Send back again, on an empty slot, on a card, on a column or on the draw pile cancels at no cost. Send back is tap only; a drag cancels the pick and lifts nothing. Undo, Restart and New level also cancel it.
- **How to play** uses the free height of the screen, clear of the system bars. While more text waits below, its bottom edge fades out; at the end the fade is gone. The text names what the board shows ("the spaces with a +", "the face-down pile") and never Tableau, Foundation or Waste pile.
- **New level** exists only for generated levels and uses the same difficulty. A Custom game has no preset, so it offers no New level.
- While a new level is generating, the old cards are gone behind the shuffle (section 12.9) and the old game accepts no action and saves nothing, so it cannot overwrite the new save. **Menu** is disabled.
- A failed New level brings the old game back: after the menu, the confirmation dialog opens again with the error and **Try again**; after a win, the win overlay shows the error and **New level** is the retry.
- A level that cannot be loaded shows "The game could not be loaded" with **Try again** and **Back**.
- **Back** while a level is searched for cancels it: a new game returns to the screen that started it, New level returns to the old board. The hardware key and gesture do the same.
- The draw pile is the only draw and recycle control: tapping it draws, and once it is empty, tapping it recycles the waste pile (section 7.3). There is no separate recycle button. With both piles empty it is disabled.

### 12.3 Custom game

- The `/custom` screen, reached from the **Custom game** button on the start screen, in every build (ADR-0038). Its text follows the Language setting.
- **Back**, the same round button as on the game screen, returns to the start screen; when this screen was opened without history, it opens the start screen.
- Twelve settings, each a stepper with value, unit and explanation, in two sections. **Your level** ("Dein Level"): category slots, columns, draw pile, moves to solve, spare moves, mixing, locks, keys per lock, draw and place in turn. **Finishing touches** ("Feinschliff"): face-down cards in the first column, pile pick-ups, mixing difference. Ranges, steps and starting values are in `docs/generation.md` section 2.1.
- With 0 locks, keys per lock is greyed out but keeps its value.
- A stepper moves by its step and stops at its range: its − or + is disabled at the limit. Steppers are disabled while the values load.
- On open the screen shows the saved values, or the starting values when none are saved or the saved entry is invalid. Every step is saved at once, so the values are still there after leaving the screen or restarting the app.
- **Reset to defaults**, below the last setting, asks first, then restores and saves all twelve starting values. It is disabled while every setting has its starting value, and whenever the steppers are.
- **Start game** is pinned to the bottom of the screen, below the scrolling list of settings. The error box shows directly above it, so it is visible without scrolling.
- **Start game** opens the game screen at once, in place of this one, and it searches for a level (`docs/generation.md` section 4). The level is named **Custom**; Back from it returns to the start screen.
- With a game in progress, Start game first asks "Start a new game?", the same dialog as the start screen. Only Confirm searches; Cancel changes nothing.
- If no level is found within the Custom time limit (section 12.4, default 5 seconds), this screen comes back with an error box titled "The level could not be generated": "No level was found with these settings within 5 seconds." (the number is the limit used) followed by the most-missed check, for example "Most common problem: Mixing." With no missed check, the first sentence stands alone. Any other failure shows the general error text. Changing a value, Reset or leaving clears the message. The game in progress is untouched.
- Start game is the retry.

### 12.4 Advanced settings

- Reached only from the **Advanced settings** button, the last item on the Settings screen (section 12.7), in every build (ADR-0040). The text follows the Language setting.
- **Back**, the same round button as on the game screen, returns to Settings; when this screen was opened without history, it opens the start screen. The rows look like the Custom steppers and are grouped under **Generation**, **Gameplay**, **Cards**, **Drag**, **Motion**, **Haptics** and **Sound**. Ranges, steps and defaults:

| Section | Row | Default | Range | Step |
|---|---|---|---|---|
| Generation | Word bank | the language's huge bank | the banks of the chosen language | — |
| Generation | Quick play time limit | 3.0 s | 0.5 – 15 s | 0.5 s |
| Generation | Custom time limit | 5 s | 1 – 30 s | 1 s |
| Generation | Seeds per request | 50 | 5 – 200 | 5 |
| Generation | Candidate levels | 10 | 1 – 30 | 1 |
| Generation | Solver branches | 10 | 1 – 50 | 1 |
| Generation | Unsolved levels rank | By difficulty | By difficulty / First / Last | — |
| Gameplay | Wrong association | Costs 1 move | Costs 1 move / Free | — |
| Gameplay | Undo | Charge | Charge / Refund | — |
| Gameplay | Undo depth | 50 | 1 – 100 | 1 |
| Cards | Break words below | 80% | 70 – 100% | 5% |
| Drag | Drag help | On | On / Off | — |
| Drag | Drag starts after | 7 pt | 0 – 30 pt | 1 pt |
| Drag | Snap-back time | 180 ms | 0 – 600 ms | 20 ms |
| Drag | Dragged card scale | 105% | 100 – 130% | 1% |
| Drag | Throw speed | 900 pt/s | 200 – 3000 pt/s | 100 pt/s |
| Drag | Throw aim cone | 30° | 5 – 60° | 5° |
| Drag | Near-miss reach | 1.0 card widths | 0 – 2 card widths | 0.1 |
| Drag | Throw flight time | 260 ms | 60 – 800 ms | 20 ms |
| Drag | Drag tilt | 10° | 0 – 25° | 1° |
| Drag | Throw spin | 15° | 0 – 45° | 1° |
| Drag | Landing bounce | 8% | 0 – 30% | 1% |
| Drag | Dragged run spacing | 25% | 10 – 100% | 5% |
| Motion | Word joins category | Dip and pop | Dip and pop / Gold glow | — |
| Motion | Category completes | Dip and pop | Dip and pop / Gold glow | — |
| Haptics | Vibration strength | Light | Off / Light / Medium / Strong | — |
| Sound | Draw | Classic | Classic / Marimba / Mix | — |
| Sound | Foundation | Hop | Chord / Hop | — |
| Sound | Place | Duo | Classic / Marimba / Duo / Kalimba | — |
| Sound | Tap, Undo, Thud, Recycle, Send back, Restart, Deal, Error, Unlock, Grant, Category, Win, Lose | Mix | Classic / Marimba / Mix | — |

The Word joins category row also sets the style of the smaller pulse on a tableau placement (section 6.2).

The Sound rows are the sound menu: Tap, Draw, Place, Foundation, Undo, Thud, Recycle, Send back, Restart, Deal, Error, Unlock, Grant, Category, Win and Lose (section 12.5). Foundation switches between two versions of its own: **Chord**, notes of the Category sound struck together, and **Hop**, its first note and then its last. Place adds **Kalimba**, a second blend on a thumb piano, and calls its Mix **Duo**. Otherwise each row switches its own sound between the recorded file (**Classic**), the game's own sound (**Marimba**) and a blend of the two (**Mix**), from the next sound on, also in a game in progress. Every sound that a new player hears, every Mix, both Foundation versions and Kalimba share one finish and one tiny room (ADR-0064); so does Draw's Classic. The other Classic sounds and Marimba do not. A step on a Sound row plays the newly chosen sound at once, in place of the button's Tap sound; with **Sound** off it plays nothing. Reset to defaults plays no preview. Select has no row, because it is silent.

- **Word bank**: the banks of the chosen language (section 12.7) as buttons, the one in use marked. English has three, "Englisch (klein)", "Englisch (groß)" and "Englisch (riesig)" ("English (small)", "(large)" and "(huge)"). German has the same three, "Deutsch (klein)", "(groß)" and "(riesig)" ("German (small)", "(large)" and "(huge)"). A change applies to the next new game. Words of one bank never appear in a game of the other, because a save holds its level (ADR-0027). While the bank differs from the one this screen opened with, the text of section 12.7 below the buttons says when the new words start.
- **Drag help**: a switch for the throws and near misses of section 5.6.
- The **Drag** section ends with the **Throw lab** row, which opens the Throw lab (below).
- A choice row steps through its choices with − and +. A step applies at once and is saved; a generation already running keeps the values it started with.
- **Candidate levels** and **Unsolved levels rank**: `docs/generation.md` §4.2.
- **Break words below**: a long word on a card breaks into two lines, at its hand-picked point, once one line would need less than this share of its normal size. A word without a split point stays whole. A change shows in the next game opened.
- **Vibration strength** sets every haptic of the game. **Light**: a selection tick for select, draw and recycle, a light impact for a move, the success and warning notifications. **Medium**: a medium impact for the first two groups, the same notifications. **Strong**: a heavy impact for the first two groups, and two heavy impacts for success and for warning, further apart for warning. **Off**: none. A step on the row vibrates at once with the move haptic of the new level (none at Off). A change applies from the next vibration, also in a game in progress. Reset to defaults plays no preview.
- **Reset to defaults** asks first, then restores and saves the default of every setting on this screen: Drag help goes On and Word bank to the huge bank of the chosen language. It leaves Sound, Language and Theme (section 12.7) alone and does not cancel the game in progress.
- The last line shows the latest sound playback failure since the app started, or none.
- Drag help and Word bank are saved as player settings, with Sound, Language and Theme of the Settings screen (section 12.7, ADR-0057).

#### Throw lab

A screen for tuning the throw on the phone, in every build. **Back** returns to Advanced settings.

- **Practice table:** the real board on one fixed table of four categories of four words each, in the Language setting. It shows 99 moves, and nothing costs one, also not a wrong association. There is no undo, menu, New level or saved game: nothing on it is saved, and the game in progress is left as it is. **Reset table** deals it again, and a completed table is dealt again after 1.5 s.
- **Sliders:** Throw speed, Throw flight time, Throw spin, Drag tilt, Dragged card scale and Landing bounce, with the ranges and steps of the table above. A change applies at once and is saved, so it also applies in a game. **Reset to defaults** restores these six only, without asking. The **Sliders** button folds the panel away.
- **Release picture:** after each release, an arrow along the flick with its speed, the aim cone when the release is fast enough to throw, an outline on each pile that competed and a filled one on the chosen pile, and a line naming it: **Throw**, **Near miss**, **Under the finger** or **No target**. It goes at the next pickup, at Reset table, when the board scrolls and when the panel folds.
- **Slow motion:** what happens after a release (flight, bounce and snap-back) takes four times as long, on this screen only; the switch is not saved.
- **Copy values** puts the six values on the clipboard, one line each.
- **Drag help** is on here whatever the setting says, because without it nothing can be thrown.

### 12.5 Sound

- Every action plays at most one short sound; haptics do not depend on the Sound setting, and their strength is the setting of section 12.4. Sounds play even with the silent switch on and mix with music from other apps. With **Sound** off (section 12.7) nothing plays.
- When one action has several outcomes, the highest row of the table wins.

| Priority | Sound | When |
|---|---|---|
| 1 | Win / Lose | the level is completed / the status becomes out of moves |
| 2 | Category / Unlock | a category is completed and the level is not / a lock opens (its last key is collected) |
| 3 | Place | a tableau move is applied |
| 3 | Foundation | a category activation or a correct word assignment is applied |
| 3 | Error / Thud | an incorrect association that costs a move / one that is free (section 9), a rejected move, or a drag released over no target (section 5.6) |
| 4 | Draw, Recycle, Send back, Undo, Restart, Grant | the action succeeds |
| 5 | Select, Tap | the first selection of a card or the start of a drag / any non-card button; Android Back closing a screen, search or dialog, not the app |

- Foundation plays as Chord or Hop, and each other sound from Classic, Marimba or Mix (Place also as Kalimba), as its row in the sound menu says (section 12.4).
- A cue whose file is set to none in the code plays nothing; the action does not fall back to a lower row.
- A rejection because the game is over plays nothing. **Deal** plays when the deal of a new level starts (section 12.9): from the start screen, Custom or New level. Restart and Play again keep the Restart sound.

### 12.6 3D board (removed)

The game has one board. The 3D board was removed (ADR-0045); a **Board** choice saved by an older version is ignored.

### 12.7 Settings and themes

- The **Settings** screen (`/settings`) is for players and exists in every build, reached only from the Settings button on the start screen (section 12.1); the game screen has no way to open it (section 12.2). It looks like Advanced settings (section 12.4): a round **Back** button like the game's, the greeting "Hab dich lieb 🫶 — Sascha" in a script font (Dancing Script) in every language and theme, black in Sunny Meadow and white in the others (ADR-0050, ADR-0051), the title and a scrolling list of rows, in this order. **Back** works as on the Custom screen (section 12.3); there is no Done button. Each change applies at once and is saved as a player setting; a restart keeps it.
  - **Sound**: On (default) / Off, as two buttons below each other like Language, the one in use marked. Turning it on plays the tap sound (section 12.5).
  - **Language**: Deutsch (default) / English, each named in its own language, as two buttons like the themes, the one in use marked. A change also picks the new language's huge word bank (section 12.4). The text of every screen changes at once, with no restart; only the words on the cards wait for the next new game (a difficulty, Custom or New level), and the game in progress keeps its words. Plain text with an info icon below says "English words start with your next new game." ("Deutsche Wörter gibt es ab dem nächsten neuen Spiel.") while the word bank differs from the one the screen opened with: switching back removes it, going back to the start screen forgets it, and opening Advanced settings and coming back keeps it. The language is never taken from the phone's locale (ADR-0031).
  - **Theme**: the list below.
  - **Advanced settings**: the last item, below the themes, a small centered button with a thin outline and no fill, so it stands back from the settings above it. It opens the screen of section 12.4.
- **Theme** lists every shipped look, the one in use marked; a tap applies it at once to every screen and saves it as a player setting. The game itself (cards, moves, save) does not change.
- In every theme, face-up word and category cards have a fine translucent line just inside their edge, and every card casts a wide, soft shadow.
- Themes: **Sunny Meadow** (default): a sunny meadow behind every screen, a blue header pill, a yellow moves badge, round blue buttons, cream word cards, yellow category cards with a plain `x / n` count, blue diamond card backs, white dashed empty places and a blue Undo pill, in Nunito. **Classic Felt**: green felt, a gold count pill and the phone's own font. **Neon Horizon**: a night sky with a planet, mountains and a glowing pink horizon over a blue grid floor, a violet header pill and round buttons with softly glowing cyan edges, a lavender moves badge that turns into a near-black sign with a glowing pink edge at 5 moves or fewer, icy lavender word cards, saturated orchid category cards with a soft pink edge and count pill, violet diamond card backs with cyan lines and a faint pink inner glow, cyan dashed empty places, cyan main buttons and a magenta ring on a selected word card and a white one on a selected category card, in Nunito.
- At launch the splash screen stays up until the saved theme is read, so the first screen already has the chosen look. A saved theme the app no longer ships shows the default theme.

### 12.8 Screen transitions

- Opening a screen from another (start screen to a game, to Settings, to Custom game or to Advanced settings) slides the new screen in from the right while the screen below moves out by a full width to the left; Back, the hardware back button and the back gesture play the same slide in reverse, 400 ms either way, and the leaving screen's content stays visible until it is off screen (ADR-0033). The theme's background stays behind the screens and scrolls the same way about a third of a screen width, slower than the screens, so the screens seem to pan across one landscape (ADR-0028).
- The background's position follows the screen's depth: the start screen is depth 0, every other screen, Settings and Advanced settings included, depth 1. Start game (Custom game to game) replaces one screen with another at depth 1, sliding as when a screen opens while the background stays still, and **New level** stays on the game screen; the start screen always shows the same stretch of background.
- Sunny Meadow and Neon Horizon pan. Classic Felt has a flat background, so only the screens move. The pan has no advanced setting and no Reduce Motion handling (ADR-0025).

### 12.9 Dealing

- A new game, **New level**, **Restart level** and **Play again** deal the level. **Continue** shows the board at once.
- While a level is searched for, the board is empty, the header shows no categories or moves, and a small deck is shuffled in the middle above "Dealing a new level…". It lasts as long as the search. The deal then moves the deck to the draw pile first.
- The deal starts once the screen has slid in. Cards fly from the draw pile face-down, row by row across the columns; then the top card of each column flips. A locked lock stays locked. It takes about 1.2 s at every difficulty.
- A tap on the board, the piles or the bar finishes the deal at once and does not also play a card. **Menu** finishes it and opens; **Back** leaves.
- Before the deal of a New level, Restart or Play again, the old cards fade out in about 0.15 s. Nothing can be played from that tap until the deal ends, and the win and out-of-moves overlays are gone.
- There is no setting; the deal always plays (ADR-0025).

### 12.10 Recovery screen

- A screen that cannot be drawn is replaced by a short message and **Back to start**, in the player's theme and language; if the start screen itself failed, the button draws it again.
- If the whole app around the screens failed, the message uses the default theme and German. If only the theme's background art failed, the app carries on over the plain screen color.
- A failure deletes no save and no setting; a new game from the start screen replaces a save that keeps failing.

---

## 13. Locked cards

A level can have up to four **locks** (`docs/level-format.md` §4.4). Easy has none, Medium has 1 to 2 and Hard has 3 to 4, with 1 to 3 keys each (`docs/level-format.md` §9.2); the Custom generator takes the counts from its settings (`docs/generation.md` §2.1).

- **Lock and keys.** A lock is a tableau card with one or more **keys**. A key belongs to exactly one lock and is an ordinary word or category card. A lock is never a key. Locks are never in the draw pile. Keys start face-down in the tableau, never face-up at the deal and never in the draw pile. A key may lie under another lock, so one lock can have to open before the key of the next is reachable. A key never lies in the same column as its own lock.
- **Locked.** A lock is locked while at least one of its keys is not collected. A locked card is face-down and hides its text and kind, whether it lies buried or on top of its column.
- **Inert.** A locked lock on a column top cannot be selected, lifted, activated, assigned, moved or dropped on, so its column is blocked. The engine rejects such a move with `CARD_LOCKED` (the lock is the moved card) or `DESTINATION_LOCKED` (the lock is the destination top), at no cost.
- **Collecting.** A key is collected the first time it turns face-up: flipped as a new column top (section 5.5). Collection is permanent: a recycle or a later move does not undo it. Collecting costs no move.
- **Unlocking.** When the last key is collected, a lock that is a column top flips face-up at once. A buried lock becomes an ordinary face-down card and flips, like any card, when it is exposed. Opening a lock costs no move.
- **After a move.** Collecting and unlocking happen after the action's flip and before the status is resolved, so a key flipped by a move counts in the same action.
- **Undo and restart.** The collected keys are part of the game state: undo of the move that exposed a key un-collects it, and restart closes every lock (section 10.5, 10.6).
- **On the board.** The board shows lock and key in one color and one shape (red ●, orange ▲, violet ■, white ◆), never the color alone. A face-down lock or an uncollected key shows a lock or key icon with its shape on the strip of its card back. A locked lock on a column top is drawn as a dark slate card with a large lock, its shape and a `collected / total` pill, and no word. A collected key is not marked. Accessibility labels and a Reduce Motion variant are not offered (ADR-0025).
- **Hint.** A tap on a locked top lock, or a move that the engine rejects as `CARD_LOCKED` or `DESTINATION_LOCKED`, shows "Needs N more keys." (N is the number of keys not collected). A tap costs no move and keeps the selection.
- **Refused.** A tap on a locked top lock, or a move rejected because of it, rattles the lock 8 degrees to each side.
- **Motion.** A collected key flies from its card to its lock (onto the mark on the strip of a buried lock), the pill counts up, and a lock that opens turns over to its face (section 5.5) with the Unlock sound (section 12.5). The flight never blocks input, and it is skipped when a card is not on screen.
- **Solvable.** A generated level opens every lock in its witness solution: each key turns face-up before the solution first touches its lock (`docs/generation.md` §3.4).
