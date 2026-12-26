/** The guards that come before this one, as one union. */
export type AfterOf<One> = One extends { after: (infer After)[] }
  ? After
  : never;
