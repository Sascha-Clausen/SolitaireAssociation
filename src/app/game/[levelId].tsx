import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '@/presentation/theme';
import { strings } from '@/presentation/strings';
import { GameScreen } from '@/presentation/screens/game-screen';

export default function GameRoute() {
  const params = useLocalSearchParams<{ levelId?: string | string[] }>();
  const levelId = Array.isArray(params.levelId) ? params.levelId[0] : params.levelId;

  const exitToLevels = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/');
  };

  if (!levelId) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.stateBox}>
          <Text style={styles.message}>{strings.game.missingLevel}</Text>
        </View>
      </SafeAreaView>
    );
  }

  // `replace` keeps one game screen on the stack, so Back from the next or new level returns to
  // the home picker rather than to the level before it.
  const openLevel = (otherLevelId: string) => {
    router.replace({ pathname: '/game/[levelId]', params: { levelId: otherLevelId } });
  };

  return (
    <GameScreen
      levelId={levelId}
      onExit={exitToLevels}
      onNextLevel={openLevel}
      onNewLevel={openLevel}
    />
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.felt,
  },
  stateBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  message: {
    color: colors.textOnDark,
    fontSize: 16,
    textAlign: 'center',
  },
});
