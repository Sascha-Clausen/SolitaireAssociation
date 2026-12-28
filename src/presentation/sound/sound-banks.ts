import type { AudioSource } from 'expo-audio';
import type {
  FoundationSound,
  PlaceSound,
  PresentationOptions,
  SoundBank,
} from '@/presentation/options/presentation-options';
import { SOUND_CUES, type BankCue, type SoundCue } from './sound-cues';

/**
 * The sound files (`docs/adr/0039-sounds-come-in-banks.md`). A bank is a full table of cues but
 * Foundation, which has versions of its own; the sound menu picks the bank or version of each cue
 * (`docs/game-rules.md` §12.4).
 *
 * Every file must last at least 1 s, padded with silence at the end: on Android, expo-audio 58 keeps
 * the first play of a shorter preloaded file silent (https://github.com/expo/expo/issues/52724).
 */

const CLICK3: AudioSource = require('../../../assets/sounds/click3.m4a');
const CARD_FAN_1: AudioSource = require('../../../assets/sounds/card-fan-1.m4a');
const CARD_PLACE_1: AudioSource = require('../../../assets/sounds/card-place-1.m4a');
const CARD_PLACE_3: AudioSource = require('../../../assets/sounds/card-place-3.m4a');
const CARD_SHOVE_2: AudioSource = require('../../../assets/sounds/card-shove-2.m4a');
const CARD_PACK_OPEN_2: AudioSource = require('../../../assets/sounds/cards-pack-open-2.m4a');
const JINGLES_SAX02: AudioSource = require('../../../assets/sounds/jingles_SAX02.m4a');
const JINGLES_SAX07: AudioSource = require('../../../assets/sounds/jingles_SAX07.m4a');
const JINGLES_SAX10: AudioSource = require('../../../assets/sounds/jingles_SAX10.m4a');
const JINGLES_SAX15: AudioSource = require('../../../assets/sounds/jingles_SAX15.m4a');
const SELECT_6: AudioSource = require('../../../assets/sounds/select_006.m4a');
const BACK_3: AudioSource = require('../../../assets/sounds/back_003.m4a');

// Rendered from `sound-sources/marimba/` by `npm run render:sounds`; never edited by hand.
const MARIMBA_TAP: AudioSource = require('../../../assets/sounds/marimba/tap.m4a');
const MARIMBA_DRAW: AudioSource = require('../../../assets/sounds/marimba/draw.m4a');
const MARIMBA_PLACE: AudioSource = require('../../../assets/sounds/marimba/place.m4a');
const MARIMBA_UNDO: AudioSource = require('../../../assets/sounds/marimba/undo.m4a');
const MARIMBA_THUD: AudioSource = require('../../../assets/sounds/marimba/thud.m4a');
const MARIMBA_RECYCLE: AudioSource = require('../../../assets/sounds/marimba/recycle.m4a');
const MARIMBA_SEND_BACK: AudioSource = require('../../../assets/sounds/marimba/send-back.m4a');
const MARIMBA_RESTART: AudioSource = require('../../../assets/sounds/marimba/restart.m4a');
const MARIMBA_DEAL: AudioSource = require('../../../assets/sounds/marimba/deal.m4a');
const MARIMBA_ERROR: AudioSource = require('../../../assets/sounds/marimba/error.m4a');
const MARIMBA_UNLOCK: AudioSource = require('../../../assets/sounds/marimba/unlock.m4a');
const MARIMBA_GRANT: AudioSource = require('../../../assets/sounds/marimba/grant.m4a');
const MARIMBA_CATEGORY: AudioSource = require('../../../assets/sounds/marimba/category.m4a');
const MARIMBA_WIN: AudioSource = require('../../../assets/sounds/marimba/win.m4a');
const MARIMBA_LOSE: AudioSource = require('../../../assets/sounds/marimba/lose.m4a');

// Rendered from the Classic files and `sound-sources/mix/` by `npm run render:sounds`, too.
const MIX_TAP: AudioSource = require('../../../assets/sounds/mix/tap.m4a');
const MIX_DRAW: AudioSource = require('../../../assets/sounds/mix/draw.m4a');
const MIX_PLACE: AudioSource = require('../../../assets/sounds/mix/place.m4a');
const MIX_UNDO: AudioSource = require('../../../assets/sounds/mix/undo.m4a');
const MIX_THUD: AudioSource = require('../../../assets/sounds/mix/thud.m4a');
const MIX_RECYCLE: AudioSource = require('../../../assets/sounds/mix/recycle.m4a');
const MIX_SEND_BACK: AudioSource = require('../../../assets/sounds/mix/send-back.m4a');
const MIX_RESTART: AudioSource = require('../../../assets/sounds/mix/restart.m4a');
const MIX_DEAL: AudioSource = require('../../../assets/sounds/mix/deal.m4a');
const MIX_ERROR: AudioSource = require('../../../assets/sounds/mix/error.m4a');
const MIX_UNLOCK: AudioSource = require('../../../assets/sounds/mix/unlock.m4a');
const MIX_GRANT: AudioSource = require('../../../assets/sounds/mix/grant.m4a');
const MIX_CATEGORY: AudioSource = require('../../../assets/sounds/mix/category.m4a');
const MIX_WIN: AudioSource = require('../../../assets/sounds/mix/win.m4a');
const MIX_LOSE: AudioSource = require('../../../assets/sounds/mix/lose.m4a');

