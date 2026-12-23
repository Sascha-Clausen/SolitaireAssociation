import { de } from '@/presentation/i18n/strings-de';

describe('German strings', () => {
  it('formats picker and game text with the German plurals', () => {
    expect(de.picker.continue('Schwer')).toBe('Fortsetzen (Schwer)');
    expect(de.picker.customName).toBe('Eigenes Spiel');
    expect(de.game.categories(1, 3)).toBe('1 / 3 Kategorien');
    expect(de.game.categories(0, 1)).toBe('0 / 1 Kategorie');
    expect(de.game.cardsLeft(6)).toBe('6 übrig');
  });

  it('formats feedback and overlay text', () => {
    expect(de.feedback.incorrectAssociation('Rose', 'Haustiere')).toBe(
      'Rose gehört nicht zu Haustiere.',
    );
    expect(de.feedback.movesGranted(5)).toBe('+5 Züge hinzugefügt.');
    expect(de.feedback.lockNeedsKeys(1)).toBe('Braucht noch 1 Schlüssel.');
    expect(de.feedback.lockNeedsKeys(2)).toBe('Braucht noch 2 Schlüssel.');
    expect(de.feedback.movesGranted(1)).toBe('+1 Zug hinzugefügt.');
    expect(de.game.sendBack).toBe('Zurücklegen');
    expect(de.feedback.stuck).toBe('Keine sinnvollen Züge mehr.');
    expect(de.feedback.stuckSendBack).toBe(
      'Festgefahren? Lege eine Kategorie zurück. Ihre Wörter bleiben erhalten.',
    );
    expect(de.feedback.sendBackPick).toBe('Tippe auf ein Feld, um seine Kategorie zurückzulegen.');
    expect(de.overlays.completedBody(de.difficulty.easy)).toBe(
      'Du hast dieses Level (Leicht) gelöst.',
    );
    expect(de.overlays.completedBody(de.difficulty.custom)).toBe(
      'Du hast dieses Level (Eigenes Spiel) gelöst.',
    );
    expect(de.overlays.home).toBe('Zum Startbildschirm');
    expect(de.overlays.grantMoves).toBe('+5 Züge holen');
  });

  it('names the difficulties, the themes and the category kicker in German', () => {
    expect(de.difficulty).toEqual({
      easy: 'Leicht',
      medium: 'Mittel',
      hard: 'Schwer',
      custom: 'Eigenes Spiel',
    });
    expect(de.settings.themes).toEqual({
      'sunny-meadow': 'Sonnige Wiese',
      'classic-felt': 'Klassischer Filz',
      'neon-horizon': 'Neon-Horizont',
    });
    expect(de.board.categoryKicker).toBe('KATEGORIE');
  });

  it('formats each Custom setting value with its unit', () => {
    const { value } = de.custom;
    expect(value.slots(1)).toBe('1 Feld');
    expect(value.slots(3)).toBe('3 Felder');
    expect(value.columns(1)).toBe('1 Spalte');
    expect(value.columns(5)).toBe('5 Spalten');
    expect(value.cards(1)).toBe('1 Karte');
    expect(value.cards(0)).toBe('0 Karten');
    expect(value.recycles(4)).toBe('4 Mal');
    expect(value.percent(55)).toBe('55 %');
    expect(value.plusMinusPercent(15)).toBe('±15 %');
    expect(value.moves(1)).toBe('1 Zug');
    expect(value.moves(2)).toBe('2 Züge');
    expect(value.locks(1)).toBe('1 Schloss');
    expect(value.locks(2)).toBe('2 Schlösser');
    expect(value.keys(3)).toBe('3 Schlüssel');
  });

  it('names the last sound error, or none', () => {
    const { lastSoundError } = de.advancedSettings;
    expect(lastSoundError(null)).toBe('Letzter Tonfehler: keiner');
    expect(lastSoundError('tap: no file')).toBe('Letzter Tonfehler: tap: no file');
  });

  it('formats each advanced setting value with its unit, singular and plural', () => {
    const { value } = de.advancedSettings;
    expect(value.seconds(5000)).toBe('5 s');
    expect(value.secondsTenths(3000)).toBe('3,0 s');
    expect(value.seeds(1)).toBe('1 Startwert');
    expect(value.seeds(50)).toBe('50 Startwerte');
    expect(value.levels(1)).toBe('1 Level');
    expect(value.levels(10)).toBe('10 Level');
    expect(value.branches(1)).toBe('1 Lösungsweg');
    expect(value.branches(10)).toBe('10 Lösungswege');
    expect(value.moves(1)).toBe('1 Zug');
    expect(value.moves(50)).toBe('50 Züge');
    expect(value.points(7)).toBe('7 pt');
    expect(value.milliseconds(180)).toBe('180 ms');
    expect(value.scale(1.05)).toBe('105 %');
    expect(value.pointsPerSecond(900)).toBe('900 pt/s');
    expect(value.degrees(30)).toBe('30°');
    expect(value.cardWidths(1)).toBe('1,0 Kartenbreiten');
  });

  it('words a Custom timeout with one second in the singular', () => {
    expect(de.custom.timedOutNoCheck(1)).toBe(
      'Mit diesen Einstellungen wurde innerhalb von 1 Sekunde kein Level gefunden.',
    );
  });

  it('keeps the rules reference complete, with the Moves section findable by its heading', () => {
    expect(de.rules.sections.length).toBeGreaterThanOrEqual(4);
    expect(de.rules.sections.map((section) => section.heading)).toContain(de.rules.movesHeading);
  });

  it('explains being stuck and names only what the board shows', () => {
    expect(de.rules.sections.map((section) => section.heading)).toContain('Wenn du festsitzt');
    expect(JSON.stringify(de.rules)).not.toMatch(/tableau|zielfeld|ablagestapel/i);
  });

  it('says a key is uncovered in a column, never drawn', () => {
    const body = de.rules.sections.find(
      (section) => section.heading === 'Schlösser und Schlüssel',
    )?.body;

    expect(body).toContain('in einer Spalte freilegst');
    expect(body).not.toMatch(/ziehst/);
  });
});
