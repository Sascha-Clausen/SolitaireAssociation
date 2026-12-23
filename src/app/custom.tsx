import { useCallback } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useCustomSettings } from '@/presentation/hooks/use-custom-settings';
import { CustomSettingsScreen } from '@/presentation/screens/custom-settings-screen';

/** The game replaces this screen, so Back from the game returns to the start screen. */
function openLevel(levelId: string) {
  router.replace({ pathname: '/game/[levelId]', params: { levelId } });
}

/** Back goes to the previous screen, or to the start screen when this one was opened directly. */
function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}

export default function CustomRoute() {
  const { viewModel, loading, generating, error, step, reset, generate, cancel } =
    useCustomSettings(openLevel);

  // On blur, not only on unmount: the leaving screen stays mounted for its slide (ADR-0033).
  useFocusEffect(useCallback(() => cancel, [cancel]));

  return (
    <CustomSettingsScreen
      viewModel={viewModel}
      loading={loading}
      generating={generating}
      error={error}
      onStep={step}
      onReset={reset}
      onGenerate={generate}
      onBack={goBack}
    />
  );
}
