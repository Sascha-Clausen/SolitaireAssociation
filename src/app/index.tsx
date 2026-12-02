import { useCallback, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useLevelSelect } from '@/presentation/hooks/use-level-select';
import { LevelSelectScreen } from '@/presentation/screens/level-select-screen';
import { RulesModal } from '@/presentation/components/rules-modal';

export default function LevelSelectRoute() {
  const { viewModel, loading, error, reload } = useLevelSelect();
  const [rulesVisible, setRulesVisible] = useState(false);
  const focusedOnce = useRef(false);

  // Refresh progress and the Continue target when returning from a game. The first focus is
  // skipped because `useLevelSelect` already loads on mount.
  useFocusEffect(
    useCallback(() => {
      if (focusedOnce.current) {
        reload();
      } else {
        focusedOnce.current = true;
      }
    }, [reload]),
  );

  const openLevel = (levelId: string) => {
    router.push({ pathname: '/game/[levelId]', params: { levelId } });
  };

  return (
    <>
      <LevelSelectScreen
        viewModel={viewModel}
        loading={loading}
        error={error}
        onOpenLevel={openLevel}
        onContinue={openLevel}
        onHowToPlay={() => setRulesVisible(true)}
        onRetry={reload}
      />
      <RulesModal visible={rulesVisible} onClose={() => setRulesVisible(false)} />
    </>
  );
}
