import type { GameSessionActionResult } from '@/application/game-session-types';
import type { ActionRejectionCode, GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { unsafeCategoryId } from '@/domain/value-objects/category-id';
import {
  appliedCueOf,
  completionSlotOf,
  hapticsOf,
  pulseColumnOf,
  pulseSlotOf,
  soundCueOf,
  soundCuesOf,
  toFeedback,
} from '@/presentation/game-feedback';
import { de } from '@/presentation/i18n/strings-de';
import { en as strings } from '@/presentation/i18n/strings-en';
import { pickCue } from '@/presentation/sound/sound-cues';

const card = unsafeCardId('word-rose');
const category = unsafeCategoryId('flowers');

const state = {
  status: GAME_STATUS.PLAYING,
  cards: { [card]: { id: card, type: 'word', text: 'Rose', faceUp: true, categoryId: category } },
  categories: [{ id: category, name: 'Flowers' }],
  locks: [],
  collectedKeyIds: [],
} as unknown as GameState;

function rejected(code: ActionRejectionCode): GameSessionActionResult {
  return { state, outcome: null, rejection: { code, message: code } };
}

const applied: GameSessionActionResult = { state, outcome: { kind: 'APPLIED' }, rejection: null };
const incorrect = {
  state,
  outcome: { kind: 'INCORRECT_ASSOCIATION', cardId: card, slotCategoryId: category },
  rejection: null,
} as unknown as GameSessionActionResult;
const completed = (levelCompleted: boolean) =>
  ({
    state,
    outcome: { kind: 'CATEGORY_COMPLETED', categoryId: category, levelCompleted },
    rejection: null,
  }) as unknown as GameSessionActionResult;

const draw: GameAction = { type: 'DRAW_CARD' };
const move: GameAction = { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 };

const lockCard = unsafeCardId('word-lock');
const keyOne = unsafeCardId('word-key-one');
const keyTwo = unsafeCardId('word-key-two');
const lockedState = {
  ...state,
  locks: [{ cardId: lockCard, color: 'red', keyCardIds: [keyOne, keyTwo] }],
  collectedKeyIds: [keyOne],
} as unknown as GameState;
const openedState = { ...lockedState, collectedKeyIds: [keyOne, keyTwo] } as GameState;

function lockRejected(code: ActionRejectionCode): GameSessionActionResult {
  return {
    state: lockedState,
    outcome: null,
    rejection: { code, message: code, lockedCardId: lockCard },
  };
}

describe('toFeedback', () => {
  it('tells how many keys a locked card still needs', () => {
    expect(toFeedback(lockRejected('CARD_LOCKED'), strings)).toEqual({
      message: 'Needs 1 more key.',
    });
    expect(toFeedback(lockRejected('DESTINATION_LOCKED'), strings)).toEqual({
      message: 'Needs 1 more key.',
    });
    expect(toFeedback(lockRejected('CARD_LOCKED'), de)).toEqual({
      message: 'Braucht noch 1 Schlüssel.',
    });
  });

  it('hints at a move rejection', () => {
    expect(toFeedback(rejected('SAME_COLUMN'), strings)).toEqual({
      message: strings.feedback.invalidMove,
    });
  });

  it('explains a capped category', () => {
    expect(toFeedback(rejected('DESTINATION_TOP_IS_CATEGORY'), strings)).toEqual({
      message: strings.feedback.categoryCapped,
    });
  });

  it('stays silent for a status rejection', () => {
    expect(toFeedback(rejected('OUT_OF_MOVES'), strings)).toBeNull();
  });

  it('names the word and category of an incorrect association', () => {
    expect(toFeedback(incorrect, strings)).toEqual({
      message: strings.feedback.incorrectAssociation('Rose', 'Flowers'),
    });
  });

  it('announces granted moves', () => {
    const granted = {
      state,
      outcome: { kind: 'MOVES_GRANTED', amount: 5 },
      rejection: null,
    } as unknown as GameSessionActionResult;
    expect(toFeedback(granted, strings)).toEqual({ message: strings.feedback.movesGranted(5) });
  });

  it('speaks German when given the German strings', () => {
    expect(toFeedback(rejected('SAME_COLUMN'), de)).toEqual({ message: de.feedback.invalidMove });
    expect(toFeedback(incorrect, de)).toEqual({
      message: 'Rose gehört nicht zu Flowers.',
    });
  });

  it('names an unknown word and category with the fallback words of the language', () => {
    const unknown = {
      state: { ...state, cards: {}, categories: [] },
      outcome: { kind: 'INCORRECT_ASSOCIATION', cardId: card, slotCategoryId: category },
      rejection: null,
    } as unknown as GameSessionActionResult;

    expect(toFeedback(unknown, strings)?.message).toBe(
      'That word does not belong to that category.',
    );
    expect(toFeedback(unknown, de)?.message).toBe('Dieses Wort gehört nicht zu dieser Kategorie.');
  });

  it('gives no hint for an applied action or a completed category', () => {
    expect(toFeedback(applied, strings)).toBeNull();
    expect(toFeedback(completed(false), strings)).toBeNull();
  });
});

describe('action cues', () => {
  it('maps actions to a haptic cue', () => {
    expect(appliedCueOf(draw)).toBe('select');
    expect(appliedCueOf({ type: 'RECYCLE_WASTE' })).toBe('select');
    expect(appliedCueOf({ type: 'GRANT_MOVES', amount: 5 })).toBeNull();
    expect(appliedCueOf(move)).toBe('move');
  });

  it('maps actions to a sound cue', () => {
    expect(soundCueOf(draw)).toBe('draw');
    expect(soundCueOf({ type: 'RECYCLE_WASTE' })).toBe('recycle');
    expect(soundCueOf({ type: 'GRANT_MOVES', amount: 5 })).toBe('grant');
    expect(soundCueOf(move)).toBe('place');
    expect(soundCueOf({ type: 'ACTIVATE_CATEGORY', cardId: card, slotIndex: 2 })).toBe(
      'foundation',
    );
    expect(soundCueOf({ type: 'ASSIGN_WORD', cardId: card, slotIndex: 2 })).toBe('foundation');
  });

  it('pulses only the slot of a word assignment', () => {
    expect(pulseSlotOf({ type: 'ASSIGN_WORD', cardId: card, slotIndex: 2 })).toBe(2);
    expect(pulseSlotOf({ type: 'ACTIVATE_CATEGORY', cardId: card, slotIndex: 2 })).toBeNull();
    expect(pulseSlotOf(draw)).toBeNull();
  });
});

describe('completionSlotOf', () => {
  it('targets the slot of an assignment and of an activation, which can both complete it', () => {
    expect(completionSlotOf({ type: 'ASSIGN_WORD', cardId: card, slotIndex: 2 })).toBe(2);
    expect(completionSlotOf({ type: 'ACTIVATE_CATEGORY', cardId: card, slotIndex: 1 })).toBe(1);
    expect(completionSlotOf({ type: 'SEND_BACK_CATEGORY', slotIndex: 1 })).toBeNull();
    expect(completionSlotOf(draw)).toBeNull();
  });
});

describe('pulseColumnOf', () => {
  it('targets the destination column of a tableau placement', () => {
    expect(
      pulseColumnOf({
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 0,
        cardId: card,
        toColumnIndex: 3,
      }),
    ).toBe(3);
    expect(pulseColumnOf({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 1 })).toBe(1);
  });

  it('gives no column for any other action', () => {
    expect(pulseColumnOf({ type: 'ASSIGN_WORD', cardId: card, slotIndex: 2 })).toBeNull();
    expect(pulseColumnOf(draw)).toBeNull();
  });
});

describe('soundCuesOf', () => {
  it('thuds on a move rejection and stays silent on a status rejection', () => {
    expect(soundCuesOf(rejected('SAME_COLUMN'), state, 'place', 'charge')).toEqual(['thud']);
    expect(soundCuesOf(rejected('OUT_OF_MOVES'), state, 'place', 'charge')).toEqual([]);
  });

  it('errors on an incorrect association, or thuds when it is free', () => {
    expect(soundCuesOf(incorrect, state, 'place', 'charge')).toEqual(['error']);
    expect(soundCuesOf(incorrect, state, 'place', 'free')).toEqual(['thud']);
  });

  it('plays win or category for a completed category', () => {
    expect(soundCuesOf(completed(true), state, 'place', 'charge')).toEqual(['win']);
    expect(soundCuesOf(completed(false), state, 'place', 'charge')).toEqual(['category']);
  });

  it('adds lose next to the success cue when the move ends the game', () => {
    const lost: GameSessionActionResult = {
      ...applied,
      state: { ...state, status: GAME_STATUS.OUT_OF_MOVES },
    };
    expect(soundCuesOf(lost, state, 'place', 'charge')).toEqual(['place', 'lose']);
    expect(soundCuesOf(applied, state, 'place', 'charge')).toEqual(['place']);
    expect(soundCuesOf(applied, state, null, 'charge')).toEqual([]);
  });
});

describe('soundCuesOf with locks', () => {
  it('adds unlock when a move collects the last key of a lock', () => {
    const opened: GameSessionActionResult = { ...applied, state: openedState };
    expect(soundCuesOf(opened, lockedState, 'place', 'charge')).toEqual(['place', 'unlock']);
  });

  it('adds no unlock while a key is still missing, or for a lock that was open before', () => {
    const collectedOne: GameSessionActionResult = { ...applied, state: lockedState };
    expect(soundCuesOf(collectedOne, state, 'place', 'charge')).toEqual(['place']);
    const after: GameSessionActionResult = { ...applied, state: openedState };
    expect(soundCuesOf(after, openedState, 'place', 'charge')).toEqual(['place']);
  });
});

describe('hapticsOf', () => {
  it('warns on a move rejection and on an incorrect association', () => {
    expect(hapticsOf(rejected('SAME_COLUMN'), 'move')).toEqual(['warning']);
    expect(hapticsOf(incorrect, 'move')).toEqual(['warning']);
  });

  it('stays silent on a status rejection', () => {
    expect(hapticsOf(rejected('LEVEL_COMPLETED'), 'move')).toEqual([]);
  });

  it('gives an applied action its cue', () => {
    expect(hapticsOf(applied, 'select')).toEqual(['select']);
    expect(hapticsOf(applied, 'move')).toEqual(['move']);
    expect(hapticsOf(applied, null)).toEqual([]);
  });

  it('gives a completed category only the success cue', () => {
    expect(hapticsOf(completed(false), 'move')).toEqual(['success']);
  });
});

describe('Send back feedback (docs/game-rules.md §12.5)', () => {
  const sendBack: GameAction = { type: 'SEND_BACK_CATEGORY', slotIndex: 0 };

  it('plays its own sound', () => {
    expect(soundCuesOf(applied, state, soundCueOf(sendBack), 'charge')).toEqual(['sendBack']);
  });

  it('plays Lose when it takes the last move', () => {
    const lost: GameSessionActionResult = {
      ...applied,
      state: { ...state, status: GAME_STATUS.OUT_OF_MOVES },
    };

    expect(pickCue(soundCuesOf(lost, state, soundCueOf(sendBack), 'charge'))).toBe('lose');
  });

  it('thuds and says so when the game is not stuck', () => {
    expect(soundCuesOf(rejected('NOT_STUCK'), state, 'recycle', 'charge')).toEqual(['thud']);
    expect(toFeedback(rejected('NOT_STUCK'), strings)).toEqual({
      message: 'That move is not allowed.',
    });
  });
});
