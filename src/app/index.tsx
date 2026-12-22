import { useCallback, useRef } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useDifficultyPicker } from '@/presentation/hooks/use-difficulty-picker';
import { DEAL_PARAM } from '@/presentation/navigation/screen-transition';
import { DifficultyPickerScreen } from '@/presentation/screens/difficulty-picker-screen';

function openLevel(levelId: string) {
  router.push({ pathname: '/game/[levelId]', params: { levelId } });
}

/** A game that was just created opens with a deal; Continue does not. */
function openNewLevel(levelId: string) {
  router.push({ pathname: '/game/[levelId]', params: { levelId, [DEAL_PARAM]: '1' } });
}

function openCustom() {
  router.push('/custom');
}

function openSettings() {
  router.push('/settings');
}

export default function DifficultyPickerRoute() {
  const { viewModel, loading, generating, error, generate, retry, reload } =
    useDifficultyPicker(openNewLevel);
  const focusedOnce = useRef(false);

  // Read the save again when returning from a game. The first focus is skipped because
  // `useDifficultyPicker` already reads it on mount.
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        reload();
      } else {
        focusedOnce.current = true;
      }
    }, [reload]),
  );

  return (
    <DifficultyPickerScreen
      viewModel={viewModel}
      loading={loading}
      generating={generating}
      error={error}
      onNewGame={generate}
      onContinue={openLevel}
      onRetry={retry}
      onCustom={openCustom}
      onSettings={openSettings}
    />
  );
}
