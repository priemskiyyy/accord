/** The `options` of a guard. */
export type OptionsOf<One> = One extends { options: infer Options }
  ? Options
  : never;
