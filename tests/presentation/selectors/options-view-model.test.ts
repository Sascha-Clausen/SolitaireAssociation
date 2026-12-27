import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import {
  DEFAULT_PLAYER_SETTINGS,
  withLanguage,
  withWordBank,
} from '@/application/player-settings/player-settings';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';
import type { Strings } from '@/presentation/i18n/types';
import {
  selectLanguageChoices,
  selectOptionsViewModel,
  selectWordBankChoices,
} from '@/presentation/selectors/options-view-model';

describe('selectOptionsViewModel', () => {
  it('groups the options in seven sections, in screen order', () => {
    const { sections } = selectOptionsViewModel(DEFAULT_APP_OPTIONS, en);

    expect(sections.map((section) => [section.title, section.rows.map((row) => row.key)])).toEqual([
      [
        'Generation',
        [
          'quickPlayTimeLimitMs',
          'customTimeLimitMs',
          'seedsPerRequest',
          'candidateLimit',
          'branchLimit',
          'unsolvedRanking',
        ],
      ],
      ['Gameplay', ['associationCost', 'undoMode', 'undoDepth']],
      ['Cards', ['cardSplitScale']],
      [
        'Drag',
        [
          'dragMinDistance',
          'dragSnapBackMs',
          'dragGhostScale',
          'dragThrowSpeed',
          'dragThrowAngle',
          'dragNearMiss',
          'dragThrowFlightMs',
          'dragTiltDegrees',
          'dragThrowSpin',
          'dragLandingBounce',
          'dragRunSpacing',
        ],
      ],
      ['Motion', ['joinAnimation', 'completeAnimation']],
      ['Haptics', ['hapticStrength']],
      [
        'Sound',
        [
          'soundTap',
          'soundDraw',
          'soundPlace',
          'soundUndo',
          'soundThud',
          'soundRecycle',
          'soundSendBack',
          'soundRestart',
          'soundDeal',
          'soundError',
          'soundUnlock',
          'soundGrant',
          'soundCategory',
          'soundWin',
          'soundLose',
        ],
      ],
    ]);
  });

  it('labels each row and shows its value with a unit', () => {
    const rows = selectOptionsViewModel(DEFAULT_APP_OPTIONS, en).sections.flatMap(
      (section) => section.rows,
    );

    expect(rows.map((row) => [row.label, row.valueText])).toEqual([
      ['Quick play time limit', '3.0 s'],
      ['Custom time limit', '5 s'],
      ['Seeds per request', '50 seeds'],
      ['Candidate levels', '10 levels'],
      ['Solver branches', '10 branches'],
      ['Unsolved levels rank', 'By difficulty'],
      ['Wrong association', 'Costs 1 move'],
      ['Undo', 'Charge (move stays spent)'],
      ['Undo depth', '50 moves'],
      ['Break words below', '80%'],
      ['Drag starts after', '7 pt'],
      ['Snap-back time', '180 ms'],
      ['Dragged card scale', '105%'],
      ['Throw speed', '900 pt/s'],
      ['Throw aim cone', '30°'],
      ['Near-miss reach', '1.0 card widths'],
      ['Throw flight time', '260 ms'],
      ['Drag tilt', '10°'],
      ['Throw spin', '15°'],
      ['Landing bounce', '8%'],
      ['Dragged run spacing', '25%'],
      ['Word joins category', 'Dip and pop'],
      ['Category completes', 'Dip and pop'],
      ['Vibration strength', 'Light'],
      ['Tap', 'Marimba'],
      ['Draw', 'Classic'],
      ['Place', 'Classic'],
      ['Undo', 'Classic'],
      ['Thud', 'Marimba'],
      ['Recycle', 'Classic'],
      ['Send back', 'Classic'],
      ['Restart', 'Classic'],
      ['Deal', 'Classic'],
      ['Error', 'Marimba'],
      ['Unlock', 'Marimba'],
      ['Grant', 'Marimba'],
      ['Category', 'Marimba'],
      ['Win', 'Marimba'],
      ['Lose', 'Marimba'],
    ]);
  });

  it('names the other choices and singular counts', () => {
    const rows = selectOptionsViewModel(
      {
        ...DEFAULT_APP_OPTIONS,
        unsolvedRanking: 'first',
        associationCost: 'free',
        undoMode: 'refund',
        joinAnimation: 'glow',
        completeAnimation: 'glow',
        soundSendBack: 'marimba',
        candidateLimit: 1,
        branchLimit: 1,
        undoDepth: 1,
        quickPlayTimeLimitMs: 1500,
      },
      en,
    ).sections.flatMap((section) => section.rows);
    const text = Object.fromEntries(rows.map((row) => [row.key, row.valueText]));

    expect(text).toMatchObject({
      unsolvedRanking: 'First',
      associationCost: 'Free',
      undoMode: 'Refund (move comes back)',
      joinAnimation: 'Gold glow',
      completeAnimation: 'Gold glow',
      soundSendBack: 'Marimba',
      soundDraw: 'Classic',
      candidateLimit: '1 level',
      branchLimit: '1 branch',
      undoDepth: '1 move',
      quickPlayTimeLimitMs: '1.5 s',
    });
  });

  it('disables a stepper at the end of its range or choice list', () => {
    const rows = selectOptionsViewModel(
      {
        ...DEFAULT_APP_OPTIONS,
        candidateLimit: 1,
        dragGhostScale: 1.3,
        undoMode: 'charge',
        soundWin: 'marimba',
      },
      en,
    ).sections.flatMap((section) => section.rows);
    const limits = Object.fromEntries(
      rows.map((row) => [row.key, [row.canDecrement, row.canIncrement]]),
    );

    expect(limits).toMatchObject({
      candidateLimit: [false, true],
      dragGhostScale: [true, false],
      undoMode: [false, true],
      associationCost: [false, true],
      branchLimit: [true, true],
      soundDraw: [false, true],
      soundWin: [true, false],
    });
  });

  it.each([
    ['off', 'Off', 'Aus', false, true],
    ['light', 'Light', 'Leicht', true, true],
    ['medium', 'Medium', 'Mittel', true, true],
    ['strong', 'Strong', 'Stark', true, false],
  ] as const)(
    'names the vibration strength %s and bounds its stepper',
    (hapticStrength, english, german, canDecrement, canIncrement) => {
      const rowIn = (strings: Strings) =>
        selectOptionsViewModel({ ...DEFAULT_APP_OPTIONS, hapticStrength }, strings)
          .sections.flatMap((section) => section.rows)
          .find((row) => row.key === 'hapticStrength');

      expect(rowIn(en)).toMatchObject({ valueText: english, canDecrement, canIncrement });
      expect(rowIn(de)).toMatchObject({ valueText: german });
    },
  );
});

