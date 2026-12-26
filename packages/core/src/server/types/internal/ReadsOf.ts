/** The `reads` of a guard. */
export type ReadsOf<One> = One extends { reads: infer Reads } ? Reads : never;
