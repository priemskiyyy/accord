declare const hint: unique symbol;

/**
 * A type no value has. The compiler prints its sentence at the mistake, and the sentence says what to write instead.
 *
 * @example
 * ```ts
 * type Wrong = Hint<"Say who may come in first: a door, or `anyone`">;
 * ```
 */
export type Hint<Sentence extends string> = { [hint]: Sentence };
