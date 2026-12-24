import { useCallback } from 'react';
import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useCustomSettings } from '@/presentation/hooks/use-custom-settings';
import { useHardwareBackSound } from '@/presentation/hooks/use-hardware-back-sound';
import { goBack } from '@/presentation/navigation/go-back';
import { NEW_GAME_ID } from '@/presentation/navigation/new-game-route';
import { useNewGame } from '@/presentation/new-game/new-game-context';
import { CustomSettingsScreen } from '@/presentation/screens/custom-settings-screen';

/** The game replaces this screen, so Back from the game returns to the start screen. */
function openNewGame() {
  router.replace({ pathname: '/game/[levelId]', params: { levelId: NEW_GAME_ID } });
}

export default function CustomRoute() {
  const { viewModel, loading, error, step, reset, generate } = useCustomSettings(openNewGame);
  const { clearFailure } = useNewGame();
  useHardwareBackSound(useIsFocused());

  // The error of a failed Custom game goes once the player leaves this screen.
  useFocusEffect(useCallback(() => clearFailure, [clearFailure]));

  return (
    <CustomSettingsScreen
      viewModel={viewModel}
      loading={loading}
      error={error}
      onStep={step}
      onReset={reset}
      onGenerate={generate}
      onBack={goBack}
    />
  );
}
