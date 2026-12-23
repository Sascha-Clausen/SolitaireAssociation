import { useOptions } from '@/presentation/hooks/use-options';
import { goBack } from '@/presentation/navigation/go-back';
import { OptionsScreen } from '@/presentation/screens/options-screen';

/** The Advanced settings: a route in every build, opened from the last row of Settings. */
export default function OptionsRoute() {
  const { viewModel, step, reset } = useOptions();

  return <OptionsScreen viewModel={viewModel} onStep={step} onReset={reset} onBack={goBack} />;
}
