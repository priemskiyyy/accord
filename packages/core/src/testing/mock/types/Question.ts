import type { Operation } from "src/contract/types/Operation";
import type { Held } from "src/testing/learn/Held";
import type { Fields } from "src/testing/mock/types/Fields";

/** One question about things, with everything that the answer depends on. */
export type Question = {
  operation: Operation;
  held: Held;
  /** The field of the input that says which one. */
  own: string | null;
  input: Fields;
  /** Whom the things belong to, as far as they say so themselves: by the names that they have for it. */
  belongs: Fields;
  /** Whom they belong to without saying so: by the names of the input. */
  under: Fields;
};
