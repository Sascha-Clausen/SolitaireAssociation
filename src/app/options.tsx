import { router } from 'expo-router';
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

/** The Advanced settings: a route in every build, opened from the last row of Settings. */
export default function OptionsRoute() {
  const { viewModel, step, reset } = useOptions();

  return <OptionsScreen viewModel={viewModel} onStep={step} onReset={reset} onBack={goBack} />;
}
