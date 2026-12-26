import type { Kind } from "src/contract/types/Kind";

/**
 * The names of all operations of a tree.
 *
 * @example
 * ```ts
 * type Name = PathOf<Api>;
 * // "folders.list" | "folders.rename" | "folders.quotes.add"
 * ```
 */
export type PathOf<T, Before extends string = ""> = string extends keyof T
  ? // A tree that nobody has written yet has every name, and would have folders without an end.
    string
  : {
      [Name in keyof T & string]: T[Name] extends { kind: Kind }
        ? `${Before}${Name}`
        : PathOf<T[Name], `${Before}${Name}.`>;
    }[keyof T & string];
