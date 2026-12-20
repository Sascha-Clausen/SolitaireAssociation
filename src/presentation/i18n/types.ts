import type { en } from './strings-en';

/** A table's shape with every string literal widened to `string`, so other languages can fill it. */
type Widen<T> = T extends string
  ? string
  : T extends (...args: infer Args) => infer Result
    ? (...args: Args) => Widen<Result>
    : T extends readonly (infer Item)[]
      ? readonly Widen<Item>[]
      : T extends object
        ? { readonly [Key in keyof T]: Widen<T[Key]> }
        : T;

/**
 * The player-screen text of one language. It is the shape of the English table, so TypeScript
 * refuses a table with a missing key or a function with another signature.
 */
export type Strings = Widen<typeof en>;
