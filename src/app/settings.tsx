import { router, useIsFocused } from 'expo-router';
import { useHardwareBackSound } from '@/presentation/hooks/use-hardware-back-sound';
import { useSettingsScreen } from '@/presentation/hooks/use-settings-screen';
import { goBack } from '@/presentation/navigation/go-back';
import { SettingsScreen } from '@/presentation/screens/settings-screen';

function openAdvanced() {
  router.push('/options');
}

/** The player's settings: a route in every build, opened from the start screen's Settings button. */
export default function SettingsRoute() {
  const settings = useSettingsScreen();
  useHardwareBackSound(useIsFocused());

  return (
    <SettingsScreen
      onBack={goBack}
      sound={settings.sound}
      onSoundChange={settings.setSoundEnabled}
      languages={settings.languages}
      onLanguageChoose={settings.chooseLanguage}
      wordBankNoticeVisible={settings.wordBankNoticeVisible}
      themes={settings.themes}
      onThemeChoose={settings.chooseTheme}
      onAdvanced={openAdvanced}
    />
  );
}
