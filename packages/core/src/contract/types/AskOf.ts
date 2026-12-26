import type { InputOfSchema } from "src/contract/types/InputOfSchema";
import type { AskFor } from "src/contract/types/internal/AskFor";
import type { OutputOfSchema } from "src/contract/types/OutputOfSchema";

/** The input of an operation, as whoever asks writes it: a field with a default may be left out, wherever it is. */
export type AskOf<O> = O extends { input: infer Input }
  ? AskFor<InputOfSchema<Input>, OutputOfSchema<Input>>
  : never;
