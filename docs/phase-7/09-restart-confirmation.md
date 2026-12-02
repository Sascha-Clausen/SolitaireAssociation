# WP 9 — Restart Confirmation

**Context budget:** Read only the files listed. Do not touch persistence.

## Goal

Require confirmation before restarting from the menu or the out-of-moves overlay. Replay after completion stays immediate.

## Read first

- `src/presentation/screens/game-screen.tsx` (after WP 8)
- `src/presentation/components/menu-modal.tsx`
- `src/presentation/components/out-of-moves-overlay.tsx`
- `src/presentation/components/level-completed-overlay.tsx`
- `src/presentation/components/overlay-frame.tsx`
- `src/presentation/components/dialog-button.tsx`
- `src/presentation/strings.ts`

## TDD loop

Test file: `tests/components/phase-7/restart.test.tsx`.

### Test 1 — menu restart opens confirmation

1. Render `GameScreen` with a normal level.
2. Open the menu and press `menu-restart-button`.
3. Assert `restart-confirm-modal` is visible and the move count has not reset.
4. Run:
   ```bash
   npx jest tests/components/phase-7/restart.test.tsx -t "menu restart opens confirmation"
   ```
5. Expected red: the menu restarts immediately.
6. Create `ConfirmModal` and wire `requestRestart`.
7. Rerun until green.

### Test 2 — cancel preserves state

1. Draw once so moves change.
2. Open restart confirmation and press `confirm-modal-cancel`.
3. Assert the modal is closed and moves are still reduced.
4. Run targeted.
5. Rerun until green.

### Test 3 — confirm resets the level

1. Draw once.
2. Open restart confirmation and press `confirm-modal-confirm`.
3. Assert the initial move count and board are restored.
4. Run targeted.
5. Rerun until green.

### Test 4 — out-of-moves restart also confirms

1. Use a one-move level and draw to reach the overlay.
2. Press `out-of-moves-restart-button`.
3. Assert `restart-confirm-modal` is visible.
4. Run targeted. Route the overlay restart to `requestRestart`.
5. Rerun until green.

### Test 5 — replay is immediate

1. Show a completed level.
2. Press `completion-replay-button`.
3. Assert the level restarts without `restart-confirm-modal`.
4. Run targeted.
5. Rerun until green.

## Implementation

Create `src/presentation/components/confirm-modal.tsx`:

```tsx
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../theme';
import { DialogButton } from './dialog-button';
import { OverlayFrame } from './overlay-frame';

export type ConfirmModalProps = {
  readonly visible: boolean;
  readonly title: string;
  readonly body: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly testID?: string;
};

export function ConfirmModal({
  visible,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  testID,
}: ConfirmModalProps) {
  return (
    <OverlayFrame visible={visible} onClose={onCancel} testID={testID ?? 'confirm-modal'}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
      <View style={styles.actions}>
        <DialogButton
          label={confirmLabel}
          tone="danger"
          onPress={onConfirm}
          testID="confirm-modal-confirm"
        />
        <DialogButton
          label={cancelLabel}
          onPress={onCancel}
          testID="confirm-modal-cancel"
        />
      </View>
    </OverlayFrame>
  );
}

const styles = StyleSheet.create({
  title: {
    color: colors.textOnDark,
    fontSize: typography.heading.fontSize,
    fontWeight: '700',
    textAlign: 'center',
  },
  body: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 15,
    lineHeight: 20,
    textAlign: 'center',
  },
  actions: {
    gap: spacing.sm,
  },
});
```

Add to `strings.ts`:

```ts
confirm: {
  restartTitle: 'Restart level?',
  restartBody: 'Your progress in this level will be lost.',
  restartConfirm: 'Restart',
  restartCancel: 'Keep playing',
},
```

In `GameScreen`:

```ts
const [restartConfirmVisible, setRestartConfirmVisible] = useState(false);

const requestRestart = () => {
  setMenuVisible(false);
  setRestartConfirmVisible(true);
};

const cancelRestart = () => setRestartConfirmVisible(false);

const confirmRestart = () => {
  setRestartConfirmVisible(false);
  void restart();
};
```

Wire:

```tsx
onRestart={requestRestart}
onReplay={() => void restart()}
```

Render after `GameView`:

```tsx
<ConfirmModal
  visible={restartConfirmVisible}
  title={strings.confirm.restartTitle}
  body={strings.confirm.restartBody}
  confirmLabel={strings.confirm.restartConfirm}
  cancelLabel={strings.confirm.restartCancel}
  onConfirm={confirmRestart}
  onCancel={cancelRestart}
  testID="restart-confirm-modal"
/>
```

## Do not

- Do not use `Alert.alert`.
- Do not confirm replay after completion.
- Do not reset completed-level progress on restart.

## Done when

```bash
npx jest tests/components/phase-7/restart.test.tsx
npm test
npm run typecheck
npm run lint
```

All pass.
