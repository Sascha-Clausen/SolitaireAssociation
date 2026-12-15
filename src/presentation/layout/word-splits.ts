/**
 * Listed words a card cannot show whole, each with its hand-picked split point marked by `|`.
 * Add a word here when the bank gains one too wide to fit at 70% of its font size.
 */
const MARKED_SPLIT_WORDS: readonly string[] = [
  'Alu|minum',
  'Camem|bert',
  'Carna|tion',
  'Cinna|mon',
  'Dragon|fly',
  'Fla|menco',
  'Instru|ments',
  'Land|forms',
  'Lemon|ade',
  'Milk|shake',
  'Moc|casins',
  'Motor|cycle',
  'Moun|tain',
  'Mozza|rella',
  'Note|book',
  'Parme|san',
  'Pine|apple',
  'Rect|angle',
  'Screw|driver',
  'Season|ings',
  'Straw|berry',
  'Sun|flower',
  'Vege|tables',
  'Volley|ball',
  'Ward|robe',
  'Work|shop',
  // German bank
  'Alu|minium',
  'An|hänger',
  'Basi|likum',
  'Biblio|thek',
  'Brech|eisen',
  'Bücher|regal',
  'Durch|schlag',
  'Fahr|zeuge',
  'Frank|reich',
  'Glet|scher',
  'Hals|kette',
  'Hand|gelenk',
  'Hoch|ebene',
  'Instru|mente',
  'Klari|nette',
  'Klemp|ner',
  'Kranken|haus',
  'Kreuz|kümmel',
  'Käse|sorten',
  'Körper|teile',
  'Küchen|zange',
  'Land|formen',
  'Last|wagen',
  'Limo|nade',
  'Medail|lon',
  'Meeres|tiere',
  'Milch|shake',
  'Niesel|regen',
  'Pan|toffeln',
  'Pfannen|wender',
  'Pfingst|rose',
  'Radier|gummi',
  'Schnee|besen',
  'Schnee|sturm',
  'Schreib|tisch',
  'Schul|sachen',
  'Schöpf|kelle',
  'Sonnen|blume',
  'Sport|arten',
  'Trans|porter',
  'Trom|pete',
  'Turn|schuhe',
  'Vanille|creme',
  'Werk|zeuge',
  'Himmels|körper',
  'Mokas|sins',
  'Nor|wegen',
  'Marge|rite',
  'Küchen|helfer',
];

/** Every listed word, without its marker. */
export const SPLIT_WORDS: readonly string[] = MARKED_SPLIT_WORDS.map((marked) =>
  marked.replace('|', ''),
);

/** A listed word without its marker, with the index where it splits. */
function splitEntry(marked: string): readonly [string, number] {
  return [marked.replace('|', ''), marked.indexOf('|')];
}

/** The split point of each listed word, keyed by the word. Built once, when the module loads. */
const SPLIT_POINTS: ReadonlyMap<string, number> = new Map(MARKED_SPLIT_WORDS.map(splitEntry));

/** The index where a listed word splits across two lines, or undefined for an unlisted word. */
export function splitPointOf(word: string): number | undefined {
  return SPLIT_POINTS.get(word);
}
