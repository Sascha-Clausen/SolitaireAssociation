/**
 * Listed words a card cannot show whole, each with its hand-picked split point marked by `|`.
 * Add a word here when the bank gains one too wide to fit at 70% of its font size.
 */
const MARKED_SPLIT_WORDS: readonly string[] = [
  'Alu|minum',
  'Book|case',
  'Build|ings',
  'Camem|bert',
  'Carna|tion',
  'Cinna|mon',
  'Coun|tries',
  'Dragon|fly',
  'Fla|menco',
  'Fla|mingo',
  'Fore|head',
  'Furni|ture',
  'Instru|ments',
  'Land|forms',
  'Lemon|ade',
  'Milk|shake',
  'Moc|casins',
  'Mos|quito',
  'Motor|cycle',
  'Moun|tain',
  'Mozza|rella',
  'Neck|lace',
  'Note|book',
  'Parme|san',
  'Penta|gon',
  'Pine|apple',
  'Rect|angle',
  'Rhom|bus',
  'Screw|driver',
  'Sea|horse',
  'Season|ings',
  'Smoo|thie',
  'Straw|berry',
  'Sun|flower',
  'Vege|tables',
  'Volley|ball',
  'Ward|robe',
  'Work|shop',
  // German bank
  'Alu|minium',
  'Arm|band',
  'Basi|likum',
  'Biblio|thek',
  'Brech|eisen',
  'Bücher|regal',
  'Durch|schlag',
  'Fahr|zeuge',
  'Frank|reich',
  'Gas|nebel',
  'Ge|tränke',
  'Glet|scher',
  'Hals|kette',
  'Hand|gelenk',
  'Himmels|körper',
  'Hoch|ebene',
  'Instru|mente',
  'Klari|nette',
  'Klemp|ner',
  'Kranken|haus',
  'Kreuz|kümmel',
  'Kur|kuma',
  'Käse|sorten',
  'Körper|teile',
  'Küchen|helfer',
  'Küchen|zange',
  'Land|formen',
  'Last|wagen',
  'Limo|nade',
  'Marge|rite',
  'Medail|lon',
  'Meeres|tiere',
  'Milch|shake',
  'Mokas|sins',
  'Motor|rad',
  'Niesel|regen',
  'Nor|wegen',
  'Pan|toffeln',
  'Pfannen|wender',
  'Pfingst|rose',
  'Radier|gummi',
  'Recht|eck',
  'San|dalen',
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
  'Wild|tiere',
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
