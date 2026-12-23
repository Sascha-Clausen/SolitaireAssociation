import type { SessionLogger } from '@/application/game-session-types';
import type {
  GameRepository,
  GameSaveV2,
  GenerationMetadata,
} from '@/application/ports/game-repository';
import {
  GENERATED_MODES,
  generatedLevelId,
  type GeneratedMode,
  MAX_SEED,
} from '@/domain/generation/generated-level-id';
import { isNonNegativeInteger, isPositiveInteger, isRecord } from '@/domain/models/validation';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { createEnvelopeRepository } from './envelope-repository';
import { GAME_SAVE_VERSION, READABLE_GAME_SAVE_VERSIONS, STORAGE_KEYS } from './save-envelope';

/** `undefined` means the stored metadata is unusable. */
function parseGeneration(value: unknown): GenerationMetadata | undefined {
  if (!isRecord(value)) {
    return undefined;
  }

  const { seed, difficulty, generatorVersion } = value;
  if (
    !isNonNegativeInteger(seed) ||
    seed > MAX_SEED ||
    !GENERATED_MODES.includes(difficulty as GeneratedMode) ||
    !isPositiveInteger(generatorVersion)
  ) {
    return undefined;
  }

  return { seed, difficulty: difficulty as GeneratedMode, generatorVersion };
}

/** A generated level's ID is made from its metadata. */
function matchesLevelId(levelId: string, generation: GenerationMetadata): boolean {
  return levelId === generatedLevelId(generation.difficulty, generation.seed);
}

/**
 * Gives the state of an older save the fields it lacks: no saved words, and for version 2 also no
 * locks. A current save is read as it is.
 */
function upgradeToCurrentVersion(data: unknown, version: number): unknown {
  if (version >= GAME_SAVE_VERSION || !isRecord(data) || !isRecord(data.state)) {
    return data;
  }

  const lockFields = version < 3 ? { locks: [], collectedKeyIds: [] } : {};
  return { ...data, state: { ...data.state, ...lockFields, savedWordIds: {} } };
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
 * Missing, malformed, and unreadable-version saves read as `null` (versions 2 and 3 are upgraded,
 * version 1 is not), as does a save whose level definition, generation metadata, or state fails
 * validation. The application then treats the player as having no save. Only the last case is logged: an old version is expected after an
 * update, and so is a shipped level's save with no generation metadata, but a current save that
 * fails validation points to a bug.
 */
export class AsyncStorageGameRepository implements GameRepository {
  private readonly envelope;

  constructor(storage?: KeyValueStorage, logger?: SessionLogger) {
    this.envelope = createEnvelopeRepository<GameSaveV2>({
      storage,
      key: STORAGE_KEYS.game,
      version: GAME_SAVE_VERSION,
      readableVersions: READABLE_GAME_SAVE_VERSIONS,
      newestOnly: true,
      decode: (stored, version) => {
        const data = upgradeToCurrentVersion(stored, version);
        // A shipped level's save from an older build has no generation metadata. It is expected
        // after an update, like a version-1 save, so it is discarded without a warning.
        if (isRecord(data) && data.generation === null) {
          return null;
        }

        const parsed = parseGameSave(data);
        if (!parsed.ok) {
          logger?.warn('Discarded an invalid saved game.', parsed.problem);
          return null;
        }
        return parsed.save;
      },
    });
  }

  load(): Promise<GameSaveV2 | null> {
    return this.envelope.load();
  }

  save(save: GameSaveV2): Promise<void> {
    return this.envelope.save(save);
  }

  clear(): Promise<void> {
    return this.envelope.clear();
  }
}
