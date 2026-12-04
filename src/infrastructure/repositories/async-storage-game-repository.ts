import type { SessionLogger } from '@/application/game-session-types';
import type {
  GameRepository,
  GameSaveV2,
  GenerationMetadata,
} from '@/application/ports/game-repository';
import { DIFFICULTIES, type Difficulty } from '@/domain/generation/difficulty-config';
import { generatedLevelId, isGeneratedLevelId } from '@/domain/generation/generated-level-id';
import { isNonNegativeInteger, isPositiveInteger, isRecord } from '@/domain/models/validation';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import {
  decodeSaveEnvelope,
  encodeSaveEnvelope,
  GAME_SAVE_VERSION,
  STORAGE_KEYS,
} from './save-envelope';

const MAX_SEED = 0xffffffff;

/** `undefined` means the stored metadata is unusable; `null` is a shipped level's metadata. */
function parseGeneration(value: unknown): GenerationMetadata | null | undefined {
  if (value === null) {
    return null;
  }

  if (!isRecord(value)) {
    return undefined;
  }

  const { seed, difficulty, generatorVersion } = value;
  if (
    !isNonNegativeInteger(seed) ||
    seed > MAX_SEED ||
    !DIFFICULTIES.includes(difficulty as Difficulty) ||
    !isPositiveInteger(generatorVersion)
  ) {
    return undefined;
  }

  return { seed, difficulty: difficulty as Difficulty, generatorVersion };
}

/** A generated level's ID is made from its metadata; a shipped level has none. */
function matchesLevelId(levelId: string, generation: GenerationMetadata | null): boolean {
  if (generation === null) {
    return !isGeneratedLevelId(levelId);
  }

  return levelId === generatedLevelId(generation.difficulty, generation.seed);
}

type SaveParse =
  | { readonly ok: true; readonly save: GameSaveV2 }
  | { readonly ok: false; readonly problem: unknown };

function parseGameSave(data: unknown): SaveParse {
  if (!isRecord(data)) {
    return { ok: false, problem: 'The save data is not an object.' };
  }

  const generation = parseGeneration(data.generation);
  if (generation === undefined) {
    return { ok: false, problem: 'The generation metadata is invalid.' };
  }

  const level = validateLevelDefinition(data.level);
  if (!level.ok) {
    return { ok: false, problem: level.issues };
  }

  if (!matchesLevelId(level.level.id, generation)) {
    return { ok: false, problem: 'The generation metadata does not match the level ID.' };
  }

  const state = validateGameState(data.state, level.level);
  if (!state.ok) {
    return { ok: false, problem: state.issues };
  }

  return { ok: true, save: { level: level.level, generation, state: state.state } };
}

/**
 * Stores the single active game save in AsyncStorage behind a versioned envelope.
 *
 * Missing, malformed, and version-mismatched saves read as `null`, as does a save whose level
 * definition, generation metadata, or state fails validation. The application then treats the
 * player as having no save. Only the last case is logged: an old version is expected after an
 * update, but a current save that fails validation points to a bug.
 */
export class AsyncStorageGameRepository implements GameRepository {
  private readonly storage: KeyValueStorage;
  private readonly logger: SessionLogger | undefined;

  constructor(storage: KeyValueStorage = asyncStorageAdapter, logger?: SessionLogger) {
    this.storage = storage;
    this.logger = logger;
  }

  async load(): Promise<GameSaveV2 | null> {
    const raw = await this.storage.getItem(STORAGE_KEYS.game);
    const data = decodeSaveEnvelope(raw, GAME_SAVE_VERSION);
    if (data === null) {
      return null;
    }

    const parsed = parseGameSave(data);
    if (!parsed.ok) {
      this.logger?.warn('Discarded an invalid saved game.', parsed.problem);
      return null;
    }

    return parsed.save;
  }

  async save(save: GameSaveV2): Promise<void> {
    await this.storage.setItem(STORAGE_KEYS.game, encodeSaveEnvelope(GAME_SAVE_VERSION, save));
  }

  async clear(): Promise<void> {
    await this.storage.removeItem(STORAGE_KEYS.game);
  }
}