// Rendered with the Mix, but not a part of it.
const PLACE_KALIMBA: AudioSource = require('../../../assets/sounds/mix/place-kalimba.m4a');
const FOUNDATION_CHORD: AudioSource = require('../../../assets/sounds/mix/foundation-chord.m4a');
const FOUNDATION_HOP: AudioSource = require('../../../assets/sounds/mix/foundation-hop.m4a');

/** An entry can be `null`: the cue plays nothing and no player is created for it. */
export type SoundFiles = Readonly<Record<BankCue, AudioSource | null>>;

export const SOUND_BANKS: Readonly<Record<SoundBank, SoundFiles>> = {
  classic: {
    select: null,
    place: CARD_PLACE_3,
    draw: CARD_PLACE_1,
    recycle: CARD_PACK_OPEN_2,
    sendBack: CARD_PACK_OPEN_2,
    undo: CARD_SHOVE_2,
    restart: CARD_FAN_1,
    grant: JINGLES_SAX02,
    thud: BACK_3,
    error: SELECT_6,
    category: JINGLES_SAX15,
    win: JINGLES_SAX10,
    lose: JINGLES_SAX07,
    deal: CARD_FAN_1,
    unlock: CARD_PACK_OPEN_2,
    tap: CLICK3,
  },
  marimba: {
    select: null,
    place: MARIMBA_PLACE,
    draw: MARIMBA_DRAW,
    recycle: MARIMBA_RECYCLE,
    sendBack: MARIMBA_SEND_BACK,
    undo: MARIMBA_UNDO,
    restart: MARIMBA_RESTART,
    grant: MARIMBA_GRANT,
    thud: MARIMBA_THUD,
    error: MARIMBA_ERROR,
    category: MARIMBA_CATEGORY,
    win: MARIMBA_WIN,
    lose: MARIMBA_LOSE,
    deal: MARIMBA_DEAL,
    unlock: MARIMBA_UNLOCK,
    tap: MARIMBA_TAP,
  },
  mix: {
    select: null,
    place: MIX_PLACE,
    draw: MIX_DRAW,
    recycle: MIX_RECYCLE,
    sendBack: MIX_SEND_BACK,
    undo: MIX_UNDO,
    restart: MIX_RESTART,
    grant: MIX_GRANT,
    thud: MIX_THUD,
    error: MIX_ERROR,
    category: MIX_CATEGORY,
    win: MIX_WIN,
    lose: MIX_LOSE,
    deal: MIX_DEAL,
    unlock: MIX_UNLOCK,
    tap: MIX_TAP,
  },
};

/** The versions of the Foundation sound (`docs/game-rules.md` §12.5). */
export const FOUNDATION_FILES: Readonly<Record<FoundationSound, AudioSource>> = {
  chord: FOUNDATION_CHORD,
  hop: FOUNDATION_HOP,
};

/** Place's second version, next to its three banks. */
export const PLACE_KALIMBA_FILE: AudioSource = PLACE_KALIMBA;

/** The bank of every cue, and the version of Place and Foundation. */
export type SoundChoices = Readonly<Record<Exclude<BankCue, 'place'>, SoundBank>> & {
  readonly place: PlaceSound;
  readonly foundation: FoundationSound;
};

/** Each cue's bank or version, from its option. Select has no option: it is silent in every bank. */
export function soundBanksOf(options: PresentationOptions): SoundChoices {
  return {
    select: 'classic',
    place: options.placeSound,
    foundation: options.foundationSound,
    draw: options.drawSound,
    recycle: options.recycleSound,
    sendBack: options.sendBackSound,
    undo: options.undoSound,
    restart: options.restartSound,
    grant: options.grantSound,
    thud: options.thudSound,
    error: options.errorSound,
    category: options.categorySound,
    win: options.winSound,
    lose: options.loseSound,
    deal: options.dealSound,
    unlock: options.unlockSound,
    tap: options.tapSound,
  };
}

/** The cue whose bank or version differs between two sets of choices, or `null` when none does. */
export function changedCue(before: SoundChoices, after: SoundChoices): SoundCue | null {
  return SOUND_CUES.find((cue) => before[cue] !== after[cue]) ?? null;
}
