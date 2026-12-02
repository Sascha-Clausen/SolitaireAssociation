import { useState } from 'react';
import { router } from 'expo-router';
import { useLevelSelect } from '@/presentation/hooks/use-level-select';
import { LevelSelectScreen } from '@/presentation/screens/level-select-screen';
import { RulesModal } from '@/presentation/components/rules-modal';

export default function LevelSelectRoute() {
  const { viewModel, loading, error, reload } = useLevelSelect();
  const [rulesVisible, setRulesVisible] = useState(false);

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
