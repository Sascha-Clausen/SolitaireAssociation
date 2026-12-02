import type { ReactNode } from 'react';
import { createGameSession, type GameSession } from '@/application/game-session';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
} from '../../fakes/in-memory-repositories';

export function makeServices(
  levels: readonly LevelDefinition[],
  saved: unknown = null,
  wrapSession: (session: GameSession) => GameSession = (session) => session,
): AppServices {
  const levelRepository = new InMemoryLevelRepository(levels);
  const games = new InMemoryGameRepository(saved);
  const progress = new InMemoryProgressRepository();

  return {
    levels: levelRepository,
    games,
    progress,
    createSession: () =>
      wrapSession(createGameSession({ levels: levelRepository, games, progress })),
  };
}

export function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}
