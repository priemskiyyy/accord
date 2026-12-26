/** The `sends` of a guard. */
export type SendsOf<One> = One extends { sends: infer Sends } ? Sends : never;
