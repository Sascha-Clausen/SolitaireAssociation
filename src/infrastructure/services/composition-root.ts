import { createGameSession, type GameSession } from '@/application/game-session';
import type { SessionLogger } from '@/application/game-session-types';
import type { GameRepository } from '@/application/ports/game-repository';
import type { LevelRepository } from '@/application/ports/level-repository';
import type { ProgressRepository } from '@/application/ports/progress-repository';
import type { SeedSource } from '@/application/ports/seed-source';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import {
  createGeneratedGame,
  type CreateGeneratedGameResult,
} from '@/application/use-cases/create-generated-game';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { AsyncStorageGameRepository } from '../repositories/async-storage-game-repository';
import { AsyncStorageProgressRepository } from '../repositories/async-storage-progress-repository';
import { JsonLevelRepository } from '../repositories/json-level-repository';
import { JsonWordBankRepository } from '../repositories/json-word-bank-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';

export type AppServices = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly createSession: () => GameSession;
  readonly createGeneratedGame: (difficulty: Difficulty) => Promise<CreateGeneratedGameResult>;
};

export type CreateAppServicesOptions = {
  readonly storage?: KeyValueStorage;
  readonly logger?: SessionLogger;
  readonly seedSource?: SeedSource;
};

const consoleLogger: SessionLogger = {
  warn: (message, error) => {
    console.warn(message, error);
  },
};

const randomSeed: SeedSource = () => Math.floor(Math.random() * 2 ** 32);

/**
 * The composition root. It is the only place that wires concrete repositories to the
 * application service, so the rest of the app depends on ports and use cases.
 */
export function createAppServices(options: CreateAppServicesOptions = {}): AppServices {
  const storage = options.storage ?? asyncStorageAdapter;
  const logger = options.logger ?? consoleLogger;
  const levels = new JsonLevelRepository();
  const games = new AsyncStorageGameRepository(storage, logger);
  const progress = new AsyncStorageProgressRepository(storage);
  const wordBank = new JsonWordBankRepository();
  const seedSource = options.seedSource ?? randomSeed;

  return {
    levels,
    games,
    progress,
    wordBank,
    seedSource,
    createSession: () => createGameSession({ levels, games, progress, wordBank, logger }),
    createGeneratedGame: (difficulty) =>
      createGeneratedGame({ games, wordBank, seedSource, logger }, difficulty),
  };
}
