import { useCallback, useRef } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useDifficultyPicker } from '@/presentation/hooks/use-difficulty-picker';
import { NEW_GAME_ID } from '@/presentation/navigation/new-game-route';
import { useNewGame } from '@/presentation/new-game/new-game-context';
import { DifficultyPickerScreen } from '@/presentation/screens/difficulty-picker-screen';

function openLevel(levelId: string) {
  router.push({ pathname: '/game/[levelId]', params: { levelId } });
}

/** The game screen opens at once and searches for the level itself. */
function openNewGame() {
  router.push({ pathname: '/game/[levelId]', params: { levelId: NEW_GAME_ID } });
}

function openCustom() {
  router.push('/custom');
}

function openSettings() {
  router.push('/settings');
}

export default function DifficultyPickerRoute() {
  const { viewModel, loading, error, generate, retry, reload } = useDifficultyPicker(openNewGame);
  const { clearFailure } = useNewGame();
  const focusedOnce = useRef(false);

  // Read the save again when returning from a game. The first focus is skipped because
  // `useDifficultyPicker` already reads it on mount. Losing focus cancels a level search.
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        reload();
      } else {
        focusedOnce.current = true;
      }
      // The error of a failed new game goes once the player leaves this screen.
      return clearFailure;
    }, [reload, clearFailure]),
  );

  return (
    <DifficultyPickerScreen
      viewModel={viewModel}
      loading={loading}
      error={error}
      onNewGame={generate}
      onContinue={openLevel}
      onRetry={retry}
      onCustom={openCustom}
      onSettings={openSettings}
    />
  );
}
