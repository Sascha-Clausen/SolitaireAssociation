import { useState } from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '@/presentation/theme';
import { useThemedStyles, type Theme } from '@/presentation/themes';
import { useScreenEntered } from '@/presentation/hooks/use-screen-entered';
import { useStrings } from '@/presentation/i18n/strings-context';
import { NEW_GAME_ID } from '@/presentation/navigation/new-game-route';
import { useNewGame } from '@/presentation/new-game/new-game-context';
import { GameScreen } from '@/presentation/screens/game-screen';

export default function GameRoute() {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const params = useLocalSearchParams<{ levelId?: string | string[] }>();
  const levelId = Array.isArray(params.levelId) ? params.levelId[0] : params.levelId;
  const entered = useScreenEntered();
  const { request: nextRequest, fail } = useNewGame();
  // The request of this screen; a later one opens another screen.
  const [request] = useState(nextRequest);
  const isNewGame = levelId === NEW_GAME_ID;

  const exitToHome = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/');
  };

  /** A new game that does not start returns to where it was asked for. */
  const leaveNewGame = () => {
    if (request?.mode === 'custom') {
      router.replace('/custom');
      return;
    }
    exitToHome();
  };

  const failNewGame = (cause: unknown) => {
    fail(cause);
    leaveNewGame();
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

  // The request lives in memory only, so `/game/new` opened without one has nothing to do.
  if (isNewGame && request === null) {
    return <Redirect href="/" />;
  }

  return (
    <GameScreen
      key={levelId}
      levelId={isNewGame ? null : levelId}
      request={isNewGame ? request : null}
      entered={entered}
      onExit={exitToHome}
      onStartCancelled={leaveNewGame}
      onStartFailed={failNewGame}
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
