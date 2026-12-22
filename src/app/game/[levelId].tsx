import { useEffect } from 'react';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '@/presentation/theme';
import { useThemedStyles, type Theme } from '@/presentation/themes';
import { useScreenEntered, type StackEvents } from '@/presentation/hooks/use-screen-entered';
import { DEAL_PARAM, REPLACED_PARAM } from '@/presentation/navigation/screen-transition';
import { useStrings } from '@/presentation/i18n/strings-context';
import { GameScreen } from '@/presentation/screens/game-screen';

export default function GameRoute() {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{
    levelId?: string | string[];
    replaced?: string;
    deal?: string;
  }>();
  const levelId = Array.isArray(params.levelId) ? params.levelId[0] : params.levelId;
  const replaced = Boolean(params.replaced);
  const navigation = useNavigation<StackEvents>();
  const entered = useScreenEntered();

  // A game that replaced another keeps the default animation while it appears (`_layout.tsx`).
  // The mark goes only once that transition has ended (as Expo Router does with its own
  // no-animation param): cleared earlier, the stack could slide the game in after all. Without
  // it, Back from this game slides like any other.
  useEffect(() => {
    if (!replaced) {
      return undefined;
    }
    return navigation.addListener('transitionEnd', (event) => {
      if (!event.data?.closing) {
        router.setParams({ [REPLACED_PARAM]: undefined });
      }
    });
  }, [replaced, navigation]);

  const exitToHome = () => {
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

  // `replace` keeps one game screen on the stack, so Back from a new level returns to the home
  // picker rather than to the level before it.
  const openLevel = (otherLevelId: string) => {
    router.replace({
      pathname: '/game/[levelId]',
      params: { levelId: otherLevelId, [REPLACED_PARAM]: '1', [DEAL_PARAM]: '1' },
    });
  };

  return (
    <GameScreen
      levelId={levelId}
      onExit={exitToHome}
      onNewLevel={openLevel}
      dealOnOpen={Boolean(params[DEAL_PARAM])}
      entered={entered}
    />
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    stateBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    message: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
  });
