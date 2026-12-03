import type { WordBank } from '../../domain/generation/word-bank';

/**
 * Provides the word bank for generated levels. Implementations validate untrusted data before
 * returning it; the application layer assumes a returned bank is already valid.
 */
export interface WordBankRepository {
  load(): Promise<WordBank>;
}
