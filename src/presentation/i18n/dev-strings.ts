import { countOf } from './count-of';

/**
 * The text of the development screens and tools: Developer options and the 3D frame-rate counter.
 * It stays English in every language (`docs/adr/0031-german-is-the-default-language.md`).
 */
export const devStrings = {
  picker: {
    optionsName: 'Developer options',
  },
  board: {
    /** The development frame-rate counter on the 3D board. */
    frameRate: (fps: number) => `${fps} fps`,
  },
  options: {
    title: 'Developer options',
    back: 'Back',
    subtitle: 'Development only. A change applies at once and is kept after a restart.',
    sections: {
      generation: 'Generation',
      gameplay: 'Gameplay',
      drag: 'Drag',
      motion: 'Motion',
      board: 'Board',
    },
    labels: {
      quickPlayTimeLimitMs: 'Quick play time limit',
      customTimeLimitMs: 'Custom time limit',
      seedsPerRequest: 'Seeds per request',
      candidateLimit: 'Candidate levels',
      branchLimit: 'Solver branches',
      unsolvedRank: 'Unsolved levels rank',
      associationCost: 'Wrong association',
      undoMode: 'Undo',
      undoDepth: 'Undo depth',
      dragMinDistance: 'Drag starts after',
      dragSnapBackMs: 'Snap-back time',
      dragGhostScale: 'Dragged card scale',
      dragThrowSpeed: 'Throw speed',
      dragThrowAngle: 'Throw aim cone',
      dragNearMiss: 'Near-miss reach',
      dragThrowFlightMs: 'Throw flight time',
      dragTiltDegrees: 'Drag tilt',
      joinAnimation: 'Word joins category',
      completeAnimation: 'Category completes',
      boardStyle: 'Board',
    },
    choices: {
      unsolvedRank: { first: 'First', last: 'Last' },
      associationCost: { charge: 'Costs 1 move', free: 'Free' },
      undoMode: { charge: 'Charge (move stays spent)', refund: 'Refund (move comes back)' },
      joinAnimation: { dip: 'Dip and pop', glow: 'Gold glow' },
      completeAnimation: { dip: 'Dip and pop', glow: 'Gold glow' },
      boardStyle: { classic: 'Classic', '3d': '3D' },
    },
    value: {
      seconds: (ms: number) => `${ms / 1000} s`,
      secondsTenths: (ms: number) => `${(ms / 1000).toFixed(1)} s`,
      seeds: (count: number) => countOf(count, 'seed', 'seeds'),
      levels: (count: number) => countOf(count, 'level', 'levels'),
      branches: (count: number) => countOf(count, 'branch', 'branches'),
      moves: (count: number) => countOf(count, 'move', 'moves'),
      points: (value: number) => `${value} pt`,
      milliseconds: (value: number) => `${value} ms`,
      scale: (value: number) => `${Math.round(value * 100)}%`,
      pointsPerSecond: (value: number) => `${value} pt/s`,
      degrees: (value: number) => `${value}°`,
      cardWidths: (value: number) => `${value.toFixed(1)} card widths`,
    },
    reset: 'Reset to defaults',
    resetTitle: 'Reset developer options?',
    resetBody: 'Every developer option goes back to its default value. Settings stay as they are.',
    resetConfirm: 'Reset',
    resetCancel: 'Cancel',
    lastSoundError: (error: string | null) => `Last sound error: ${error ?? 'none'}`,
  },
} as const;
