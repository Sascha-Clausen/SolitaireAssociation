import { router } from 'expo-router';
import { useCustomSettings } from '@/presentation/hooks/use-custom-settings';
import { DEAL_PARAM } from '@/presentation/navigation/screen-transition';
import { CustomSettingsScreen } from '@/presentation/screens/custom-settings-screen';

/** The game replaces this screen, so Back from the game returns to the start screen. */
function openLevel(levelId: string) {
  router.replace({ pathname: '/game/[levelId]', params: { levelId, [DEAL_PARAM]: '1' } });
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
  const { viewModel, loading, generating, error, step, reset, generate } =
    useCustomSettings(openLevel);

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
