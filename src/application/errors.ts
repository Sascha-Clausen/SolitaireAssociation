export class LevelNotFoundError extends Error {
  readonly levelId: string;

  constructor(levelId: string) {
    super(`Level "${levelId}" was not found.`);
    this.name = 'LevelNotFoundError';
    this.levelId = levelId;
  }
}

export class GameSessionNotLoadedError extends Error {
  constructor() {
    super('GameSession.load must be called before using the session.');
    this.name = 'GameSessionNotLoadedError';
  }
}
