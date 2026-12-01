import type { LevelDefinition } from '@/domain/models/level-definition';
import type { ValidationIssue } from '@/domain/models/validation';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import type { LevelRepository, LevelSummary } from '@/application/ports/level-repository';
import { SHIPPED_LEVEL_DATA } from '../data/levels';

export class InvalidLevelError extends Error {
  readonly levelId: string | null;
  readonly issues: readonly ValidationIssue[];

  constructor(levelId: string | null, issues: readonly ValidationIssue[]) {
    const label = levelId ?? 'unknown';
    const details = issues.map((issue) => `${issue.path}: ${issue.message}`).join(' ');
    super(`Level "${label}" is invalid. ${details}`.trim());
    this.name = 'InvalidLevelError';
    this.levelId = levelId;
    this.issues = issues;
  }
}

export class DuplicateLevelIdError extends Error {
  readonly levelId: string;

  constructor(levelId: string) {
    super(`Level ID "${levelId}" is used by more than one shipped level.`);
    this.name = 'DuplicateLevelIdError';
    this.levelId = levelId;
  }
}

function readRawLevelId(raw: unknown): string | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }

  const id = (raw as { readonly id?: unknown }).id;
  return typeof id === 'string' && id.trim().length > 0 ? id : null;
}

function toSummary(level: LevelDefinition): LevelSummary {
  return {
    id: level.id,
    name: level.name,
    categoryCount: level.categories.length,
    moves: level.moves,
  };
}

/**
 * Loads levels from the bundled static JSON index and validates them on load.
 *
 * An invalid shipped level throws `InvalidLevelError` instead of being silently skipped, so the
 * shipped-level tests and the runtime both surface authoring mistakes.
 */
export class JsonLevelRepository implements LevelRepository {
  private readonly rawLevels: readonly unknown[];
  private readonly parsedLevels = new Map<number, LevelDefinition>();

  constructor(rawLevels: readonly unknown[] = SHIPPED_LEVEL_DATA) {
    this.rawLevels = rawLevels;
    this.assertUniqueLevelIds();
  }

  async list(): Promise<readonly LevelSummary[]> {
    return this.rawLevels
      .map((_, index) => this.parseAt(index))
      .map(toSummary)
      .sort((left, right) => left.id.localeCompare(right.id));
  }

  async load(levelId: string): Promise<LevelDefinition | null> {
    const index = this.rawLevels.findIndex((raw) => readRawLevelId(raw) === levelId);
    if (index === -1) {
      return null;
    }

    return this.parseAt(index);
  }

  private parseAt(index: number): LevelDefinition {
    const cached = this.parsedLevels.get(index);
    if (cached !== undefined) {
      return cached;
    }

    const raw = this.rawLevels[index];
    const result = validateLevelDefinition(raw);
    if (!result.ok) {
      throw new InvalidLevelError(readRawLevelId(raw), result.issues);
    }

    this.parsedLevels.set(index, result.level);
    return result.level;
  }

  private assertUniqueLevelIds(): void {
    const seen = new Set<string>();
    for (const raw of this.rawLevels) {
      const id = readRawLevelId(raw);
      if (id === null) {
        continue;
      }

      if (seen.has(id)) {
        throw new DuplicateLevelIdError(id);
      }
      seen.add(id);
    }
  }
}
