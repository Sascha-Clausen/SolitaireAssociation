import { router } from 'expo-router';
import { useSettingsScreen } from '@/presentation/hooks/use-settings-screen';
import { SettingsScreen } from '@/presentation/screens/settings-screen';

/** Back goes to the previous screen, or to the start screen when this one was opened directly. */
function goBack() {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/');
}

function openAdvanced() {
  router.push('/options');
}

/** The player's settings: a route in every build, opened from the start screen's Settings button. */
export default function SettingsRoute() {
  const settings = useSettingsScreen();

  return (
    <SettingsScreen
      onBack={goBack}
      sound={settings.sound}
      onSoundChange={settings.setSoundEnabled}
      dragHelp={settings.dragHelp}
      onDragHelpChange={settings.setDragHelpEnabled}
      languages={settings.languages}
      onLanguageChoose={settings.chooseLanguage}
      wordBanks={settings.wordBanks}
      onWordBankChoose={settings.chooseWordBank}
      wordBankNoticeVisible={settings.wordBankNoticeVisible}
      themes={settings.themes}
      onThemeChoose={settings.chooseTheme}
      onAdvanced={openAdvanced}
    />
  );
}
