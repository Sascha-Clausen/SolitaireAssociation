import { useCallback, useRef } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { devToolsEnabled } from '@/infrastructure/services/dev-tools';
import { useDifficultyPicker } from '@/presentation/hooks/use-difficulty-picker';
import { DifficultyPickerScreen } from '@/presentation/screens/difficulty-picker-screen';

function openLevel(levelId: string) {
  router.push({ pathname: '/game/[levelId]', params: { levelId } });
}

function openCustom() {
  router.push('/custom');
}

function openOptions() {
  router.push('/options');
}

function openSettings() {
  router.push('/settings');
}

export default function DifficultyPickerRoute() {
  const { viewModel, loading, generating, error, generate, retry, reload } =
    useDifficultyPicker(openLevel);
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
      showDevOptions={devToolsEnabled()}
      onCustom={openCustom}
      onOptions={openOptions}
      onSettings={openSettings}
    />
  );
}
