import { countOf } from './count-of';
import type { Strings } from './types';

/** Der deutsche Text der Spielerbildschirme; die Form gibt `Strings` vor. */
export const de: Strings = {
  appName: 'Solitaire Associations',
  picker: {
    title: 'Neues Spiel',
    subtitle: 'Wähle eine Schwierigkeit. Jedes Level ist neu.',
    continue: (name: string) => `Fortsetzen (${name})`,
    continueHint: 'Setze dein laufendes Spiel fort.',
    columns: (count: number) => countOf(count, 'Spalte', 'Spalten'),
    busy: 'Neues Level wird ausgeteilt…',
    errorTitle: 'Das Level konnte nicht geladen werden',
    retry: 'Erneut versuchen',
    replaceTitle: 'Neues Spiel starten?',
    replaceBody: (name: string) => `Dein laufendes Spiel (${name}) geht verloren.`,
    replaceConfirm: 'Neues Spiel starten',
    replaceCancel: 'Abbrechen',
    settingsName: 'Einstellungen',
    settingsMeta: 'Ton, Ziehhilfe, Sprache, Wortbank, Thema',
    howToPlay: 'Spielanleitung',
  },
  board: {
    categoryKicker: 'KATEGORIE',
  },
  difficulty: {
    easy: 'Leicht',
    medium: 'Mittel',
    hard: 'Schwer',
    custom: 'Eigenes Spiel',
  },
  game: {
    level: (name: string) => name,
    categories: (completed: number, total: number) =>
      `${completed} / ${total} ${total === 1 ? 'Kategorie' : 'Kategorien'}`,
    moves: (moves: number) => countOf(moves, 'Zug', 'Züge'),
    movesLeft: 'Züge übrig',
    menu: 'Menü',
    back: 'Zurück',
    undo: 'Rückgängig',
    draw: 'Ziehen',
    cardsLeft: (count: number) => `${count} übrig`,
    categoryCard: 'Kategorie',
    wordCard: 'Wort',
    wordCount: (current: number, total: number) => `${current} / ${total}`,
    movesRemaining: (moves: number) => `${countOf(moves, 'Zug', 'Züge')} übrig`,
    emptySlot: 'Leer',
    loading: 'Spiel wird geladen…',
    errorTitle: 'Das Spiel konnte nicht geladen werden',
    retry: 'Erneut versuchen',
    missingLevel: 'Es wurde kein Level ausgewählt.',
  },
  settings: {
    title: 'Einstellungen',
    back: 'Zurück',
    sound: {
      label: 'Ton',
      on: 'An',
      off: 'Aus',
    },
    dragHelp: {
      label: 'Ziehhilfe',
      on: 'An',
      off: 'Aus',
    },
    language: {
      label: 'Sprache',
      choices: { de: 'Deutsch', en: 'English' },
    },
    wordBank: {
      label: 'Wortbank',
      choices: { english: 'Englisch', german: 'Deutsch' },
    },
    theme: 'Thema',
    themes: { 'sunny-meadow': 'Sonnige Wiese', 'classic-felt': 'Klassischer Filz' },
    wordBankNotice: 'Änderungen gelten ab dem nächsten neuen Spiel.',
  },
  menu: {
    title: 'Menü',
    resume: 'Fortsetzen',
    restart: 'Level neu starten',
    howToPlay: 'Spielanleitung',
    exit: 'Zurück zum Start',
    close: 'Schließen',
  },
  rules: {
    title: 'Spielanleitung',
    close: 'Verstanden',
    movesHeading: 'Züge',
    movesFreeAssociation:
      'Jeder gültige Zug kostet einen Zug. Ungültige Züge sind kostenlos. Auch eine falsche Zuordnung ist kostenlos: Das Wort bleibt, wo es war.',
    sections: [
      {
        heading: 'Das Ziel',
        body: 'Schließe jede Kategorie ab. Eine Kategorie ist abgeschlossen, wenn ihre Kategoriekarte in einem Zielfeld liegt und alle ihre Wörter zugeordnet wurden.',
      },
      {
        heading: 'Karten bewegen',
        body: 'Tippe auf eine aufgedeckte Karte im Tableau, um sie aufzunehmen, und dann auf eine andere Spalte, um sie zu verschieben. Karten über der gewählten Karte wandern mit, und jede Karte im Stapel muss zur selben Kategorie gehören. Eine Kategoriekarte darf auf ihre eigenen Wörter gelegt werden, danach kann aber nichts mehr auf diese Spalte gelegt werden.',
      },
      {
        heading: 'Karten ziehen',
        body: 'Ziehe Karten einzeln vom Nachziehstapel. Ist der Nachziehstapel leer, tippe darauf, um den Ablagestapel wieder aufzunehmen und die Karten noch einmal durchzugehen.',
      },
      {
        heading: 'Das Zielfeld',
        body: 'Tippe auf die oberste Karte einer Spalte oder des Ablagestapels und dann auf ein Zielfeld. Kategoriekarten eröffnen eine Kategorie, und Wörter werden einer Kategorie nur in einem Zielfeld zugeordnet. Eine Kategoriekarte auf ihren eigenen Wörtern bringt alle mit einem Zug in ein leeres Zielfeld.',
      },
      {
        heading: 'Schlösser und Schlüssel',
        body: 'Eine gesperrte Karte bleibt verdeckt, auch oben auf einer Spalte, und kann nicht benutzt werden. Ihre Schlüsselkarten öffnen sie: Ein Schlüssel zählt, sobald du ihn in einer Spalte freilegst, und er liegt nie in der Spalte seines Schlosses. Schloss und Schlüssel haben dieselbe Farbe und Form, und ein Schloss oben zeigt, wie viele seiner Schlüssel du hast. Schlüssel sammeln und Schlösser öffnen kosten keine Züge.',
      },
      {
        heading: 'Züge',
        body: 'Jeder gültige Zug kostet einen Zug. Ungültige Züge sind kostenlos. Eine falsche Zuordnung kostet trotzdem einen Zug, also überlege genau.',
      },
      {
        heading: 'Neue Level',
        body: 'Wähle Leicht, Mittel oder Schwer. Jedes neue Level ist anders und lässt sich innerhalb seiner Züge lösen. „Level neu starten“ spielt dasselbe Level noch einmal.',
      },
    ],
  },
  feedback: {
    incorrectAssociation: (word: string, category: string) =>
      `${word} gehört nicht zu ${category}.`,
    thatWord: 'Dieses Wort',
    thatCategory: 'dieser Kategorie',
    movesGranted: (amount: number) => `+${countOf(amount, 'Zug', 'Züge')} hinzugefügt.`,
    moveUndone: 'Zug rückgängig gemacht.',
    categoryCompleteKicker: 'Kategorie abgeschlossen',
    invalidMove: 'Dieser Zug ist nicht erlaubt.',
    categoryCapped: 'Wörter werden einer Kategorie nur in einem Zielfeld zugeordnet.',
    lockNeedsKeys: (count: number) => `Braucht noch ${countOf(count, 'Schlüssel', 'Schlüssel')}.`,
    levelCompleted: 'Level geschafft!',
  },
  overlays: {
    completedTitle: 'Level geschafft!',
    completedBody: (name: string) => `Du hast „${name}“ geschafft.`,
    replay: 'Nochmal spielen',
    home: 'Start',
    outOfMovesTitle: 'Keine Züge mehr',
    outOfMovesBody: 'Du hast alle Züge verbraucht. Hol dir fünf weitere, um weiterzuspielen.',
    grantMoves: '+5 Züge holen',
    undo: 'Rückgängig',
    restart: 'Level neu starten',
  },
  newLevel: {
    label: 'Neues Level',
    busy: 'Neues Level wird ausgeteilt…',
    confirmTitle: 'Neues Level starten?',
    confirmBody: 'Dein Fortschritt in diesem Level geht verloren.',
    cancel: 'Weiterspielen',
    retry: 'Erneut versuchen',
  },
  errors: {
    generationFailed: (name: string) => `Das Level „${name}“ konnte nicht erstellt werden.`,
    levelNotFound: 'Dieses Level wurde nicht gefunden.',
    unexpected: 'Etwas ist schiefgelaufen. Bitte versuche es erneut.',
  },
  confirm: {
    restartTitle: 'Level neu starten?',
    restartBody: 'Dein Fortschritt in diesem Level geht verloren.',
    restartConfirm: 'Neu starten',
    restartCancel: 'Weiterspielen',
  },
};
