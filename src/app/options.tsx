import { router, useIsFocused } from 'expo-router';
import { useHardwareBackSound } from '@/presentation/hooks/use-hardware-back-sound';
import { useAdvancedPlayerSettings } from '@/presentation/hooks/use-advanced-player-settings';
import { useOptions } from '@/presentation/hooks/use-options';
import { goBack } from '@/presentation/navigation/go-back';
import { OptionsScreen } from '@/presentation/screens/options-screen';

function openThrowLab() {
  router.push('/throw-lab');
}

/** The Advanced settings: a route in every build, opened from the last button of Settings. */
export default function OptionsRoute() {
  const { viewModel, step, reset } = useOptions();
  const playerSettings = useAdvancedPlayerSettings();
  useHardwareBackSound(useIsFocused());

  return (
    <OptionsScreen
      viewModel={viewModel}
      onStep={step}
      dragHelp={playerSettings.dragHelp}
      onDragHelpChange={playerSettings.setDragHelpEnabled}
      wordBanks={playerSettings.wordBanks}
      onWordBankChoose={playerSettings.chooseWordBank}
      wordBankNoticeVisible={playerSettings.wordBankNoticeVisible}
      onReset={reset}
      onBack={goBack}
      onThrowLab={openThrowLab}
    />
  );
}
