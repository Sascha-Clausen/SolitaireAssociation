import { Redirect, router } from 'expo-router';
import { devToolsEnabled } from '@/infrastructure/services/dev-tools';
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

/** The Custom settings need development tools on; without them the start screen opens. */
export default function CustomRoute() {
  if (!devToolsEnabled()) {
    return <Redirect href="/" />;
  }

  return <CustomSettingsRoute />;
}

function CustomSettingsRoute() {
  const { viewModel, loading, generating, error, step, generate } = useCustomSettings(openLevel);

  return (
    <CustomSettingsScreen
      viewModel={viewModel}
      loading={loading}
      generating={generating}
      error={error}
      onStep={step}
      onGenerate={generate}
      onBack={goBack}
    />
  );
}
