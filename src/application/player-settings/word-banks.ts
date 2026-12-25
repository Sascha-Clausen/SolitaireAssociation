import type { Language } from '../../domain/generation/word-bank';

/** The id of a shipped word bank, as the player settings store it. */
export type WordBankId =
  'english' | 'english-large' | 'english-huge' | 'german' | 'german-large' | 'german-huge';

export type WordBankEntry = {
  readonly id: WordBankId;
  readonly language: Language;
};

/**
 * The word banks the app ships. The first bank of a language is that language's default. A new
 * bank is one JSON file plus one entry here (`docs/level-format.md` §10).
 */
export const WORD_BANKS: readonly WordBankEntry[] = [
  { id: 'german', language: 'de' },
  { id: 'german-large', language: 'de' },
  { id: 'german-huge', language: 'de' },
  { id: 'english', language: 'en' },
  { id: 'english-large', language: 'en' },
  { id: 'english-huge', language: 'en' },
];

export const WORD_BANK_IDS: readonly WordBankId[] = WORD_BANKS.map((bank) => bank.id);

export const isWordBankId = (value: unknown): value is WordBankId =>
  (WORD_BANK_IDS as readonly unknown[]).includes(value);

/** The banks of one language, in the order the Advanced settings list them. */
export function banksFor(language: Language): readonly WordBankId[] {
  return WORD_BANKS.filter((bank) => bank.language === language).map((bank) => bank.id);
}

/** The bank a language starts with: its first one. */
export function defaultBankFor(language: Language): WordBankId {
  const [first] = banksFor(language);
  return first;
}

/** The language a bank's words are in. */
export function languageOfBank(id: WordBankId): Language {
  const entry = WORD_BANKS.find((bank) => bank.id === id);
  return (entry as WordBankEntry).language;
}
