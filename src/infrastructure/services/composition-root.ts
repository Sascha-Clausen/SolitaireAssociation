import { createGameSession, type GameSession } from '@/application/game-session';
import type { SessionLogger } from '@/application/game-session-types';
import type { GameRepository } from '@/application/ports/game-repository';
import type { LevelRepository } from '@/application/ports/level-repository';
import type { ProgressRepository } from '@/application/ports/progress-repository';
import { AsyncStorageGameRepository } from '../repositories/async-storage-game-repository';
import { AsyncStorageProgressRepository } from '../repositories/async-storage-progress-repository';
import { JsonLevelRepository } from '../repositories/json-level-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';

export type AppServices = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly createSession: () => GameSession;
};

export type CreateAppServicesOptions = {
  readonly storage?: KeyValueStorage;
  readonly logger?: SessionLogger;
};

const consoleLogger: SessionLogger = {
  warn: (message, error) => {
    console.warn(message, error);
  },
};

/**
 * The composition root. It is the only place that wires concrete repositories to the
 * application service, so the rest of the app depends on ports and use cases.
 */
export function createAppServices(options: CreateAppServicesOptions = {}): AppServices {
  const storage = options.storage ?? asyncStorageAdapter;
  const logger = options.logger ?? consoleLogger;
  const levels = new JsonLevelRepository();
  const games = new AsyncStorageGameRepository(storage);
  const progress = new AsyncStorageProgressRepository(storage);

  return {
    levels,
    games,
    progress,
    createSession: () => createGameSession({ levels, games, progress, logger }),
  };
}
