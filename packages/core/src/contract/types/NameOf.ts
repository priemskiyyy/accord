/** The name of a guard. */
export type NameOf<One> = One extends { name: infer Name extends string }
  ? Name
  : never;
