import type { GameRepository } from '@/application/ports/game-repository';
import type { LevelRepository, LevelSummary } from '@/application/ports/level-repository';
import type { PlayerProgress, ProgressRepository } from '@/application/ports/progress-repository';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import type { SessionLogger } from '@/application/game-session-types';
import type { WordBank } from '@/domain/generation/word-bank';
import type { GameState } from '@/domain/models/game-state';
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
  saved: unknown | null = null;
  loadCount = 0;
  saveCount = 0;
  clearCount = 0;
  failLoad: Error | null = null;
  failSave: Error | null = null;
  failClear: Error | null = null;

  constructor(saved: unknown | null = null) {
    this.saved = saved;
  }

  async load(): Promise<unknown | null> {
    this.loadCount += 1;
    if (this.failLoad) {
      throw this.failLoad;
    }
    return this.saved;
  }

  async save(state: GameState): Promise<void> {
    this.saveCount += 1;
    if (this.failSave) {
      throw this.failSave;
    }
    this.saved = state;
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
