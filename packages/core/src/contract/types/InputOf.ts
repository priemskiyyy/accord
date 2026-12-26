import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** The input of an operation, as the work gets it: checked, and with every default in its place. */
export type InputOf<O> = O extends { input: infer Input }
  ? OutputOfSchema<Input>
  : never;
