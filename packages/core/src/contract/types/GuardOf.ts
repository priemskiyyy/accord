/** The guards of an operation, as one union. */
export type GuardOf<O> = O extends { needs: (infer One)[] } ? One : never;
