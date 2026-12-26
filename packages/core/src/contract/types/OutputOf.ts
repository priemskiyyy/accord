import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** The good answer of an operation, as the client gets it. */
export type OutputOf<O> = O extends { output: infer Output }
  ? OutputOfSchema<Output>
  : never;
