import { Redirect, router } from 'expo-router';
import { useOptions } from '@/presentation/hooks/use-options';
import { OptionsScreen } from '@/presentation/screens/options-screen';

/** Back goes to the previous screen, or to the start screen when this one was opened directly. */
function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}

/** The Options exist only in a development build: a release build goes to the start screen. */
export default function OptionsRoute() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }

  return <OptionsRouteContent />;
}

function OptionsRouteContent() {
  const { viewModel, step, sound, stepSound, reset } = useOptions();

  return (
    <OptionsScreen
      viewModel={viewModel}
      onStep={step}
      sound={sound}
      onSoundStep={stepSound}
      onReset={reset}
      onBack={goBack}
    />
  );
}
