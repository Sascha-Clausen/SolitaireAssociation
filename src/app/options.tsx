import { Redirect, router } from 'expo-router';
import { devToolsEnabled } from '@/infrastructure/services/dev-tools';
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

/** The Options need development tools on; without them the start screen opens. */
export default function OptionsRoute() {
  if (!devToolsEnabled()) {
    return <Redirect href="/" />;
  }

  return <OptionsRouteContent />;
}

function OptionsRouteContent() {
  const { viewModel, step, sound, stepSound, board, stepBoard, dragHelp, stepDragHelp, reset } =
    useOptions();

  return (
    <OptionsScreen
      viewModel={viewModel}
      onStep={step}
      sound={sound}
      onSoundStep={stepSound}
      board={board}
      onBoardStep={stepBoard}
      dragHelp={dragHelp}
      onDragHelpStep={stepDragHelp}
      onReset={reset}
      onBack={goBack}
    />
  );
}
