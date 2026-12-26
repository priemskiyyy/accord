import type { InputOfSchema } from "src/contract/types/InputOfSchema";

/** The good answer of an operation, as the work gives it. What is not in the contract may be there, and is dropped. */
export type AnswerOf<O> = O extends { output: infer Output }
  ? InputOfSchema<Output>
  : never;