describe('selectOptionsViewModel in German', () => {
  const { sections } = selectOptionsViewModel(DEFAULT_APP_OPTIONS, de);

  it('names the sections', () => {
    expect(sections.map((section) => section.title)).toEqual([
      'Levelerstellung',
      'Spielregeln',
      'Karten',
      'Ziehen',
      'Bewegung',
      'Haptik',
      'Ton',
    ]);
  });

  it('labels each row and shows its value with a unit', () => {
    const rows = sections.flatMap((section) => section.rows);

    expect(rows.map((row) => [row.label, row.valueText])).toEqual([
      ['Zeitlimit für Leicht, Mittel, Schwer', '3,0 s'],
      ['Zeitlimit für eigenes Spiel', '5 s'],
      ['Startwerte pro Suche', '50 Startwerte'],
      ['Level zur Auswahl', '10 Level'],
      ['Lösungswege pro Level', '10 Lösungswege'],
      ['Rang ungelöster Level', 'Je nach Schwierigkeit'],
      ['Falsche Zuordnung', 'Kostet 1 Zug'],
      ['Rückgängig', 'Zug bleibt verbraucht'],
      ['Rückgängig, höchstens', '50 Züge'],
      ['Wörter trennen unter', '80 %'],
      ['Ziehen beginnt nach', '7 pt'],
      ['Dauer des Zurückspringens', '180 ms'],
      ['Größe der gezogenen Karte', '105 %'],
      ['Wurfgeschwindigkeit', '900 pt/s'],
      ['Zielwinkel beim Wurf', '30°'],
      ['Fangbereich neben dem Ziel', '1,0 Kartenbreiten'],
      ['Flugdauer beim Wurf', '260 ms'],
      ['Neigung beim Ziehen', '10°'],
      ['Drehung beim Wurf', '15°'],
      ['Federn beim Landen', '8 %'],
      ['Abstand im gezogenen Stapel', '25 %'],
      ['Wort kommt zur Kategorie', 'Eintauchen'],
      ['Kategorie abgeschlossen', 'Eintauchen'],
      ['Vibrationsstärke', 'Leicht'],
      ['Tippen', 'Marimba'],
      ['Ziehen', 'Klassisch'],
      ['Ablegen', 'Klassisch'],
      ['Rückgängig', 'Klassisch'],
      ['Dumpfer Schlag', 'Marimba'],
      ['Ablagestapel aufnehmen', 'Klassisch'],
      ['Zurücklegen', 'Klassisch'],
      ['Neustart', 'Klassisch'],
      ['Austeilen', 'Klassisch'],
      ['Fehler', 'Marimba'],
      ['Schloss öffnen', 'Marimba'],
      ['Extrazüge', 'Marimba'],
      ['Kategorie', 'Marimba'],
      ['Gewonnen', 'Marimba'],
      ['Verloren', 'Marimba'],
    ]);
  });
});

