import { countOf } from './count-of';

/**
 * The English player-screen text. `Strings` (`types.ts`) is its shape, so the German table
 * (`strings-de.ts`) cannot miss a key or take a wrong function signature. The development
 * screens' text is in `dev-strings.ts` and stays English.
 */
export const en = {
  appName: 'Solitaire Associations',
  picker: {
    title: 'New Game',
    subtitle: 'Pick a difficulty. Every level is new.',
    continue: (name: string) => `Continue (${name})`,
    continueHint: 'Resume your game in progress.',
    columns: (count: number) => `${count} columns`,
    busy: 'Dealing a new level…',
    errorTitle: 'The level could not be loaded',
    retry: 'Try again',
    replaceTitle: 'Start a new game?',
    replaceBody: (name: string) => `Your ${name} game in progress will be lost.`,
    replaceConfirm: 'Start new game',
    replaceCancel: 'Cancel',
    settingsName: 'Settings',
    settingsMeta: 'Sound, drag help, language, word bank, theme',
    howToPlay: 'How to play',
  },
  board: {
    categoryKicker: 'CATEGORY',
  },
  /** The names of the difficulties, shown in place of the domain's English `level.name`. */
  difficulty: {
    easy: 'Easy',
    medium: 'Medium',
    hard: 'Hard',
    custom: 'Custom',
  },
  game: {
    level: (name: string) => name,
    categories: (completed: number, total: number) => `${completed} / ${total} categories`,
    moves: (moves: number) => countOf(moves, 'move', 'moves'),
    movesLeft: 'Moves left',
    menu: 'Menu',
    back: 'Back',
    undo: 'Undo',
    sendBack: 'Send back',
    draw: 'Draw',
    cardsLeft: (count: number) => `${count} left`,
    categoryCard: 'Category',
    wordCard: 'Word',
    wordCount: (current: number, total: number) => `${current} / ${total}`,
    movesRemaining: (moves: number) => `${countOf(moves, 'move', 'moves')} remaining`,
    emptySlot: 'Empty',
    loading: 'Loading game…',
    errorTitle: 'The game could not be loaded',
    retry: 'Try again',
    missingLevel: 'No level was selected.',
  },
  settings: {
    title: 'Settings',
    back: 'Back',
    sound: {
      label: 'Sound',
      on: 'On',
      off: 'Off',
    },
    dragHelp: {
      label: 'Drag help',
      on: 'On',
      off: 'Off',
    },
    /** Each language is named in its own language, so a player can find it in any UI language. */
    language: {
      label: 'Language',
      choices: { de: 'Deutsch', en: 'English' },
    },
    wordBank: {
      label: 'Word bank',
      choices: { english: 'English', german: 'German' },
    },
    theme: 'Theme',
    themes: { 'sunny-meadow': 'Sunny Meadow', 'classic-felt': 'Classic Felt' },
    wordBankNotice: 'Changes will be applied on next new game.',
  },
  menu: {
    title: 'Menu',
    resume: 'Resume',
    restart: 'Restart level',
    howToPlay: 'How to play',
    exit: 'Back to home',
    close: 'Close',
  },
  rules: {
    title: 'How to play',
    close: 'Got it',
    movesHeading: 'Moves',
    movesFreeAssociation:
      'Every valid move costs one move. Invalid moves are free. An incorrect association is free too: the word stays where it was.',
    sections: [
      {
        heading: 'The goal',
        body: 'Complete every category. A category is complete when its category card is in a foundation slot and all of its words have been assigned.',
      },
      {
        heading: 'Moving cards',
        body: 'Tap a face-up tableau card to pick it up, then tap another column to move it. Cards above the selected card travel with it, and every card in the stack must share a category. A category card can go on top of its own words, but then nothing more can be added to that column.',
      },
      {
        heading: 'Drawing',
        body: 'Draw one card at a time from the draw pile. When the draw pile is empty, tap it to recycle the waste pile and draw through the cards again.',
      },
      {
        heading: 'The foundation',
        body: 'Tap the top card of a column or the waste pile, then tap a foundation slot. Category cards start a category, and words join a category only in a foundation slot. A category card on top of its own words takes them all to an empty slot in one move.',
      },
      {
        heading: 'Locks and keys',
        body: 'A locked card stays face-down, even on top of a column, and cannot be used. Its key cards open it: a key counts once you uncover it in a column, and it is never in the column of its own lock. Lock and keys share a color and a shape, and a lock on top shows how many of its keys you have. Collecting keys and opening locks cost no moves.',
      },
      {
        heading: 'Moves',
        body: 'Every valid move costs one move. Invalid moves are free. An incorrect association still costs a move, so choose carefully.',
      },
      {
        heading: 'New levels',
        body: 'Pick Easy, Medium or Hard. Every new level is different and can be solved within its moves. Restart plays the same level again.',
      },
    ],
  },
  feedback: {
    incorrectAssociation: (word: string, category: string) =>
      `${word} does not belong to ${category}.`,
    /** The words in the message above when the card or its category is unknown. */
    thatWord: 'That word',
    thatCategory: 'that category',
    movesGranted: (amount: number) => `+${amount} moves added.`,
    moveUndone: 'Move undone.',
    stuck: 'No useful moves left.',
    sendBackPick: 'Tap a slot to send back its category.',
    categoryCompleteKicker: 'Category complete',
    invalidMove: 'That move is not allowed.',
    categoryCapped: 'Words join a category only in a foundation slot.',
    lockNeedsKeys: (count: number) => `Needs ${countOf(count, 'more key', 'more keys')}.`,
    levelCompleted: 'Level complete!',
  },
  overlays: {
    completedTitle: 'Level complete!',
    completedBody: (name: string) => `You finished ${name}.`,
    replay: 'Play again',
    home: 'Home',
    outOfMovesTitle: 'Out of moves',
    outOfMovesBody: 'You have used every move. Add five more to keep playing.',
    grantMoves: 'Get +5 moves',
    undo: 'Undo',
    restart: 'Restart level',
  },
  newLevel: {
    label: 'New level',
    busy: 'Dealing a new level…',
    confirmTitle: 'Start a new level?',
    confirmBody: 'Your progress in this level will be lost.',
    cancel: 'Keep playing',
    retry: 'Try again',
  },
  errors: {
    generationFailed: (name: string) => `Could not generate the ${name} level.`,
    levelNotFound: 'This level could not be found.',
    unexpected: 'Something went wrong. Please try again.',
  },
  confirm: {
    restartTitle: 'Restart level?',
    restartBody: 'Your progress in this level will be lost.',
    restartConfirm: 'Restart',
    restartCancel: 'Keep playing',
  },
} as const;
