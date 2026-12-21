import { de } from '@/presentation/i18n/strings-de';

describe('German strings', () => {
  it('formats picker and game text with the German plurals', () => {
    expect(de.picker.columns(4)).toBe('4 Spalten');
    expect(de.picker.columns(1)).toBe('1 Spalte');
    expect(de.game.moves(1)).toBe('1 Zug');
    expect(de.game.moves(5)).toBe('5 Züge');
    expect(de.game.movesRemaining(1)).toBe('1 Zug übrig');
    expect(de.game.movesRemaining(12)).toBe('12 Züge übrig');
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
    expect(de.feedback.sendBackPick).toBe('Tippe auf ein Feld, um seine Kategorie zurückzulegen.');
    expect(de.overlays.completedBody('Leicht')).toBe('Du hast „Leicht“ geschafft.');
    expect(de.overlays.grantMoves).toBe('+5 Züge holen');
  });

  it('names the difficulties, the themes and the 3D kicker in German', () => {
    expect(de.difficulty).toEqual({
      easy: 'Leicht',
      medium: 'Mittel',
      hard: 'Schwer',
      custom: 'Eigenes Spiel',
    });
    expect(de.settings.themes).toEqual({
      'sunny-meadow': 'Sonnige Wiese',
      'classic-felt': 'Klassischer Filz',
    });
    expect(de.board.categoryKicker).toBe('KATEGORIE');
  });

  it('keeps the rules reference complete, with the Moves section findable by its heading', () => {
    expect(de.rules.sections.length).toBeGreaterThanOrEqual(4);
    expect(de.rules.sections.map((section) => section.heading)).toContain(de.rules.movesHeading);
  });

  it('says a key is uncovered in a column, never drawn', () => {
    const body = de.rules.sections.find(
      (section) => section.heading === 'Schlösser und Schlüssel',
    )?.body;

    expect(body).toContain('in einer Spalte freilegst');
    expect(body).not.toMatch(/ziehst/);
  });
});
