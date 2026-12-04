import type { ReactNode } from 'react';
import { createGameSession, type GameSession } from '@/application/game-session';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
  InMemoryWordBankRepository,
} from '../../fakes/in-memory-repositories';
import { TEST_WORD_BANK } from '../../fixtures/word-bank';

export function makeServices(
  levels: readonly LevelDefinition[],
  saved: GameSaveV2 | null = null,
  wrapSession: (session: GameSession) => GameSession = (session) => session,
): AppServices {
  const levelRepository = new InMemoryLevelRepository(levels);
  const games = new InMemoryGameRepository(saved);
  const progress = new InMemoryProgressRepository();
  const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);

  return {
    levels: levelRepository,
    games,
    progress,
    wordBank,
    seedSource: () => 1,
    createSession: () =>
      wrapSession(createGameSession({ levels: levelRepository, games, progress, wordBank })),
  };
}

export function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}
