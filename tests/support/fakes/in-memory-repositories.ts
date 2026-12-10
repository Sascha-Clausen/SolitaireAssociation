import type { GameRepository, GameSaveV2 } from '@/application/ports/game-repository';
import type { LevelRepository, LevelSummary } from '@/application/ports/level-repository';
import type { PlayerProgress, ProgressRepository } from '@/application/ports/progress-repository';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import type { SessionLogger } from '@/application/game-session-types';
import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import type { PlayerSettings } from '@/application/player-settings/player-settings';
import type { PlayerSettingsRepository } from '@/application/ports/player-settings-repository';
import type { GenerationClock } from '@/application/ports/generation-clock';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import type { WordBank } from '@/domain/generation/word-bank';
import type { LevelDefinition } from '@/domain/models/level-definition';

export const EMPTY_TEST_PROGRESS: PlayerProgress = { completedLevelIds: [] };

export class InMemoryLevelRepository implements LevelRepository {
  private readonly levels = new Map<string, LevelDefinition>();

  constructor(levels: readonly LevelDefinition[] = []) {
    for (const level of levels) {
      this.levels.set(level.id, level);
    }
  }

  add(level: LevelDefinition): void {
    this.levels.set(level.id, level);
  }

  async list(): Promise<readonly LevelSummary[]> {
    return Array.from(this.levels.values())
      .map((level) => ({
        id: level.id,
        name: level.name,
        categoryCount: level.categories.length,
        moves: level.moves,
      }))
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  async load(levelId: string): Promise<LevelDefinition | null> {
    return this.levels.get(levelId) ?? null;
  }
}

export class InMemoryGameRepository implements GameRepository {
  saved: GameSaveV2 | null = null;
  loadCount = 0;
  saveCount = 0;
  clearCount = 0;
  failLoad: Error | null = null;
  failSave: Error | null = null;
  failClear: Error | null = null;

  constructor(saved: GameSaveV2 | null = null) {
    this.saved = saved;
  }

  async load(): Promise<GameSaveV2 | null> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.saved;
  }

  async save(save: GameSaveV2): Promise<void> {
    this.saveCount += 1;
    if (this.failSave) {
      throw this.failSave;
    }
    this.saved = save;
  }

  async clear(): Promise<void> {
    this.clearCount += 1;
    if (this.failClear) {
      throw this.failClear;
    }
    this.saved = null;
  }
}

export class InMemoryProgressRepository implements ProgressRepository {
  progress: PlayerProgress;
  loadCount = 0;
  saveCount = 0;
  failLoad: Error | null = null;
  failSave: Error | null = null;

  constructor(initial: PlayerProgress = EMPTY_TEST_PROGRESS) {
    this.progress = { completedLevelIds: [...initial.completedLevelIds] };
  }

  async load(): Promise<PlayerProgress> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.progress;
  }

  async save(progress: PlayerProgress): Promise<void> {
    this.saveCount += 1;
    if (this.failSave) {
      throw this.failSave;
    }
    this.progress = progress;
  }
}

export class InMemoryWordBankRepository implements WordBankRepository {
  loadCount = 0;
  failLoad: Error | null = null;

  constructor(private readonly wordBank: WordBank) {}

  async load(): Promise<WordBank> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.wordBank;
  }
}

export type RecordedWarning = {
  readonly message: string;
  readonly error: unknown;
};

export class RecordingLogger implements SessionLogger {
  readonly warnings: RecordedWarning[] = [];

  warn(message: string, error?: unknown): void {
    this.warnings.push({ message, error });
  }
}

export class InMemoryCustomSettingsRepository implements CustomSettingsRepository {
  saved: CustomSettings | null;
  loadCount = 0;
  saveCount = 0;
  failLoad: Error | null = null;
  failSave: Error | null = null;

  constructor(saved: CustomSettings | null = null) {
    this.saved = saved;
  }

  async load(): Promise<CustomSettings | null> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.saved;
  }

  async save(settings: CustomSettings): Promise<void> {
    this.saveCount += 1;
    if (this.failSave) {
      throw this.failSave;
    }
    this.saved = settings;
  }
}

export class InMemoryPlayerSettingsRepository implements PlayerSettingsRepository {
  saved: PlayerSettings | null;
  loadCount = 0;
  saveCount = 0;
  failLoad: Error | null = null;
  failSave: Error | null = null;

  constructor(saved: PlayerSettings | null = null) {
    this.saved = saved;
  }

  async load(): Promise<PlayerSettings | null> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.saved;
  }

  async save(settings: PlayerSettings): Promise<void> {
    this.saveCount += 1;
    if (this.failSave) {
      throw this.failSave;
    }
    this.saved = settings;
  }
}

/** A clock that moves only when the search yields: each yield adds `stepMs`. */
export class FakeGenerationClock implements GenerationClock {
  time = 0;
  yields = 0;

  constructor(private readonly stepMs = 0) {}

  now(): number {
    return this.time;
  }

  async yield(): Promise<void> {
    this.yields += 1;
    this.time += this.stepMs;
  }
}