const ENGLISH = withLanguage(DEFAULT_PLAYER_SETTINGS, 'en');

describe('selectLanguageChoices', () => {
  it('lists Deutsch and English in this order, each in its own language, the current one selected', () => {
    expect(selectLanguageChoices(DEFAULT_PLAYER_SETTINGS, en)).toEqual([
      { id: 'de', name: 'Deutsch', selected: true },
      { id: 'en', name: 'English', selected: false },
    ]);
    expect(selectLanguageChoices(ENGLISH, de)).toEqual([
      { id: 'de', name: 'Deutsch', selected: false },
      { id: 'en', name: 'English', selected: true },
    ]);
  });
});

describe('selectWordBankChoices', () => {
  it('lists the banks of a language, the current one selected', () => {
    expect(selectWordBankChoices(DEFAULT_PLAYER_SETTINGS, de)).toEqual([
      { id: 'german', name: 'Deutsch (klein)', selected: false },
      { id: 'german-large', name: 'Deutsch (groß)', selected: false },
      { id: 'german-huge', name: 'Deutsch (riesig)', selected: true },
    ]);
    expect(selectWordBankChoices(ENGLISH, en)).toEqual([
      { id: 'english', name: 'English (small)', selected: false },
      { id: 'english-large', name: 'English (large)', selected: false },
      { id: 'english-huge', name: 'English (huge)', selected: true },
    ]);
  });

  it('lists two banks, named in the language of the strings, the current one selected', () => {
    const german = withWordBank(DEFAULT_PLAYER_SETTINGS, 'german');
    const english = withWordBank(ENGLISH, 'english');
    expect(selectWordBankChoices(german, en, ['german', 'english'])).toEqual([
      { id: 'german', name: 'German (small)', selected: true },
      { id: 'english', name: 'English (small)', selected: false },
    ]);
    expect(selectWordBankChoices(english, de, ['german', 'english'])).toEqual([
      { id: 'german', name: 'Deutsch (klein)', selected: false },
      { id: 'english', name: 'Englisch (klein)', selected: true },
    ]);
  });
});
